// Minimal 5e mechanical sheet. No class automation, inventory, HP or visual data;
// encounter remains the authority for live health, conditions and turn resources.
import type {Purpose} from '../dice/roller.ts';
export const ABILITIES=['str','dex','con','int','wis','cha'] as const;
export type Ability=typeof ABILITIES[number];
export const SKILL_ABILITIES={
  acrobatics:'dex',animalHandling:'wis',arcana:'int',athletics:'str',deception:'cha',history:'int',
  insight:'wis',intimidation:'cha',investigation:'int',medicine:'wis',nature:'int',perception:'wis',
  performance:'cha',persuasion:'cha',religion:'int',sleightOfHand:'dex',stealth:'dex',survival:'wis'
} as const satisfies Record<string,Ability>;
export type Skill=keyof typeof SKILL_ABILITIES;
export const SKILLS=Object.keys(SKILL_ABILITIES) as Skill[];
export type Rank=0|1|2;
export type Sheet={
  schemaVersion:1;actorId:string;level:number;abilities:Record<Ability,number>;
  saves:Record<Ability,boolean>;skills:Record<Skill,Rank>;
  armorClass:number;initiativeBonus:number;spellAbility:Ability|null;
};
export type Check =
  | {kind:'ability'|'save';ability:Ability}
  | {kind:'skill';skill:Skill}
  | {kind:'initiative'}
  | {kind:'spellAttack'};
export type CheckRoll={check:Check;modifier:number;expression:string;purpose:Purpose};
const integer=(n:unknown,min:number,max:number):number=>{
  if(typeof n!=='number'||!Number.isSafeInteger(n)||n<min||n>max)throw new Error('Invalid sheet number');
  return n;
};
function object(value:unknown,keys:readonly string[]):Record<string,unknown>{
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid sheet object');
  const obj=value as Record<string,unknown>;
  if(Object.keys(obj).length!==keys.length||!keys.every(k=>Object.hasOwn(obj,k)))throw new Error('Invalid sheet fields');
  return obj;
}
const bool=(v:unknown):boolean=>{if(typeof v!=='boolean')throw new Error('Invalid saving throw proficiency');return v;};
function map<K extends string,V>(keys:readonly K[],f:(key:K)=>V):Record<K,V>{
  return Object.fromEntries(keys.map(k=>[k,f(k)])) as Record<K,V>;
}
function ability(v:unknown):Ability{
  if(!ABILITIES.includes(v as Ability))throw new Error('Invalid ability');
  return v as Ability;
}
function skill(v:unknown):Skill{
  if(!SKILLS.includes(v as Skill))throw new Error('Invalid skill');
  return v as Skill;
}
export function validateSheet(value:unknown):Sheet{
  const o=object(value,['schemaVersion','actorId','level','abilities','saves','skills','armorClass','initiativeBonus','spellAbility']);
  if(o.schemaVersion!==1||typeof o.actorId!=='string'||!/^[-_a-zA-Z0-9]{1,96}$/.test(o.actorId))throw new Error('Invalid sheet identity');
  const a=object(o.abilities,ABILITIES),s=object(o.saves,ABILITIES),k=object(o.skills,SKILLS);
  return {
    schemaVersion:1,actorId:o.actorId,level:integer(o.level,1,20),
    abilities:map(ABILITIES,x=>integer(a[x],1,30)),
    saves:map(ABILITIES,x=>bool(s[x])),
    skills:map(SKILLS,x=>integer(k[x],0,2) as Rank),
    armorClass:integer(o.armorClass,0,40),initiativeBonus:integer(o.initiativeBonus,-20,20),
    spellAbility:o.spellAbility===null?null:ability(o.spellAbility)
  };
}
export function newSheet(actorId:string):Sheet{
  return validateSheet({schemaVersion:1,actorId,level:1,abilities:map(ABILITIES,()=>10),
    saves:map(ABILITIES,()=>false),skills:map(SKILLS,()=>0),armorClass:10,initiativeBonus:0,spellAbility:null});
}
export const abilityModifier=(score:number)=>Math.floor((integer(score,1,30)-10)/2);
export const proficiencyBonus=(level:number)=>2+Math.floor((integer(level,1,20)-1)/4);
export const signed=(n:number)=>n>=0?'+'+n:String(n);
export function deriveSheet(input:Sheet){
  const s=validateSheet(input),pb=proficiencyBonus(s.level);
  const modifiers=map(ABILITIES,k=>abilityModifier(s.abilities[k]));
  const saves=map(ABILITIES,k=>modifiers[k]+(s.saves[k]?pb:0));
  const skills=map(SKILLS,k=>modifiers[SKILL_ABILITIES[k]]+s.skills[k]*pb);
  return {modifiers,proficiency:pb,saves,skills,initiative:modifiers.dex+s.initiativeBonus,
    passivePerception:10+skills.perception,
    spell:s.spellAbility===null?null:{modifier:modifiers[s.spellAbility],attack:modifiers[s.spellAbility]+pb,dc:8+modifiers[s.spellAbility]+pb}};
}
export function deriveCheck(s:Sheet,check:Check):CheckRoll{
  const d=deriveSheet(s);
  let modifier:number,purpose:Purpose;
  switch(check.kind){
    case 'ability':modifier=d.modifiers[ability(check.ability)];purpose='skill';break;
    case 'save':modifier=d.saves[ability(check.ability)];purpose='save';break;
    case 'skill':modifier=d.skills[skill(check.skill)];purpose='skill';break;
    case 'initiative':modifier=d.initiative;purpose='initiative';break;
    case 'spellAttack':if(!d.spell)throw new Error('No spellcasting ability');modifier=d.spell.attack;purpose='attack';break;
    default:throw new Error('Invalid sheet check');
  }
  return {check,modifier,expression:'1d20'+(modifier===0?'':signed(modifier)),purpose};
}
