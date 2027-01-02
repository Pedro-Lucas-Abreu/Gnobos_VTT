import { cellAt, disk, tileRect } from "../../../packages/world/src/hex.ts";
import { LIGHTS, type LightKind } from "@gnobos/protocol";
import type { DoorViewV1, MapViewV1, PublishedSceneV1 } from "@gnobos/protocol";
import { computeIllumination, DEFAULT_LIGHTING, type LightingConfig } from "@gnobos/world/maps/lighting";
import { computePartyVision } from "@gnobos/world/maps/party-vision";
import { canToggleDoor, effectiveGrid, paintFog, type Door, type FogMode, type ManualFog } from "@gnobos/world/maps/scene-controls";
import type { Cell, Grid } from "@gnobos/world/terrain";
import { decodePng, encodePng, type Pixels } from "./png.ts";

/** Server-only map state. None of it may reach a player except through viewFor. */
export type MapSecret = { vision: boolean; doors: Door[]; fog?: ManualFog; lighting?: LightingConfig };
export type MapSnapshot = MapSecret & { seen: string };
export type Observer = { id: string; cell: Cell; light?: LightKind };

const SIGHT = 12, FOG_RADIUS = 2, ATLAS_PIXELS = 1 << 20;

export class MapWorld {
  private published: PublishedSceneV1;
  private secret: MapSecret;
  private pixels: Pixels | undefined;
  private visible = new Set<number>();
  /** Party memory: 0 is unknown, otherwise the last terrain seen plus one. */
  private seen: Uint8Array;
  /** Cells whose pixels each session already holds. */
  private sent = new Map<string, Set<number>>();
  /** Encoded crops by cell list, so repeated resends cost nothing. */
  private encoded = new Map<string, string>();
  private encodedSize = 0;
  grid: Grid;

  constructor(published: PublishedSceneV1, secret: MapSecret = { vision: false, doors: [] }, seen?: string) {
    this.published = published;
    this.secret = secret;
    const size = published.scene.grid.cells.length;
    const saved = seen ? Buffer.from(seen, "base64") : undefined;
    this.seen = saved?.length === size ? new Uint8Array(saved) : new Uint8Array(size);
    this.grid = effectiveGrid(published.scene.grid, secret.doors);
  }

  get fogged() { return this.secret.vision && !!this.published.raster; }
  /** In sight right now, not merely remembered. */
  sees(cell: Cell) { return !this.fogged || this.visible.has(cell.y * this.grid.width + cell.x); }
  explored(cell: Cell) { return !this.fogged || this.seen[cell.y * this.grid.width + cell.x]! > 0; }
  snapshot(): MapSnapshot { return { ...this.secret, seen: Buffer.from(this.seen).toString("base64") }; }
  forgetSession(sessionId: string) { this.sent.delete(sessionId); }

  /** The scene as each role may receive it. */
  sceneFor(gm: boolean): PublishedSceneV1 {
    if (gm) return { ...this.published, prep: this.secret };
    if (!this.fogged) return this.published;
    const { scene, raster } = this.published, { dataUrl: _, ...frame } = raster!;
    return {
      revision: this.published.revision, spawn: { x: 0, y: 0 }, fog: true, raster: frame,
      scene: { ...scene, grid: { width: scene.grid.width, height: scene.grid.height, cells: scene.grid.cells.map(() => 3 as const), ...(scene.grid.hex ? { hex: true as const } : {}) } },
    };
  }

  /** Recomputes what the party sees. Returns true when the set of known cells changed. */
  observe(observers: readonly Observer[]): boolean {
    this.visible.clear();
    if (!this.fogged) return false;
    const lighting = this.secret.lighting ?? { ...DEFAULT_LIGHTING, ambient: "day" as const };
    // By day nothing carried makes a difference. A torch is what someone holds until told otherwise.
    const night = lighting.ambient !== "day";
    const frames = computePartyVision(this.grid, computeIllumination(this.grid, lighting),
      observers.slice(0, 16).map(o => ({ id: o.id, cell: o.cell, sight: SIGHT, darkvision: 0, torch: night ? LIGHTS[o.light ?? "torch"].radius : 0 })), this.secret.fog);
    for (const frame of frames.values()) frame.visible.forEach((v, i) => { if (v) this.visible.add(i); });
    const before = this.seen.slice();
    if (!lighting.remember) this.seen.fill(0);
    for (const i of this.visible) this.seen[i] = this.grid.cells[i]! + 1;
    this.secret.fog?.cells.forEach((mode, i) => { if (mode === 1) this.seen[i] = 0; });
    return this.seen.some((value, i) => !value !== !before[i]);
  }

  viewFor(sessionId: string, gm: boolean, full: boolean): MapViewV1 {
    const fog = !gm && this.fogged, { width } = this.grid;
    const at = (d: Door) => d.cell.y * width + d.cell.x;
    const doors: DoorViewV1[] = this.secret.doors.filter(d => !fog || this.visible.has(at(d)))
      .map(d => ({ id: d.id, x: d.cell.x, y: d.cell.y, open: d.open }));
    const base = { revision: this.published.revision, fog, reset: full, doors, ...(gm ? { manualFog: this.secret.fog?.cells ?? null } : {}) };
    if (!fog) return { ...base, cells: [], visible: [], forget: [], atlases: [] };
    let sent = this.sent.get(sessionId);
    if (!sent || full) this.sent.set(sessionId, sent = new Set());
    base.reset = full || sent.size === 0;
    const forget: number[] = [];
    for (const i of sent) if (!this.seen[i] && !this.visible.has(i)) { sent.delete(i); forget.push(i); }
    const cells: [number, number][] = [], fresh: number[] = [];
    this.seen.forEach((value, i) => {
      if (!value) return;
      if (!sent!.has(i)) { fresh.push(i); sent!.add(i); cells.push([i, value - 1]); }
      else if (this.visible.has(i)) cells.push([i, value - 1]);
    });
    return { ...base, cells, visible: [...this.visible], forget, atlases: this.crop(fresh) };
  }

  /** Copies only the listed cells out of the master's image. */
  private crop(indices: number[]): MapViewV1["atlases"][number][] {
    if (!indices.length) return [];
    const { cellSize: s, originX, originY } = this.published.raster!;
    const source = this.pixels ??= decodePng(this.published.raster!.dataUrl!);
    const { hex, width: across } = this.grid;
    const at = (i: number) => ({ x: i % across, y: Math.floor(i / across) });
    const tall = tileRect(hex, s, originX, originY, { x: 0, y: 0 }).height;
    const limit = Math.max(1, Math.floor(ATLAS_PIXELS / (s * tall))), atlases = [];
    for (let start = 0; start < indices.length; start += limit) {
      const batch = indices.slice(start, start + limit), columns = Math.min(batch.length, Math.max(1, Math.floor(1024 / s)));
      const key = batch.join(","), cached = this.encoded.get(key);
      if (cached) { atlases.push({ dataUrl: cached, columns, indices: batch }); continue; }
      const width = columns * s, height = Math.ceil(batch.length / columns) * tall, rgba = new Uint8Array(width * height * 4);
      batch.forEach((i, n) => {
        const cell = at(i), box = tileRect(hex, s, originX, originY, cell);
        const toX = (n % columns) * s, toY = Math.floor(n / columns) * tall;
        for (let row = 0; row < box.height; row++) for (let col = 0; col < s; col++) {
          const x = box.left + col, y = box.top + row;
          if (x < 0 || y < 0 || x >= source.width || y >= source.height) continue;
          // A hexagon's box overlaps its neighbours, which must not leak into it.
          if (hex) {
            const owner = cellAt(true, (x + 0.5 - originX) / s, (y + 0.5 - originY) / s);
            if (owner.x !== cell.x || owner.y !== cell.y) continue;
          }
          const from = (y * source.width + x) * 4;
          rgba.set(source.rgba.subarray(from, from + 4), ((toY + row) * width + toX + col) * 4);
        }
      });
      const dataUrl = encodePng({ width, height, rgba });
      if (this.encodedSize > 32e6) { this.encoded.clear(); this.encodedSize = 0; }
      this.encoded.set(key, dataUrl);
      this.encodedSize += dataUrl.length;
      atlases.push({ dataUrl, columns, indices: batch });
    }
    return atlases;
  }

  /** The master opens any door; a player only one they can see and stand beside. */
  toggleDoor(id: string, actor: Cell, gm: boolean, occupied: (cell: Cell) => boolean): boolean {
    const door = this.secret.doors.find(d => d.id === id);
    if (!door) return false;
    if (!gm) {
      const i = door.cell.y * this.grid.width + door.cell.x;
      const visible = new Uint8Array(this.grid.cells.length);
      if (!this.fogged || this.visible.has(i)) visible[i] = 1;
      if (!canToggleDoor(door, actor, visible, this.grid)) return false;
    }
    if (door.open && occupied(door.cell)) return false;
    this.secret = { ...this.secret, doors: this.secret.doors.map(d => d.id === id ? { ...d, open: !d.open } : d) };
    this.grid = effectiveGrid(this.published.scene.grid, this.secret.doors);
    return true;
  }

  paint(center: Cell, mode: FogMode): boolean {
    if (!this.fogged || center.x >= this.grid.width || center.y >= this.grid.height) return false;
    const cells = [...disk(this.grid.hex, center, FOG_RADIUS)];
    this.secret = { ...this.secret, fog: paintFog(this.grid, this.secret.fog, cells, mode) };
    return true;
  }
}