import { validatePoiScene } from "@gnobos/world/interactions/validate";
import { isAudioData, MAX_AUDIO_FILES, MAX_PLACES } from "@gnobos/protocol";
import { CAMPAIGN_CODE, type Campaign } from "./store.ts";

export type Backup = { kind: "gnobos-backup"; version: 1; campaign: Campaign; audio: [string, string][]; places?: [string, string][] };

const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);

/** Shape check for an uploaded file. The caller still builds the map and the fight from it before saving. */
export function parseBackup(text: string): Backup | undefined {
  try {
    const data = JSON.parse(text) as Backup;
    if (data.kind !== "gnobos-backup" || data.version !== 1) return;
    const { campaign: c, audio } = data;
    if (c.version !== 1 || !CAMPAIGN_CODE.test(c.code) || typeof c.gmId !== "string" || typeof c.paused !== "boolean") return;
    const members = Object.entries(c.members);
    if (members.length > 32 || !members.some(([, m]) => m.id === c.gmId)) return;
    if (!members.every(([hash, m]) => /^[0-9a-f]{64}$/.test(hash) && [m.id, m.name, m.color, m.appearanceId, m.direction].every(v => typeof v === "string"))) return;
    if (!Number.isSafeInteger(c.published.revision) || !isObject(c.published.scene) || !isObject(c.features.poi)) return;
    if (![c.features.sprites, c.features.rolls].every(Array.isArray)) return;
    validatePoiScene(c.features.scene);
    if (!Array.isArray(audio) || audio.length > MAX_AUDIO_FILES) return;
    if (!audio.every(([id, content]) => /^audio-[0-9a-f]{32}$/.test(id) && isAudioData(content))) return;
    if (c.places) {
      const { current, list, links } = c.places, stashed = new Map(data.places ?? []);
      const id = (v: unknown) => typeof v === "string" && /^[0-9a-f]{16}$/.test(v);
      if (!Array.isArray(list) || list.length > MAX_PLACES || !list.some(p => p.id === current) || !Array.isArray(links)) return;
      if (!list.every(p => id(p.id) && (p.id === current || typeof stashed.get(p.id) === "string"))) return;
      if (![...stashed.keys()].every(id)) return;
    }
    return data;
  } catch { return; }
}
