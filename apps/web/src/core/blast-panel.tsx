import {useState} from "react";
import {ABILITY_IDS,ABILITY_NAMES,BLAST_DICE,DAMAGE_KINDS,DAMAGE_TYPE_NAMES,proficiencyBonus,type AbilityId,type DamageKind,type FighterViewV1} from "@gnobos/protocol";
import type {TableSession} from "./session.ts";
import type {ActiveEffect} from "./use-features.ts";
import {areaOn,caughtIn} from "./area.ts";

type Outcome="roll"|"fail"|"save"|"out";

/** For the master: who an area spell caught, and one button to settle the damage. */
export function BlastPanel({session,effect,onDone}:{session:TableSession;effect:ActiveEffect;onDone:()=>void}){
  const {grid}=session.published.scene,fighters=session.combat?.fighters??[];
  const caught=effect.area?caughtIn(grid,areaOn(grid,effect.area,effect.from,effect),fighters):[];
  // The list is settled when the spell lands; whoever walks away afterwards was still hit.
  const [ids]=useState(()=>caught.map(f=>f.id));
  const targets=ids.flatMap(id=>fighters.filter(f=>f.id===id));
  const caster=fighters.find(f=>f.x===effect.from.x&&f.y===effect.from.y);
  const [dice,setDice]=useState(effect.hit?.dice??""),[type,setType]=useState<DamageKind>(effect.hit?.type??"fire");
  const [save,setSave]=useState<AbilityId|"">(effect.hit?effect.hit.save??"":"dex"),[half,setHalf]=useState(effect.hit?.half??true);
  const [dc,setDc]=useState(()=>String(caster?.build?8+proficiencyBonus(caster.build.level)+caster.build.casting:13));
  const [outcomes,setOutcomes]=useState<Record<string,Outcome>>({});
  const outcome=(f:FighterViewV1)=>outcomes[f.id]??"roll";
  const chosen=targets.filter(f=>outcome(f)!=="out");
  const valid=BLAST_DICE.test(dice.replace(/\s/g,""))&&Number.isInteger(Number(dc))&&Number(dc)>=1&&Number(dc)<=40&&chosen.length>0;
  function apply(){
    session.fight({op:"blast",name:effect.name.slice(0,60),dice:dice.replace(/\s/g,""),type,save:save||null,dc:Number(dc),half,
      targets:chosen.map(f=>({id:f.id,outcome:outcome(f) as "roll"|"fail"|"save"}))});
    onDone();
  }
  return <div className="poi-card blast" role="group" aria-label={`Área de ${effect.name}`}>
    <strong>Área: {effect.name}</strong>
    {!targets.length&&<p className="muted">Ninguém foi pego.</p>}
    {targets.map(f=><label key={f.id}>{f.name}
      <select value={outcome(f)} onChange={e=>setOutcomes({...outcomes,[f.id]:e.target.value as Outcome})}>
        <option value="roll">{save?"Rolar salvaguarda":"Acertar"}</option>
        {save&&<><option value="fail">Falha automática</option><option value="save">Passa automática</option></>}
        <option value="out">Não atingir</option>
      </select></label>)}
    {!!targets.length&&<>
      <label>Dano<input value={dice} maxLength={12} placeholder="ex.: 8d6" onChange={e=>setDice(e.target.value)}/></label>
      <label>Tipo<select value={type} onChange={e=>setType(e.target.value as DamageKind)}>{DAMAGE_KINDS.map(k=><option key={k} value={k}>{DAMAGE_TYPE_NAMES[k]}</option>)}</select></label>
      <label>Salvaguarda<select value={save} onChange={e=>setSave(e.target.value as AbilityId|"")}><option value="">Nenhuma</option>{ABILITY_IDS.map(a=><option key={a} value={a}>{ABILITY_NAMES[a]}</option>)}</select></label>
      {save&&<><label>CD<input value={dc} inputMode="numeric" onChange={e=>setDc(e.target.value)}/></label>
        <label><input type="checkbox" checked={half} onChange={e=>setHalf(e.target.checked)}/> Quem passa leva metade</label></>}
      <button className="primary" disabled={!session.online||!valid} onClick={apply}>Aplicar dano</button>
    </>}
    <button className="subtle" onClick={onDone}>Dispensar</button>
  </div>;
}
