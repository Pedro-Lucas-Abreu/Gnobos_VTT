// The element is told by the effect colour, set by the SRD import and the combat spell list.
const ELEMENTS: Record<string, "fire" | "cold" | "lightning" | "radiant" | "necrotic" | "acid" | "force" | "heal"> = {
  "#ff8c3b": "fire", "#8fd8ff": "cold", "#bfe4ff": "lightning", "#ffe9a3": "radiant", "#fff1b8": "radiant",
  "#9b7bb5": "necrotic", "#b6e35a": "acid", "#7ccf6b": "acid", "#c79bff": "force", "#8ee6a0": "heal",
};
/** A spell with no known element keeps the sound of its shape. */
export const spellSound = <Shape extends string>(effect: { color: string; visual: Shape }) => ELEMENTS[effect.color.toLowerCase()] ?? effect.visual;
