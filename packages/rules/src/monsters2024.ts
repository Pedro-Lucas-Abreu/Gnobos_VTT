/** SRD 5.2 monsters for the master's bestiary. */
import { abilityMod, COMBAT_CONDITIONS, DAMAGE_KINDS, type CombatCondition, type DamageKind, type SpellAbility, type StatBlock } from "../../protocol/src/index.ts";
import type { MapSpellRule, SpellArea } from "./combat/map-spells.ts";
export type Monster={
  id:string;name:string;alias:string;challenge:number;
  stats:StatBlock;
  /** False when the table's single attack is a placeholder the master should check. */
  exactAttack:boolean;
  lines:string[];sections:[string,[string,string][]][];
};

let cached:Promise<Monster[]>|undefined;
/** Fetched as its own chunk the first time it is needed. */
export function loadMonsters2024():Promise<Monster[]>{
  return cached??=import("./data/srd-5.2-monsters.ts").then(module=>(module.default as Monster[]).map(withDefences))
    .catch(error=>{cached=undefined;throw error;});
}

const NUMBERS:Record<string,number>={two:2,three:3,four:4,five:5,six:6};
const SAVE_ABILITIES: Record<string, SpellAbility> = {Strength:"str", Dexterity:"dex", Constitution:"con", Intelligence:"int", Wisdom:"wis", Charisma:"cha"};
const BREATH_NAMES: Partial<Record<DamageKind, string>> = {acid:"Sopro Ácido", cold:"Sopro Gélido", fire:"Sopro de Fogo", lightning:"Sopro Elétrico", poison:"Sopro Venenoso"};
export type DragonBreath = { name: string; dc: number; rule: MapSpellRule & {area: SpellArea} };

/** The open stat blocks keep the full damage/save facts. Special breath variants stay manual. */
export function dragonBreath(monster?: Monster): DragonBreath | undefined {
  if (!monster?.lines[0]?.includes(" dragon,")) return;
  for (const [section, actions] of monster.sections) {
    if (section !== "Actions") continue;
    for (const [name, text] of actions) {
      if (!/^(Acid|Cold|Fire|Lightning|Poison|Steam) Breath$/.test(name)) continue;
      const fields = /^(\w+) Saving Throw: DC (\d+), each creature in an? (\d+)-foot(?:(-long), (\d+)-foot-?wide)? (Cone|Line)\. Failure: \d+ \((\d+d\d+)\) (\w+) damage\. Success: Half damage\./.exec(text);
      if (!fields) continue;
      const [, ability, dc, feet, , width, shape, dice, damage] = fields;
      const type = damage!.toLowerCase() as DamageKind;
      const label = name === "Steam Breath" ? "Sopro de Vapor" : BREATH_NAMES[type], save = SAVE_ABILITIES[ability!];
      if (label && save) return { name: label, dc: Number(dc), rule: { save, damage: { dice: dice!, type, half: true },
        area: { kind: shape === "Cone" ? "cone" : "line", feet: Number(feet), ...(width ? {width:Number(width)} : {}) } } };
    }
  }
}
/** Reads damage types, Multiattack and Legendary Resistance out of the monster's text. */
export function withDefences(monster:Monster):Monster{
  const listed=(label:string):DamageKind[]=>{
    const line=monster.lines.find(l=>l.startsWith(`${label}: `))?.slice(label.length+2)??"";
    return line.split(/[,;]\s*/).filter((t):t is DamageKind=>DAMAGE_KINDS.includes(t as DamageKind));
  };
  const entries=monster.sections.flatMap(([,list])=>list);
  const hit=entries.map(([,text])=>/Attack Roll:.*?Hit: \d+ (?:\([^)]*\) )?(\w+) damage/.exec(text)?.[1]?.toLowerCase()).find(Boolean) as DamageKind|undefined;
  const multi=entries.find(([name])=>name==="Multiattack")?.[1].match(/makes (\w+)/)?.[1];
  const size={Large:2,Huge:3,Gargantuan:4}[monster.lines[0]?.split(" ")[0] as "Large"];
  const resist=listed("Resistances"),immune=listed("Immunities"),vulnerable=listed("Vulnerabilities");
  const creatureType = /^(?:Tiny|Small|Medium|Large|Huge|Gargantuan)(?: or (?:tiny|small|medium|large|huge|gargantuan))? ([a-z]+)/.exec(monster.lines[0]??"")?.[1];
  const immunities = monster.lines.filter(l => /^(?:Condition )?Immunities: /i.test(l)).flatMap(l => l.split(": ")[1]?.split(/[,;]\s*/) ?? []);
  const conditionImmune = immunities.map(k => k.toLowerCase()).filter((k): k is CombatCondition => COMBAT_CONDITIONS.includes(k as CombatCondition));
  const saves: StatBlock["saves"] = Object.fromEntries(
    [...(monster.lines.find(l => l.startsWith("STR ")) ?? "").matchAll(/\b(STR|DEX|CON|INT|WIS|CHA) (\d+)/g)]
      .map(([, key, score]) => [key!.toLowerCase(), abilityMod(Number(score))]),
  );
  for (const [, ability, bonus] of (monster.lines.find(l => /^Saving Throws?:/.test(l)) ?? "").matchAll(/(Str|Dex|Con|Int|Wis|Cha)\s*([+-]\d+)/gi))
    saves[ability!.toLowerCase() as SpellAbility] = Number(bonus);
  const spellDc = entries.map(([name,text]) => name === "Spellcasting" ? /spell save DC (\d+)/i.exec(text)?.[1] : undefined).find(Boolean);
  return {...monster,stats:{...monster.stats,
    ...(size ? {size} : {}), ...(creatureType ? {creatureType} : {}), ...(spellDc ? {spellDc:Number(spellDc)} : {}),
    ...(Object.keys(saves).length ? {saves} : {}), ...(conditionImmune.length ? {conditionImmune} : {}),
    ...(hit&&DAMAGE_KINDS.includes(hit)?{damageType:hit}:{}),
    ...(resist.length?{resist}:{}),...(immune.length?{immune}:{}),...(vulnerable.length?{vulnerable}:{}),
    ...(size?{size}:{}),
    ...(multi&&NUMBERS[multi]?{attacks:NUMBERS[multi]}:{}),
    // The SRD entries here do not carry the daily count; three is the usual one.
    ...(entries.some(([name])=>name.startsWith("Legendary Resistance"))?{legendary:3}:{}),
  }};
}
