import { randomBytes } from "node:crypto";
import { MAX_PLACES, PLACE_HEIGHT, PLACE_WIDTH, type PlaceOp, type PlacesView, type PublishedSceneV1 } from "@gnobos/protocol";
import type { MapSnapshot } from "./world.ts";
import type { FoeStash } from "./combat.ts";
import type { SceneStash } from "./features.ts";

/** Everything left behind in a place the party is not in. */
export type Stash = { published: PublishedSceneV1; map: MapSnapshot; foes: FoeStash; features: SceneStash };
/** `name` is missing while the place has never been named; its map's title stands in. */
type Entry = { id: string; name?: string; x: number; y: number; visited: boolean };
export type PlacesData = { current: string; list: Entry[]; links: [string, string][] };

const newId = () => randomBytes(8).toString("hex");

export class Places {
  data: PlacesData;
  constructor(saved?: PlacesData) {
    const first = newId();
    this.data = saved ?? { current: first, list: [{ id: first, x: PLACE_WIDTH / 2, y: PLACE_HEIGHT / 2, visited: true }], links: [] };
  }
  find(id: string) { return this.data.list.find(p => p.id === id); }
  get full() { return this.data.list.length >= MAX_PLACES; }

  /** A new, unvisited place next to the current one and linked to it. */
  add(name: string): string {
    const from = this.find(this.data.current)!, id = newId();
    let spot = { x: from.x, y: from.y };
    search: for (let radius = 170; radius <= 850; radius += 110) for (let step = 0; step < 12; step++) {
      const angle = step * Math.PI / 6 + radius;
      const x = Math.round(from.x + radius * Math.cos(angle)), y = Math.round(from.y + radius * Math.sin(angle) * .7);
      if (x < 70 || y < 40 || x > PLACE_WIDTH - 70 || y > PLACE_HEIGHT - 40) continue;
      if (this.data.list.some(p => Math.hypot(p.x - x, (p.y - y) * 1.6) < 150)) continue;
      spot = { x, y };
      break search;
    }
    this.data.list.push({ id, name, ...spot, visited: false });
    this.data.links.push([from.id, id]);
    return id;
  }

  /** Changes to the web itself. Travelling and adding also move maps, so the room does those. */
  edit(command: Exclude<PlaceOp, { op: "add" | "go" }>): boolean {
    if (command.op === "link") {
      if (!this.find(command.a) || !this.find(command.b)) return false;
      this.data.links = this.data.links.filter(([a, b]) => !(a === command.a && b === command.b) && !(a === command.b && b === command.a));
      if (command.on) this.data.links.push([command.a, command.b]);
      return true;
    }
    const place = this.find(command.id);
    if (!place) return false;
    if (command.op === "rename") place.name = command.name;
    else if (command.op === "move") { place.x = command.x; place.y = command.y; }
    else {
      if (place.id === this.data.current) return false;
      this.data.list = this.data.list.filter(p => p !== place);
      this.data.links = this.data.links.filter(pair => !pair.includes(place.id));
    }
    return true;
  }

  /** The party leaves the current place for another. The title sticks to the one left behind. */
  travel(id: string, leavingTitle: string) {
    this.find(this.data.current)!.name ??= leavingTitle;
    this.data.current = id;
    this.find(id)!.visited = true;
  }

  view(gm: boolean, currentTitle: string): PlacesView {
    const places = this.data.list.filter(p => gm || p.visited)
      .map(p => ({ id: p.id, name: p.name ?? currentTitle, x: p.x, y: p.y, visited: p.visited }));
    const known = new Set(places.map(p => p.id));
    return { current: this.data.current, places, links: this.data.links.filter(([a, b]) => known.has(a) && known.has(b)) };
  }
}
