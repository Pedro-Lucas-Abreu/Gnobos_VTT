import {useMemo} from "react";
import {CLASS_NAMES,abilityMod,proficiencyBonus,signed,type ClassId,type Sheet,type CustomView} from "@gnobos/protocol";
import {listOf,maxHp,resourcesOf,slotsOf,pactSlotsOf,castingAbilityForClass} from "../../../../../packages/rules/src/progression/derive.ts";
import {classLevelsOf,subclassOf} from "../../../../../packages/rules/src/progression/class-levels.ts";
import {entryName,heroLines,originLine,speciesTraits} from "../../../../../packages/rules/src/progression/display.ts";
import {buildSupplementalCatalog,manualFeatText,supplementalSubclassName} from "../../../../../packages/rules/src/progression/supplemental.ts";
import {FEATS,SUBCLASSES} from "../../../../../packages/rules/src/progression/features-pt.ts";
import {featAutomation,reviewedFeatNeedsVerification} from "../../../../../packages/rules/src/progression/feat-mechanics.ts";
import {subclassFor,subclassText} from "../../../../../packages/rules/src/progression/catalog.ts";
import {gainsAt} from "../../../../../packages/rules/src/progression/level-up.ts";
import "./guided.css";

/** What the class, the level and the guided choices add to the sheet. */
export default function HeroSummary({sheet,custom}:{sheet:Sheet;custom?:CustomView}){
  const supplemental=useMemo(()=>buildSupplementalCatalog(custom),[custom]);
  const {classId,level,hero}=sheet;
  if(!classId)return null;
  const levels=Object.entries(classLevelsOf(sheet)) as [ClassId,number][];
  const slots=slotsOf(sheet),pact=pactSlotsOf(sheet);
  const talents=[...new Set([...listOf(sheet,"feats"),...listOf(sheet,"styles")])];
  const features=levels.flatMap(([id,n])=>Array.from({length:n},(_,i)=>gainsAt(id,i+1,subclassOf(sheet,id),supplemental).filter(g=>!g.choice).map(g=>({...g,level:i+1,classId:id}))).flat()
    .filter(g=>subclassOf(sheet,g.classId)||gainsAt(g.classId,g.level,"none").some(own=>own.id===g.id)));
  return <details className="hero-summary"><summary>Classes, traços e magias<small>{levels.map(([id,n])=>`${CLASS_NAMES[id]} ${n}`).join(" / ")}</small></summary>
    <ul className="gains">{levels.map(([id,n])=><li key={id}><strong>{CLASS_NAMES[id]} · nível {n}</strong><span>{(subclassFor(id,subclassOf(sheet,id))?subclassText(subclassFor(id,subclassOf(sheet,id))!)[0]:undefined)??SUBCLASSES[subclassOf(sheet,id)]?.[0]??supplementalSubclassName(subclassOf(sheet,id),supplemental)??"Sem subclasse escolhida"}</span></li>)}</ul>
    <p className="pills"><span>PV pela média: <b>{maxHp(sheet)}</b></span>
      {levels.map(([id])=>{const ability=castingAbilityForClass(sheet,id);if(!ability)return null;const magic=abilityMod(sheet.abilities[ability])+proficiencyBonus(level);return <span key={id}>{CLASS_NAMES[id]} · CD <b>{8+magic}</b> · ataque mágico <b>{signed(magic)}</b></span>;})}
      {slots.map((n,i)=>n?<span key={i}>Espaços nv. {i+1}: <b>{n}</b></span>:null)}
      {pact.map((n,i)=>n?<span key={`pact-${i}`}>Pacto nv. {i+1}: <b>{n}</b></span>:null)}
      {resourcesOf(sheet).map(([label,value])=><span key={label}>{label}: <b>{value}</b></span>)}</p>
    {hero?.species&&<p><strong>Origem:</strong> {originLine(sheet)}</p>}
    {heroLines(sheet,supplemental).map(([label,entries])=><p key={label}><strong>{label}:</strong> {entries.join(", ")}</p>)}
    {talents.length>0&&<details className="feat-reminders"><summary>Lembrete de talentos e estilos</summary>{talents.map(id=>{
      const manual=supplemental.feats.find(f=>f.id===id),auto=featAutomation(id),summary=FEATS[id]?.[1];
      return <article key={id}><h4>{entryName("feats",id,supplemental)}</h4>{manual?<p>{manualFeatText(manual)}</p>:<>
        {summary&&<p>{summary}</p>}{reviewedFeatNeedsVerification(sheet,id)?<p role="status"><strong>Registro anterior:</strong> este talento ainda não tem suas escolhas de automação registradas. Confira os benefícios com o mestre; nenhum ponto ou uso é concedido retroativamente.</p>:<p><strong>{auto.label}:</strong> {auto.detail}</p>}</>}</article>;
    })}</details>}
    <h3>Traços</h3>{speciesTraits(sheet).map(([id,name,summary])=><p key={id}><strong>{name}</strong> <small>espécie</small><br/>{summary}</p>)}{features.map(f=><p key={`${f.classId}-${f.id}-${f.level}`}><strong>{f.name}</strong> <small>{CLASS_NAMES[f.classId]} · nível {f.level}</small><br/>{f.summary}</p>)}
  </details>;
}
