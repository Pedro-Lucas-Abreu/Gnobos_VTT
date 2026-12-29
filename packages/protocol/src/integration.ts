// Public integration projections. Domain documents remain owned by each feature.
// Version changes must be additive or explicitly migrated.
export const INTEGRATION_VERSION = 1 as const;
export const GM_CONTEXT_REQUEST = "gm:context:get" as const;
export const GM_CONTEXT_RESPONSE = "gm:context" as const;

export type SceneViewV1 = Readonly<{
  schemaVersion: 1;
  id: string;
  title: string;
  grid: Readonly<{ width: number; height: number; cells: readonly (0 | 1 | 2 | 3)[]; hex?: true }>;
}>;

export type AppearanceRefV1 = Readonly<{ schemaVersion: 1; appearanceId: string }>;
export type RulesRefV1 = Readonly<{ schemaVersion: 1; rulesetId: string; sheetId: string }>;
export type PublicPoiViewV1 = Readonly<{
  schemaVersion: 1; id: string; x: number; y: number; label: string;
}>;
export type GmContextV1 = Readonly<{
  schemaVersion: 1;
  preparationId: string;
}>;

export function isSceneView(value: unknown): value is SceneViewV1 {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const scene = value as Record<string, unknown>;
  if (scene.schemaVersion !== 1 || typeof scene.id !== "string" || !scene.id ||
      typeof scene.title !== "string" || !scene.title || !scene.grid ||
      typeof scene.grid !== "object" || Array.isArray(scene.grid)) return false;
  const grid = scene.grid as Record<string, unknown>;
  const { width, height, cells } = grid;
  return typeof width === "number" && typeof height === "number" &&
    Number.isSafeInteger(width) && Number.isSafeInteger(height) && width > 0 && height > 0 &&
    width <= 65536 && height <= 65536 && width * height <= 1_000_000 &&
    Array.isArray(cells) && cells.length === width * height &&
    (grid.hex === undefined || grid.hex === true) &&
    Array.from(cells).every(c => c === 0 || c === 1 || c === 2 || c === 3);
}

/** Construct a public projection from an already-authorized scene, never spread a raw domain document. */
export function projectSceneView(value: unknown): SceneViewV1 | undefined {
  if (!isSceneView(value)) return;
  return {
    schemaVersion: 1, id: value.id, title: value.title,
    grid: { width: value.grid.width, height: value.grid.height, cells: [...value.grid.cells], ...(value.grid.hex ? { hex: true as const } : {}) },
  };
}

export const APPEARANCE_SET = "appearance:set" as const;

export const SCENE_GET = "scene:get" as const;
export const SCENE_PUBLISH = "scene:publish" as const;
export const SCENE_UPDATE = "scene:update" as const;
export const SCENE_RESULT = "scene:result" as const;
export type PublishedSceneV1 = Readonly<{
  revision: number;
  scene: SceneViewV1;
  spawn: Readonly<{x:number;y:number}>;
  /** The image is withheld from players while the map is under fog of war. */
  raster?: Readonly<{width:number;height:number;cellSize:number;originX:number;originY:number;dataUrl?:string}>;
  fog?: boolean;
  /** Preparation data, sent to the master only. */
  prep?: Readonly<{vision:boolean;doors?:unknown;fog?:unknown;lighting?:unknown}>;
}>;
export type SceneResult = {ok:true;revision:number} | {ok:false;error:string};
