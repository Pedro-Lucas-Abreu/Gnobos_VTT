/** SRD 5.2 monsters for the master's bestiary. */
import { DAMAGE_KINDS, type DamageKind, type StatBlock } from "../../protocol/src/index.ts";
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
  const scores=monster.lines.map(l=>["STR","DEX","CON","INT","WIS","CHA"].map(a=>new RegExp(`\\b${a} (\\d+)`).exec(l)?.[1])).find(s=>s.every(Boolean));
  return {...monster,stats:{...monster.stats,
    ...(scores?{saves:scores.map(n=>Math.floor((Number(n)-10)/2))}:{}),
    ...(hit&&DAMAGE_KINDS.includes(hit)?{damageType:hit}:{}),
    ...(resist.length?{resist}:{}),...(immune.length?{immune}:{}),...(vulnerable.length?{vulnerable}:{}),
    ...(size?{size}:{}),
    ...(multi&&NUMBERS[multi]?{attacks:NUMBERS[multi]}:{}),
    // The SRD entries here do not carry the daily count; three is the usual one.
    ...(entries.some(([name])=>name.startsWith("Legendary Resistance"))?{legendary:3}:{}),
  }};
}
