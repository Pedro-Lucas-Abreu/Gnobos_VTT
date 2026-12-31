import { createHash, randomBytes } from "node:crypto";
import { closeSync, copyFileSync, existsSync, fsyncSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { PublishedSceneV1 } from "@gnobos/protocol";
import type { FeatureSnapshot } from "./features.ts";
import type { CombatSnapshot } from "./combat.ts";
import type { MapSnapshot } from "./world.ts";
import type { PlacesData } from "./places.ts";
import type { CustomView } from "@gnobos/protocol";

export type Member = {
  id: string; name: string; color: string; appearanceId: string;
  direction: string; x?: number; y?: number; seen?: number;
};
/** Everything a table needs to resume. Tokens are stored only as hashes. */
export type Campaign = {
  version: 1; code: string; gmId: string; paused: boolean;
  members: Record<string, Member>;
  published: PublishedSceneV1;
  features: FeatureSnapshot;
  map?: MapSnapshot;
  combat?: CombatSnapshot;
  /** Absent in tables saved before there was more than one map. */
  places?: PlacesData;
  custom?: CustomView;
  lights?: [string, import("@gnobos/protocol").LightKind][];
};

// The code becomes a file name, so nothing outside this alphabet is ever accepted.
export const CAMPAIGN_CODE = /^[A-Za-z0-9_-]{6,32}$/;
export const PLAYER_TOKEN = /^[A-Za-z0-9_-]{32,64}$/;
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
export const newMemberId = () => randomBytes(8).toString("hex");

export class CampaignStore {
  private directory: string;
  private limit: number;
  constructor(directory: string, limit = 200) {
    this.directory = directory;
    this.limit = limit;
    mkdirSync(directory, { recursive: true });
  }
  load(code: string): Campaign | undefined {
    if (!CAMPAIGN_CODE.test(code)) return;
    const file = join(this.directory, `${code}.json`);
    if (!existsSync(file)) return;
    try {
      const data = JSON.parse(readFileSync(file, "utf8")) as Campaign;
      return data.version === 1 && data.code === code ? data : undefined;
    } catch (error) {
      // Parser messages can quote the file, so they stay in the server log.
      console.error("Damaged table file", code, error);
    }
  }
  // Audio ids are issued by the server, and still checked before becoming a file name.
  private audioFile(id: string) {
    if (!/^audio-[0-9a-f]{32}$/.test(id)) throw new Error("Invalid audio id");
    return join(this.directory, "audio", id);
  }
  putAudio(id: string, data: string) {
    mkdirSync(join(this.directory, "audio"), { recursive: true });
    writeFileSync(this.audioFile(id), data, { mode: 0o600 });
  }
  getAudio(id: string) {
    const file = this.audioFile(id);
    return existsSync(file) ? readFileSync(file, "utf8") : undefined;
  }
  removeAudio(id: string) { rmSync(this.audioFile(id), { force: true }); }
  // One file per place left behind: maps are large and change only when the party leaves.
  private placeFile(code: string, id: string) {
    if (!CAMPAIGN_CODE.test(code) || !/^[0-9a-f]{16}$/.test(id)) throw new Error("Invalid place id");
    return join(this.directory, "places", `${code}.${id}`);
  }
  putPlace(code: string, id: string, data: string) {
    mkdirSync(join(this.directory, "places"), { recursive: true });
    const file = this.placeFile(code, id);
    writeFileSync(`${file}.tmp`, data, { mode: 0o600 });
    renameSync(`${file}.tmp`, file);
  }
  getPlace(code: string, id: string) {
    const file = this.placeFile(code, id);
    return existsSync(file) ? readFileSync(file, "utf8") : undefined;
  }
  removePlace(code: string, id: string) { rmSync(this.placeFile(code, id), { force: true }); }
  /** Keeps the version about to be replaced by a restored backup. */
  keep(code: string) {
    if (!CAMPAIGN_CODE.test(code)) return;
    const file = join(this.directory, `${code}.json`);
    if (existsSync(file)) copyFileSync(file, `${file}.bak`);
  }
  full() {
    return readdirSync(this.directory).filter(name => name.endsWith(".json")).length >= this.limit;
  }
  /** Written to a temporary file first, so a crash never leaves half a table. */
  save(campaign: Campaign) {
    if (!CAMPAIGN_CODE.test(campaign.code)) throw new Error("Invalid campaign code");
    const file = join(this.directory, `${campaign.code}.json`);
    if (!existsSync(file) && this.full()) throw new Error("Limite de mesas salvas atingido.");
    const handle = openSync(`${file}.tmp`, "w", 0o600);
    try { writeFileSync(handle, JSON.stringify(campaign)); fsyncSync(handle); }
    finally { closeSync(handle); }
    renameSync(`${file}.tmp`, file);
  }
}
