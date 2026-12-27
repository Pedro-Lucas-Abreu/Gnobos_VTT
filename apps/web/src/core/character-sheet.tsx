import {useState} from "react";
import {CLASS_IDS,proficiencyBonus,type Build,type ClassId,type StatBlock,
  abilityMod,CASTING_ABILITY,type Sheet} from "@gnobos/protocol";

export const CLASS_NAMES:Record<ClassId,string>={barbarian:"Bárbaro",bard:"Bardo",cleric:"Clérigo",druid:"Druida",fighter:"Guerreiro",monk:"Monge",paladin:"Paladino",ranger:"Patrulheiro",rogue:"Ladino",sorcerer:"Feiticeiro",warlock:"Bruxo",wizard:"Mago"};
const HIT_DIE:Record<ClassId,number>={barbarian:12,bard:8,cleric:8,druid:8,fighter:10,monk:8,paladin:10,ranger:10,rogue:8,sorcerer:6,warlock:8,wizard:6};
type Weapon={name:string;die:string;range:number;use:"str"|"dex"|"best"};
const WEAPONS:Weapon[]=[
  {name:"Desarmado / bordão",die:"1d6",range:1,use:"str"},{name:"Adaga",die:"1d4",range:1,use:"best"},
  {name:"Espada curta",die:"1d6",range:1,use:"best"},{name:"Rapieira",die:"1d8",range:1,use:"best"},
  {name:"Espada longa",die:"1d8",range:1,use:"str"},{name:"Machado grande",die:"1d12",range:1,use:"str"},
  {name:"Espada grande",die:"2d6",range:1,use:"str"},{name:"Arco curto",die:"1d6",range:16,use:"dex"},
  {name:"Arco longo",die:"1d8",range:30,use:"dex"},{name:"Besta leve",die:"1d8",range:16,use:"dex"},
];
const signed=(n:number)=>n?(n>0?"+":"")+n:"";

/** A starting point from class and level; the player still edits every number. */
export function suggestStats(build:Build,mods:{str:number;dex:number;con:number},weapon:Weapon,speed:number):StatBlock{
  const die=HIT_DIE[build.classId];
  const hpMax=Math.max(build.level,die+mods.con+(build.level-1)*(die/2+1+mods.con));
  const mod=weapon.use==="str"?mods.str:weapon.use==="dex"?mods.dex:Math.max(mods.str,mods.dex);
  const ac=10+mods.dex+(build.classId==="barbarian"?mods.con:0);
  return {hpMax,ac:Math.max(0,ac),attack:proficiencyBonus(build.level)+mod,damage:weapon.die+signed(mod),initiative:mods.dex,speed,range:weapon.range};
}

export function ClassPicker({saved,sheet,disabled,onSuggest,onBuild}:{saved?:Build;sheet?:Sheet|null;disabled?:boolean;onSuggest:(stats:StatBlock)=>void;
  /** The class chosen so far; it is sent together with the sheet. */
  onBuild:(build:Build|null)=>void}){
  // Numbers already typed into the D&D sheet are not asked for again.
  const [classId,setClass]=useState<ClassId|"">(saved?.classId??sheet?.classId??""),[level,setLevel]=useState(saved?.level??sheet?.level??1);
  const from=(score:number|undefined)=>Math.max(-5,Math.min(5,abilityMod(score??10)));
  const cast=sheet?.classId?CASTING_ABILITY[sheet.classId]:undefined;
  const [mods,setMods]=useState({str:from(sheet?.abilities.str),dex:from(sheet?.abilities.dex),con:from(sheet?.abilities.con),
    casting:saved?.casting??(cast?from(sheet?.abilities[cast]):0)}),[weapon,setWeapon]=useState(1);
  const build=(c:ClassId,l:number,casting:number):Build=>({classId:c,level:l,casting});
  const change=(c:ClassId|"",l:number,casting:number)=>{setClass(c);setLevel(l);setMods(m=>({...m,casting}));onBuild(c?build(c,l,casting):null);};
  const pick=(value:number,set:(n:number)=>void,label:string)=><label>{label}<select value={value} disabled={disabled} onChange={e=>set(Number(e.target.value))}>{Array.from({length:11},(_,i)=>i-5).map(n=><option key={n} value={n}>{n>0?"+"+n:n}</option>)}</select></label>;
  return <div className="class-picker">
    <label>Classe<select value={classId} disabled={disabled} onChange={e=>change(e.target.value as ClassId|"",level,mods.casting)}>
      <option value="">Sem classe</option>{CLASS_IDS.map(c=><option key={c} value={c}>{CLASS_NAMES[c]}</option>)}</select></label>
    {classId&&<>
      <label>Nível<select value={level} disabled={disabled} onChange={e=>change(classId,Number(e.target.value),mods.casting)}>{Array.from({length:20},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select></label>
      {pick(mods.str,str=>setMods({...mods,str}),"Mod. Força")}
      {pick(mods.dex,dex=>setMods({...mods,dex}),"Mod. Destreza")}
      {pick(mods.con,con=>setMods({...mods,con}),"Mod. Constituição")}
      {pick(mods.casting,casting=>change(classId,level,casting),"Mod. de conjuração")}
      <label>Arma<select value={weapon} disabled={disabled} onChange={e=>setWeapon(Number(e.target.value))}>{WEAPONS.map((w,i)=><option key={w.name} value={i}>{w.name} ({w.die})</option>)}</select></label>
      <button type="button" className="subtle" disabled={disabled} onClick={()=>{onBuild(build(classId,level,mods.casting));onSuggest(suggestStats(build(classId,level,mods.casting),mods,WEAPONS[weapon]!,6));}}>Calcular números</button>
      <p className="muted"><small>Ajuste a CA conforme a armadura e depois salve a ficha.</small></p>
    </>}
  </div>;
}
