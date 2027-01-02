import {useEffect,useState} from "react";
import {COMBAT_CONDITIONS,CONDITION_INFO,DAMAGE_KINDS,DAMAGE_TYPE_NAMES,type DamageKind,MAX_EXHAUSTION,exhaustionText,parseStats,spellDice,spellsFor,type FighterViewV1,type Build,type StatBlock,type CombatSpell,type SpellCastChoice,type SlotChoice,type CombatMetamagic} from "@gnobos/protocol";
import type {TableSession} from "./session.ts";
import {METAMAGIC_COST,metamagicApplies} from "../../../../packages/rules/src/progression/class-resources.ts";
import {METAMAGIC} from "../../../../packages/rules/src/progression/options-pt.ts";
import {ClassResourceControls} from "./class-resource-controls.tsx";
import {TokenPicker} from "./token-picker.tsx";
import {Bestiary,MonsterSheet,monsterName,useMonsters} from "./bestiary.tsx";
import type {Monster} from "../../../../packages/rules/src/monsters2024.ts";
import {CLASS_NAMES,ClassPicker} from "./character-sheet.tsx";
import {SRD_52_ATTRIBUTION} from "../../../../packages/rules/src/spells.ts";

const DEFAULTS:StatBlock={hpMax:10,ac:12,attack:3,damage:"1d6+1",initiative:1,speed:6,range:1};
const HEALTH={ok:"bem",hurt:"ferido",bloodied:"ensanguentado",down:"derrubado",unknown:""};
type Field="hpMax"|"ac"|"attack"|"damage"|"initiative"|"speed"|"range";
const FIELDS:[Field,string][]=[["hpMax","PV máximos"],["ac","Defesa (CA)"],["attack","Bônus de ataque"],["damage","Dano (ex.: 1d8+3)"],["initiative","Iniciativa"],["speed","Casas por turno"],["range","Alcance (casas)"]];

const DEFENCES=[["resist","Resistente"],["immune","Imune"],["vulnerable","Vulnerável"]] as const;

function StatForm({initial,label,disabled,onSave}:{initial:StatBlock;label:string;disabled?:boolean;onSave:(stats:StatBlock)=>void}){
  const [draft,setDraft]=useState<Record<string,string>>({});
  const value=(k:Field)=>draft[k]??String(initial[k]);
  const [extra,setExtra]=useState(()=>({damageType:initial.damageType,attacks:initial.attacks,legendary:initial.legendary,conSave:initial.conSave,resist:initial.resist??[],immune:initial.immune??[],vulnerable:initial.vulnerable??[]}));
  const defence=(kind:DamageKind)=>DEFENCES.find(([k])=>extra[k].includes(kind))?.[0]??"";
  const defend=(kind:DamageKind,as:string)=>setExtra({...extra,...Object.fromEntries(DEFENCES.map(([k])=>[k,[...extra[k].filter(t=>t!==kind),...(k===as?[kind]:[])]]))});
  const parsed=parseStats({...Object.fromEntries(FIELDS.map(([k])=>[k,k==="damage"?value(k).replace(/\s/g,""):value(k).trim()===""?NaN:Number(value(k))])),
    ...Object.fromEntries(Object.entries(extra).filter(([,v])=>v!==undefined&&!(Array.isArray(v)&&!v.length)))});
  return <form className="stat-form" onSubmit={e=>{e.preventDefault();if(parsed){onSave(parsed);setDraft({});}}}>
    {FIELDS.map(([k,text])=><label key={k}>{text}<input value={value(k)} inputMode={k==="damage"?"text":"numeric"} onChange={e=>setDraft({...draft,[k]:e.target.value})}/></label>)}
    <details><summary>Tipos de dano e resistências</summary>
      <label>Tipo do ataque<select value={extra.damageType??""} onChange={e=>setExtra({...extra,damageType:(e.target.value||undefined) as DamageKind|undefined})}><option value="">Da arma</option>{DAMAGE_KINDS.map(k=><option key={k} value={k}>{DAMAGE_TYPE_NAMES[k]}</option>)}</select></label>
      <label>Ataques por ação<input value={extra.attacks??""} inputMode="numeric" placeholder="da classe" onChange={e=>setExtra({...extra,attacks:e.target.value?Number(e.target.value):undefined})}/></label>
      <label>Resistência de Constituição<input value={extra.conSave??""} inputMode="numeric" placeholder="bônus total" onChange={e=>setExtra({...extra,conSave:e.target.value?Number(e.target.value):undefined})}/></label>
      <label>Resistências Lendárias<input value={extra.legendary??""} inputMode="numeric" placeholder="0" onChange={e=>setExtra({...extra,legendary:e.target.value?Number(e.target.value):undefined})}/></label>
      {DAMAGE_KINDS.map(kind=><label key={kind}>{DAMAGE_TYPE_NAMES[kind]}<select value={defence(kind)} onChange={e=>defend(kind,e.target.value)}><option value="">Normal</option>{DEFENCES.map(([k,text])=><option key={k} value={k}>{text}</option>)}</select></label>)}
    </details>
    {!parsed&&<p className="feature-error">Confira os valores.</p>}
    <button className="subtle" disabled={disabled||!parsed}>{label}</button>
  </form>;
}

export type FoeTool={kind:"add";name:string;stats:StatBlock;art?:string}|{kind:"move";id:string;name:string};

/** Choose the exact source and resource; the server revalidates both after the click. */
function CombatSpellButton({spell,actor,disabled,legacySlots,onCast,actionReady,bonusReady,reaction=false}:{spell:CombatSpell;actor?:FighterViewV1;disabled:boolean;legacySlots:number;actionReady?:boolean;bonusReady?:boolean;reaction?:boolean;onCast:(choice:SpellCastChoice)=>void}){
  const sources=actor?.castingSources?.[spell.id]??[];
  const free=(id:string|undefined)=>actor?.freeSpells?.find(g=>g.spellId===spell.id&&g.key===id&&g.available);
  const [pickedSource,setPickedSource]=useState(""),[pickedResource,setPickedResource]=useState(""),[pickedMeta,setPickedMeta]=useState("");
  const points=actor?.classResources?.find(r=>r.id==="sorcery")?.left??0;
  const metas=actor?.metamagic?.filter(m=>METAMAGIC_COST[m]<=points&&metamagicApplies(m,spell,reaction))??[];
  const metamagic=metas.find(m=>m===pickedMeta);
  const needsBonus=spell.bonus||metamagic==="quickened-spell";
  const ready=reaction|| (needsBonus?bonusReady:actionReady)===true;
  const source=sources.find(s=>s.id===pickedSource)??sources.find(s=>free(s.freeUseKey))??sources[0];
  const grant=free(source?.freeUseKey);
  const slotOptions:SlotChoice[]=spell.slot&&actor?.slots&&!actor.slotUsedThisTurn?(["normal","pact"] as const).flatMap(pool=>
    actor.slots![pool].flatMap((n,i)=>n?[{pool,level:i+1}]:[])).sort((a,b)=>a.level-b.level):[];
  const resources=[...(grant?[`free:${grant.key}`]:[]),...slotOptions.map(s=>`${s.pool}:${s.level}`)];
  const resource=resources.includes(pickedResource)?pickedResource:resources[0];
  const slot=slotOptions.find(s=>`${s.pool}:${s.level}`===resource);
  const freeUse=grant&&resource===`free:${grant.key}`?grant.key:undefined;
  const cast:SpellCastChoice={...(metamagic?{metamagic}:{}),...(source?{sourceId:source.id}:{}),...(slot?{slot}:{}),...(freeUse?{freeUse}:{})};
  const hasResource=!spell.slot||(actor?.slots?!!resource:legacySlots>0||!!freeUse);
  const build=actor?.build&&source?{...actor.build,spellcasting:{...actor.build.spellcasting,[spell.id]:source.modifier}}:actor?.build;
  return <div className="combat-spell-choice">
    {sources.length>1&&<label>Origem de {spell.name}<select value={source?.id??""} onChange={e=>{setPickedSource(e.target.value);setPickedResource("");}}>{sources.map(s=><option key={s.id} value={s.id}>{s.label} ({s.modifier>=0?"+":""}{s.modifier})</option>)}</select></label>}
    {spell.slot&&resources.length>1&&<label>Recurso de {spell.name}<select value={resource} onChange={e=>setPickedResource(e.target.value)}>
      {grant&&<option value={`free:${grant.key}`}>Uso gratuito</option>}{slotOptions.map(s=><option key={`${s.pool}:${s.level}`} value={`${s.pool}:${s.level}`}>{s.level}º · {s.pool==="pact"?"Pacto":"Normal"}</option>)}</select></label>}
    <>{!!metas.length&&<label>Metamagia de {spell.name}<select value={metamagic??""} onChange={e=>setPickedMeta(e.target.value)}><option value="">Nenhuma</option>{metas.map(m=><option key={m} value={m}>{METAMAGIC[m]?.[0]} · {METAMAGIC_COST[m]} ponto(s)</option>)}</select></label>}</>
    <button className="subtle" disabled={disabled||!hasResource||!ready} onClick={()=>onCast(cast)}>{spell.name} <small>{spellDice(spell,build,slot?.level??1)}{spell.slot?(freeUse?" · gratuito":slot?` · ${slot.level}º (${slot.pool==="pact"?"Pacto":"normal"})`:" · gasta espaço"):""}{needsBonus?" · ação bônus":""}</small></button>
  </div>;
}

/** Turn order, attacks and, for the master, foes. The server decides every outcome. */
export function CombatPanel({session,onPlace}:{session:TableSession;onPlace:(tool:FoeTool)=>void}){
  const {combat,gm,online,features}=session;
  const [selected,setSelected]=useState(""),[adding,setAdding]=useState(false),[name,setName]=useState("Goblin");
  const [foe,setFoe]=useState(DEFAULTS),[amount,setAmount]=useState("5"),[damageType,setDamageType]=useState(""),[reacting,setReacting]=useState(""),[reactionSlot,setReactionSlot]=useState(false),[sheet,setSheet]=useState(false);
  useEffect(()=>{if(selected&&!combat?.fighters.some(f=>f.id===selected))setSelected("");},[combat,selected]);
  const [chosen,setChosen]=useState<Monster|null>(null);
  const monsters=useMonsters(gm&&(adding||Boolean(selected)));
  const [suggested,setSuggested]=useState<StatBlock|null>(null),[chosenBuild,setBuild]=useState<Build|null|undefined>(undefined);
  if(!combat)return null;
  const byId=new Map(combat.fighters.map(f=>[f.id,f])),me=byId.get(combat.you);
  const turn=combat.turn?byId.get(combat.turn):undefined,mine=combat.active&&(gm||combat.turn===combat.you);
  const listed:FighterViewV1[]=combat.active?combat.order.flatMap(id=>byId.get(id)??[]):[...combat.fighters];
  const actor=combat.turn?byId.get(combat.turn):undefined;
  const target=byId.get(selected),delta=Math.abs(Math.trunc(Number(amount)))||0;
  // Whoever is selected reacts for the master; a player always reacts with their own character.
  const resourceOwner=gm?(combat.active?actor:target):me;
  const reactor=gm?target:me,off=!!reactor&&reactor.id!==combat.turn,ready=reactor?.reaction;
  return <section className="combat-panel" aria-label="Combate">
    <div className="rule"/><h3>{combat.active?`Combate · rodada ${combat.round}`:"Combate"}</h3>
    {combat.active&&<p className="muted" data-testid="turn">Turno: <strong>{turn?turn.name:"mestre"}</strong>{combat.turn===combat.you?" (você)":""}</p>}
    {me?.slots&&<p className="muted">Espaços restantes: {(["normal","pact"] as const).map(pool=>me.slots![pool].flatMap((n,i)=>n||me.build?.slotPools?.[pool][i]?[`${pool==="pact"?"Pacto ":""}${i+1}º: ${n}/${me.build?.slotPools?.[pool][i]??n}`]:[]).join(" · ")).filter(Boolean).join(" | ")||"Nenhum"}</p>}
    {combat.resources&&<p className="muted">Movimento: {combat.resources.movement} · Ação: {combat.resources.action?"disponível":"usada"} · Ação bônus: {combat.resources.bonus?"disponível":"usada"} · Reação: {combat.resources.reaction?"disponível":"usada"}{combat.resources.attacks?` · Ataques restantes: ${combat.resources.attacks}`:""} · Espaços de magia: {combat.resources.slots}</p>}
    {mine&&actor?.toggles?.filter(t=>t.instant&&!t.mode).map(t=><button className="subtle prepare-button" key={t.id} disabled={!online||!t.left} onClick={()=>session.fight({op:"effect",id:actor.id,effect:t.id,on:true})}>{t.name} ({t.left})</button>)}
    {reactor&&ready&&<details className="poi-card" open={off}><summary>Reação{gm?` de ${reactor.name}`:""}: {ready.ready?"disponível":"usada"}{ready.shielded?" · Escudo erguido (+5 CA)":""}</summary>
      {ready.shield&&<button className="primary" disabled={!online||!ready.ready||ready.shielded||(!ready.freeShield&&(!ready.slots||reactor.slotUsedThisTurn))} onClick={()=>session.fight({op:"react",id:reactor.id,kind:"shield"})}>Escudo <small>+5 CA · {ready.freeShield?"uso gratuito":`gasta espaço (${ready.slots})`}</small></button>}
      {ready.deflect&&<button className="subtle" disabled={!online||!ready.ready} onClick={()=>session.fight({op:"react",id:reactor.id,kind:"deflect"})}>Desviar Ataques</button>}
      {ready.dodge&&<button className="subtle" disabled={!online||!ready.ready} onClick={()=>session.fight({op:"react",id:reactor.id,kind:"dodge"})}>Esquiva Sobrenatural <small>metade do dano</small></button>}
      {ready.parry&&<button className="subtle" disabled={!online||!ready.ready} onClick={()=>session.fight({op:"react",id:reactor.id,kind:"parry"})}>Aparar · dado de superioridade</button>}
      {ready.parryFree&&<button className="subtle" disabled={!online||!ready.ready} onClick={()=>session.fight({op:"react",id:reactor.id,kind:"parry",free:true})}>Aparar · d8 grátis (Implacável)</button>}
      <label>Outra reação<input value={reacting} maxLength={60} placeholder="ex.: Contramágica, ataque de oportunidade" onChange={e=>setReacting(e.target.value)}/></label>
      {ready.slots>0&&!reactor.slotUsedThisTurn&&<label><input type="checkbox" checked={reactionSlot} onChange={e=>setReactionSlot(e.target.checked)}/> Gasta um espaço de magia</label>}
      <button className="subtle" disabled={!online||!ready.ready||!reacting.trim()} onClick={()=>{session.fight({op:"react",id:reactor.id,kind:"other",text:reacting.trim(),slot:reactionSlot&&ready.slots>0&&!reactor.slotUsedThisTurn});setReacting("");setReactionSlot(false);}}>Usar reação</button>
      <p className="muted"><small>Para atacar ou conjurar como reação, toque no alvo na lista.</small></p>
    </details>}
    {listed.map(f=><button className="subtle poi-entry" key={f.id} aria-pressed={f.id===selected} onClick={()=>setSelected(f.id===selected?"":f.id)}>
      {f.id===combat.turn?"▶ ":""}{f.name}<small>{f.build?`${CLASS_NAMES[f.build.classId]} ${f.build.level} · `:""}{[f.hp!==undefined?`${f.hp}/${f.stats!.hpMax} PV`:HEALTH[f.health],...f.conditions.map(c=>CONDITION_INFO[c][0]),f.exhaustion?`Exaustão ${f.exhaustion}`:"",f.hides?.length?"oculto dos jogadores":""].filter(Boolean).join(" · ")}</small></button>)}
    {resourceOwner&&<ClassResourceControls key={resourceOwner.id} owner={resourceOwner} target={target} combat={combat} online={online} send={cmd=>session.fight(cmd)}/>}
    {target&&<div className="poi-card">
      <TokenPicker key={target.id} session={session} fighter={target.id} name={target.name} editable={gm||target.id===combat.you}/>
      {target.conditions.map(c=><p className="muted" key={c}><strong>{CONDITION_INFO[c][0]}:</strong> {CONDITION_INFO[c][1]}</p>)}
      {target.exhaustion>0&&<p className="muted"><strong>Exaustão {target.exhaustion}:</strong> {exhaustionText(target.exhaustion)}</p>}
      {!gm&&combat.active&&ready?.ready&&off&&target.id!==me!.id&&<>
        <button className="subtle" disabled={!online} onClick={()=>session.fight({op:"react",id:me!.id,kind:"attack",target:target.id})}>Atacar como reação</button>
        <details><summary>Magia como reação (exceção da mesa)</summary>{spellsFor(me!.build).map(s=><CombatSpellButton key={s.id} spell={s} actor={me} reaction disabled={!online||!ready.ready} legacySlots={ready.slots} onCast={choice=>session.fight({op:"react",id:me!.id,kind:"cast",spell:s.id,target:target.id,...choice})}/>)}</details></>}
      {target.toggles?.filter(t=>t.mode).map(t=><button className="subtle" key={t.id} disabled={!online||!t.left||(t.mode==="heal"&&(target.hp===target.stats?.hpMax||(combat.active&&(combat.turn!==target.id||!combat.resources?.bonus))))} onClick={()=>session.fight({op:"effect",id:target.id,effect:t.id,on:true})}>{t.name} ({t.left}{t.die?`d${t.die}`:""})</button>)}
      {target.toggles?.filter(t=>!t.instant).map(t=><button className="subtle" key={t.id} aria-pressed={t.on} disabled={!online||(!t.on&&!t.left)} onClick={()=>session.fight({op:"effect",id:target.id,effect:t.id,on:!t.on})}>{t.on?`Encerrar ${t.name}`:`Ativar ${t.name} (${t.left})`}</button>)}
      {mine&&target.id!==combat.turn&&<button className="primary" disabled={!online} onClick={()=>session.fight({op:"attack",target:target.id})}>Atacar {target.name}</button>}
      {mine&&combat.resources&&<details><summary>Magias</summary>{spellsFor(actor?.build).length===0&&<p className="muted">Essa classe não tem magias de combate.</p>}{spellsFor(actor?.build).filter(s=>s.kind==="heal"||target.id!==combat.turn).map(s=>
        <CombatSpellButton key={`${actor?.id}:${s.id}`} spell={s} actor={actor} disabled={!online} actionReady={!!combat.resources!.action} bonusReady={!!combat.resources!.bonus} legacySlots={combat.resources!.slots} onCast={choice=>session.fight({op:"cast",spell:s.id,target:target.id,...choice})}/>)}</details>}
      {gm&&<>
        {target.kind==="npc"&&monsters.filter(m=>monsterName(m)===target.name.replace(/\s*\d+$/,"")).slice(0,1).map(m=><MonsterSheet key={m.id} monster={m}/>)}
        <label>Pontos de vida<input value={amount} inputMode="numeric" onChange={e=>setAmount(e.target.value)}/></label>
        <label>Tipo do dano<select value={damageType} onChange={e=>setDamageType(e.target.value)}><option value="">Sem tipo (ignora resistências)</option>{DAMAGE_KINDS.map(k=><option key={k} value={k}>{DAMAGE_TYPE_NAMES[k]}</option>)}</select></label>
        <button className="subtle" onClick={()=>session.fight({op:"hp",id:target.id,delta:-delta,...(damageType?{type:damageType as DamageKind}:{})})}>Causar dano</button>
        <button className="subtle" onClick={()=>session.fight({op:"hp",id:target.id,delta})}>Curar</button>
        <label>Exaustão<select value={target.exhaustion} disabled={!online} onChange={e=>session.fight({op:"exhaustion",id:target.id,level:Number(e.target.value)})}>{Array.from({length:MAX_EXHAUSTION+1},(_,n)=><option key={n} value={n}>{n===0?"Nenhuma":n===MAX_EXHAUSTION?"6 (morte)":n}</option>)}</select></label>
        <details><summary>Condições</summary>{COMBAT_CONDITIONS.map(c=><button className="subtle" key={c} title={CONDITION_INFO[c][1]} aria-pressed={target.conditions.includes(c)} onClick={()=>session.fight({op:"condition",id:target.id,kind:c,on:!target.conditions.includes(c)})}>{CONDITION_INFO[c][0]}</button>)}</details>
        {target.kind==="npc"&&<fieldset><legend>Jogadores veem</legend>{([["health","Estado de saúde"],["conditions","Condições"]] as const).map(([what,text])=>
          <label key={what}><input type="checkbox" checked={!target.hides?.includes(what)} onChange={e=>session.fight({op:"reveal",id:target.id,what,on:e.target.checked})}/> {text}</label>)}</fieldset>}
        {target.kind==="npc"&&<><button className="subtle" onClick={()=>onPlace({kind:"move",id:target.id,name:target.name})}>Mover no mapa</button>
          <button className="subtle" onClick={()=>session.fight({op:"npc:remove",id:target.id})}>Remover</button></>}
        {target.stats&&<details><summary>Ficha</summary><StatForm key={target.id} initial={target.stats} label="Salvar ficha" onSave={stats=>session.fight({op:"stats",id:target.id,stats})}/></details>}
      </>}
    </div>}
    {mine&&<><button className="subtle prepare-button" onClick={()=>session.fight({op:"dash"})}>Disparada</button>
      <button className="primary" onClick={()=>session.fight({op:"next"})}>Encerrar turno</button></>}
    {gm&&<><button className="subtle prepare-button" disabled={!online} onClick={()=>session.fight({op:combat.active?"end":"start"})}>{combat.active?"Encerrar combate":"Iniciar combate"}</button>
      {!combat.active&&<button className="subtle prepare-button" disabled={!online} onClick={()=>session.fight({op:"rest"})}>Descanso longo</button>}
      {!combat.active&&<button className="subtle prepare-button" disabled={!online} onClick={()=>session.fight({op:"short-rest"})}>Descanso curto</button>}
      <button className="subtle prepare-button" aria-expanded={adding} onClick={()=>setAdding(!adding)}>Novo inimigo</button></>}
    {gm&&adding&&<div className="poi-card"><Bestiary monsters={monsters} onChoose={m=>{setChosen(m);setName(monsterName(m));setFoe(m.stats);}}/>{chosen&&<><img className="monster-art" key={chosen.id} src={`/monsters/${chosen.id}.png`} alt="" onError={e=>{e.currentTarget.hidden=true;}}/><MonsterSheet monster={chosen}/></>}<label>Nome<input value={name} maxLength={24} onChange={e=>setName(e.target.value)}/></label>
      <StatForm key={JSON.stringify(foe)} initial={foe} label="Escolher casa no mapa" disabled={!name.trim()} onSave={stats=>{setFoe(stats);setAdding(false);onPlace({kind:"add",name:name.trim(),stats,...(chosen?{art:chosen.id}:{})});}}/><p className="muted"><small>{SRD_52_ATTRIBUTION}</small></p></div>}
    {!gm&&me?.stats&&<><button className="subtle prepare-button" aria-expanded={sheet} onClick={()=>setSheet(!sheet)}>Minha ficha de combate</button>
      {sheet&&<>{features.sheet?.hero?<p className="muted">Classe, nível e magias são obtidos da ficha guiada.</p>:<ClassPicker saved={me.build} sheet={features.sheet} disabled={!online||combat.active} onSuggest={setSuggested} onBuild={setBuild}/>}
        <StatForm key={JSON.stringify(suggested)} initial={suggested??me.stats} label="Salvar ficha" disabled={!online||combat.active} onSave={stats=>{session.fight({op:"stats",stats,...(chosenBuild!==undefined?{build:chosenBuild}:{})});setSuggested(null);setBuild(undefined);}}/></>}</>}
    {features.notice&&!features.notice.ok&&<p role="status" className="feature-error">{features.notice.text}</p>}
    {combat.log.slice(0,5).map((line,i)=><p className="muted" key={`${combat.log.length-i}-${line}`}>{line}</p>)}
  </section>;
}
