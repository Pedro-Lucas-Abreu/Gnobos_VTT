// The element is told by the effect colour, set by the SRD import and the combat spell list.
const ELEMENTS: Record<string, "fire" | "cold" | "lightning" | "radiant" | "necrotic" | "acid" | "force" | "heal" | "poison" | "thunder" | "psychic"> = {
  "#ff8c3b": "fire", "#8fd8ff": "cold", "#bfe4ff": "lightning", "#ffe9a3": "radiant", "#fff1b8": "radiant",
  "#9b7bb5": "necrotic", "#b6e35a": "acid", "#7ccf6b": "poison", "#7d8cff": "thunder", "#ff6ec7": "psychic", "#c79bff": "force", "#8ee6a0": "heal",
};
/** A spell with no known element keeps the sound of its shape. */
export const spellSound = <Shape extends string>(effect: { color: string; visual: Shape }) => ELEMENTS[effect.color.toLowerCase()] ?? effect.visual;

const NAMED: readonly [RegExp, string][] = [[/poison|veneno/i, "#7ccf6b"], [/thunder|trovejante|trovão|trovao/i, "#7d8cff"], [/psychic|psíquico|psiquico/i, "#ff6ec7"],
  [/fire|fogo|ígneo/i, "#ff8c3b"], [/cold|frio|gélido|gelo/i, "#8fd8ff"], [/lightning|elétrico|eletrico|relâmpago/i, "#bfe4ff"], [/radiant|radiante/i, "#ffe9a3"],
  [/necrotic|necrótico/i, "#9b7bb5"], [/acid|ácido/i, "#b6e35a"], [/force|energético|energia/i, "#c79bff"]];
/** A spell saved with the default colour takes the colour of the damage it names. */
export const damageColor = (color: string, damage: string) =>
  color.toLowerCase() === "#d5b575" ? NAMED.find(([word]) => word.test(damage))?.[1] ?? color : color;
