import {CASTING_ABILITY,abilityMod,proficiencyBonus,signed,type Sheet} from "@gnobos/protocol";
import {maxHp,resourcesOf,slotsOf} from "../../../../../packages/rules/src/progression/derive.ts";
import {heroLines,originLine,speciesTraits} from "../../../../../packages/rules/src/progression/display.ts";
import {SUBCLASSES} from "../../../../../packages/rules/src/progression/features-pt.ts";
import {gainsAt} from "../../../../../packages/rules/src/progression/level-up.ts";
import "./guided.css";

/** What the class, the level and the guided choices add to the sheet. */
export default function HeroSummary({sheet}:{sheet:Sheet}){
  const {classId,level,hero}=sheet;
  if(!classId)return null;
  const casting=CASTING_ABILITY[classId],magic=casting?abilityMod(sheet.abilities[casting])+proficiencyBonus(level):0,slots=slotsOf(sheet);
  const features=Array.from({length:level},(_,i)=>gainsAt(classId,i+1,hero?.subclass??"").filter(g=>!g.choice).map(g=>({...g,level:i+1}))).flat()
    // A sheet typed by hand has not said which subclass it follows.
    .filter(g=>hero?.subclass||gainsAt(classId,g.level,"none").some(own=>own.id===g.id));
  return <details className="hero-summary"><summary>Classe, traços e magias{hero?.subclass&&<small>{SUBCLASSES[hero.subclass]?.[0]}</small>}</summary>
    <p className="pills"><span>PV pela média: <b>{maxHp(sheet)}</b></span>{casting&&<><span>CD das magias <b>{8+magic}</b></span><span>Ataque mágico <b>{signed(magic)}</b></span></>}
      {slots.map((n,i)=>n?<span key={i}>Espaços nv. {i+1}: <b>{n}</b></span>:null)}
      {resourcesOf(sheet).map(([label,value])=><span key={label}>{label}: <b>{value}</b></span>)}</p>
    {hero?.species&&<p><strong>Origem:</strong> {originLine(sheet)}</p>}
    {heroLines(sheet).map(([label,entries])=><p key={label}><strong>{label}:</strong> {entries.join(", ")}</p>)}
    <h3>Traços</h3>{speciesTraits(sheet).map(([id,name,summary])=><p key={id}><strong>{name}</strong> <small>espécie</small><br/>{summary}</p>)}{features.map(f=><p key={f.id}><strong>{f.name}</strong> <small>nível {f.level}</small><br/>{f.summary}</p>)}
  </details>;
}
