export const MAP_VIEW = "map:view" as const;
export const DOOR_TOGGLE = "door:toggle" as const;
export const FOG_PAINT = "fog:paint" as const;

export type DoorViewV1 = Readonly<{ id: string; x: number; y: number; open: boolean }>;
/** What one session may know about the live map beyond the public scene. */
export type MapViewV1 = Readonly<{
  revision: number;
  /** True when this session only receives what the party has seen. */
  fog: boolean;
  /** Forget everything received before. */
  reset: boolean;
  doors: readonly DoorViewV1[];
  /** Master only: the current manual fog, so preparing the map keeps changes made in play. */
  manualFog?: readonly (0 | 1 | 2)[] | null;
  /** [cell index, terrain] for cells in sight (and, on reset, remembered ones). */
  cells: readonly (readonly [number, number])[];
  visible: readonly number[];
  forget: readonly number[];
  /** Cropped pixels of cells not sent before; tile i sits at column i % columns. */
  atlases: readonly Readonly<{ dataUrl: string; columns: number; indices: readonly number[] }>[];
}>;
