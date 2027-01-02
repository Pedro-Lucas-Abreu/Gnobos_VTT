import type { SpellEffect } from "@gnobos/protocol";
import rawMonsters from "../../../packages/rules/src/data/srd-5.2-monsters.ts";
import { dragonBreath, withDefences, type Monster } from "../../../packages/rules/src/monsters2024.ts";
import { catalogSpells } from "../../../packages/rules/src/spell-catalog-2024.ts";
import { spellRecordKey } from "../../../packages/rules/src/spells.ts";
import { spellPt } from "../../../packages/rules/src/spell-pt.ts";
import { mapSpellRule, spellArea, spellReach, type MapSpellRule, type SpellArea } from "../../../packages/rules/src/combat/map-spells.ts";

const monsters = new Map((rawMonsters as Monster[]).map(monster => [monster.id, monster]));
const spells = new Map(catalogSpells.map(spell => [spell.id, spell]));
export const monsterMagicStats = (art?: string) => {
  const monster = art && monsters.get(art);
  return monster ? withDefences(monster).stats : undefined;
};

type NpcMagic = Pick<SpellEffect,"name"|"level"|"color"|"visual"> & {
  action?: "action" | "bonus" | "reaction";
  range?: number;
  area?: SpellArea;
  rule?: MapSpellRule;
  dc?: number;
  concentration: boolean;
  concentrationRounds?: number;
  breath?: true;
  alternative?: boolean;
};

export function npcMagic(id: string, art?: string): NpcMagic | undefined {
  if (id === "dragon-breath") {
    const breath = dragonBreath(art ? monsters.get(art) : undefined);
    if (!breath) return;
    return {
      ...breath, level: 0, visual: "burst", color: "#f88745", action: "action",
      area: breath.rule.area, concentration: false, breath: true,
    };
  }
  const spell = spells.get(id);
  if (!spell) return;
  const key = spellRecordKey(spell);
  const time = spell.castingTime;
  const duration = /\b(\d+) (round|minute|hour|day)s?\b/i.exec(spell.duration);
  const unitRounds: Record<string,number> = {round:1,minute:10,hour:600,day:14400};
  const action = /^(?:1 )?(?:reação|reaction)/i.test(time) ? "reaction"
    : /^(?:1 )?(?:ação bônus|bonus action)/i.test(time) ? "bonus"
    : /^(?:1 ação|1 action|action(?: \(|$))/i.test(time) ? "action" : undefined;
  return {
    name: spellPt(spell).name, level: spell.level, visual: spell.visual.kind, color: spell.visual.color,
    action, range: spellReach(spell.range), area: spellArea(spell,key), rule: mapSpellRule(key),
    concentration: spell.concentration, alternative: key === "blindness-deafness",
    ...(duration ? {concentrationRounds:Number(duration[1])*unitRounds[duration[2]!.toLowerCase()]!} : {}),
  };
}
