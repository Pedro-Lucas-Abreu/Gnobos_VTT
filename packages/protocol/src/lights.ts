// What each character carries to see by. Radii are in map cells (1.5 m each).
export const LIGHT_SET = "light:set", LIGHT_VIEW = "light:view";
export const LIGHTS = {
  none: { label: "Nenhuma", radius: 0 }, candle: { label: "Vela", radius: 2 },
  torch: { label: "Tocha", radius: 6 }, lantern: { label: "Lanterna", radius: 10 },
} as const;
export type LightKind = keyof typeof LIGHTS;
export const isLight = (value: unknown): value is LightKind => typeof value === "string" && Object.hasOwn(LIGHTS, value);
