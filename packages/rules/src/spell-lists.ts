// Named variants in the spreadsheet share their existing SRD lineage.
export const SPELL_ALIASES: Readonly<Record<string, readonly string[]>> = {
  "acid-arrow": ["Melf's Acid Arrow", "Flecha Ácida de Melf"],
  "arcane-hand": ["Bigby's Hand", "Mão de Bigby"],
  "arcane-sword": ["Mordenkainen's Sword", "Espada de Mordenkainen"],
  "arcanists-magic-aura": ["Nystul's Magic Aura", "Aura Mágica de Nystul"],
  "black-tentacles": ["Evard's Black Tentacles", "Tentáculos Negros de Evard"],
  "faithful-hound": ["Mordenkainen's Faithful Hound", "Cão Fiel de Mordenkainen"],
  "floating-disk": ["Tenser's Floating Disk", "Disco Flutuante de Tenser"],
  "freezing-sphere": ["Otiluke's Freezing Sphere", "Esfera Congelante de Otiluke"],
  "hideous-laughter": ["Tasha's Hideous Laughter", "Riso Incontrolável de Tasha"],
  "instant-summons": ["Drawmij's Instant Summons", "Convocação Instantânea de Drawmij"],
  "irresistible-dance": ["Otto's Irresistible Dance", "Dança Irresistível de Otto"],
  "magnificent-mansion": ["Mordenkainen's Magnificent Mansion", "Mansão Magnífica de Mordenkainen"],
  "private-sanctum": ["Mordenkainen's Private Sanctum", "Santuário Privado de Mordenkainen"],
  "resilient-sphere": ["Otiluke's Resilient Sphere", "Esfera Resiliente de Otiluke"],
  "secret-chest": ["Leomund's Secret Chest", "Baú Secreto de Leomund"],
  "telepathic-bond": ["Rary's Telepathic Bond", "Vínculo Telepático de Rary"],
  "tiny-hut": ["Leomund's Tiny Hut", "Cabana Minúscula de Leomund"],
};

// Additional class membership for the original SRD records.
const ARTIFICER_SPELLS = new Set([
  "acid-splash", "aid", "alarm", "alter-self",
  "animate-objects", "arcane-eye", "arcane-hand", "arcane-lock",
  "blink", "blur", "continual-flame", "create-food-and-water",
  "creation", "cure-wounds", "dancing-lights", "darkvision",
  "detect-magic", "disguise-self", "dispel-magic", "dragons-breath",
  "elementalism", "enhance-ability", "enlarge-reduce", "expeditious-retreat",
  "fabricate", "faerie-fire", "false-life", "feather-fall",
  "fire-bolt", "fly", "freedom-of-movement", "glyph-of-warding",
  "grease", "greater-restoration", "guidance", "haste",
  "heat-metal", "identify", "invisibility", "jump",
  "lesser-restoration", "levitate", "light", "longstrider",
  "mage-hand", "magic-mouth", "magic-weapon", "message",
  "poison-spray", "prestidigitation", "private-sanctum", "protection-from-energy",
  "protection-from-poison", "purify-food-and-drink", "ray-of-frost", "resilient-sphere",
  "resistance", "revivify", "rope-trick", "sanctuary",
  "secret-chest", "see-invisibility", "shocking-grasp", "spare-the-dying",
  "spider-climb", "stone-shape", "stoneskin", "true-strike",
  "wall-of-stone", "water-breathing", "water-walk", "web",
]);

export function withArtificer<T extends string>(key: string, classes: readonly T[]): (T | "artificer")[] {
  if (ARTIFICER_SPELLS.has(key) && !classes.some(id => id === "artificer")) return ["artificer", ...classes];
  return [...classes];
}
