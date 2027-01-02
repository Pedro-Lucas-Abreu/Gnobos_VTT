import {useEffect,useState} from "react";
import {COMBAT_CONDITIONS,CONDITION_INFO,DAMAGE_KINDS,DAMAGE_TYPE_NAMES,type DamageKind,MAX_EXHAUSTION,exhaustionText,parseStats,spellDice,spellsFor,type FighterViewV1,type Build,type StatBlock} from "@gnobos/protocol";
import type {TableSession} from "./session.ts";
import {BlastPanel} from "./blast-panel.tsx";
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
  const [extra,setExtra]=useState(()=>({saves:initial.saves,size:initial.size,damageType:initial.damageType,attacks:initial.attacks,legendary:initial.legendary,resist:initial.resist??[],immune:initial.immune??[],vulnerable:initial.vulnerable??[]}));
  const defence=(kind:DamageKind)=>DEFENCES.find(([k])=>extra[k].includes(kind))?.[0]??"";
  const defend=(kind:DamageKind,as:string)=>setExtra({...extra,...Object.fromEntries(DEFENCES.map(([k])=>[k,[...extra[k].filter(t=>t!==kind),...(k===as?[kind]:[])]]))});
  const parsed=parseStats({...Object.fromEntries(FIELDS.map(([k])=>[k,k==="damage"?value(k).replace(/\s/g,""):value(k).trim()===""?NaN:Number(value(k))])),
    ...Object.fromEntries(Object.entries(extra).filter(([,v])=>v!==undefined&&!(Array.isArray(v)&&!v.length)))});
  return <form className="stat-form" onSubmit={e=>{e.preventDefault();if(parsed){onSave(parsed);setDraft({});}}}>
    {FIELDS.map(([k,text])=><label key={k}>{text}<input value={value(k)} inputMode={k==="damage"?"text":"numeric"} onChange={e=>setDraft({...draft,[k]:e.target.value})}/></label>)}
    <label>Tamanho<select value={extra.size??1} onChange={e=>setExtra({...extra,size:Number(e.target.value)===1?undefined:Number(e.target.value)})}><option value={1}>Até Médio (1 casa)</option><option value={2}>Grande</option><option value={3}>Enorme</option><option value={4}>Imenso</option></select></label>
    <details><summary>Tipos de dano e resistências</summary>
      <label>Tipo do ataque<select value={extra.damageType??""} onChange={e=>setExtra({...extra,damageType:(e.target.value||undefined) as DamageKind|undefined})}><option value="">Da arma</option>{DAMAGE_KINDS.map(k=><option key={k} value={k}>{DAMAGE_TYPE_NAMES[k]}</option>)}</select></label>
      <label>Ataques por ação<input value={extra.attacks??""} inputMode="numeric" placeholder="da classe" onChange={e=>setExtra({...extra,attacks:e.target.value?Number(e.target.value):undefined})}/></label>
      <label>Resistências Lendárias<input value={extra.legendary??""} inputMode="numeric" placeholder="0" onChange={e=>setExtra({...extra,legendary:e.target.value?Number(e.target.value):undefined})}/></label>
      {DAMAGE_KINDS.map(kind=><label key={kind}>{DAMAGE_TYPE_NAMES[kind]}<select value={defence(kind)} onChange={e=>defend(kind,e.target.value)}><option value="">Normal</option>{DEFENCES.map(([k,text])=><option key={k} value={k}>{text}</option>)}</select></label>)}
    </details>
    {!parsed&&<p className="feature-error">Confira os valores.</p>}
    <button className="subtle" disabled={disabled||!parsed}>{label}</button>
  </form>;
}

export type FoeTool={kind:"add";name:string;stats:StatBlock;art?:string}|{kind:"move";id:string;name:string};

/** Turn order, attacks and, for the master, foes. The server decides every outcome. */
export function CombatPanel({session,onPlace}:{session:TableSession;onPlace:(tool:FoeTool)=>void}){
  const {combat,gm,online,features}=session;
  const [selected,setSelected]=useState(""),[adding,setAdding]=useState(false),[name,setName]=useState("Goblin");
  const [foe,setFoe]=useState(DEFAULTS),[amount,setAmount]=useState("5"),[damageType,setDamageType]=useState(""),[reacting,setReacting]=useState(""),[reactionSlot,setReactionSlot]=useState(false),[sheet,setSheet]=useState(false);
  useEffect(()=>{if(selected&&!combat?.fighters.some(f=>f.id===selected))setSelected("");},[combat,selected]);
  const [chosen,setChosen]=useState<Monster|null>(null);
  const monsters=useMonsters(gm&&(adding||Boolean(selected)));
  const [suggested,setSuggested]=useState<StatBlock|null>(null),[chosenBuild,setBuild]=useState<Build|null|undefined>(undefined);
  // The latest area spell waits here until the master settles or dismisses it.
  const [focusing,setFocusing]=useState("");
  const blast=gm?[...features.effects].reverse().find(e=>e.area):undefined,[settled,setSettled]=useState(0);
  if(!combat)return null;
  const byId=new Map(combat.fighters.map(f=>[f.id,f])),me=byId.get(combat.you);
  const turn=combat.turn?byId.get(combat.turn):undefined,mine=combat.active&&(gm||combat.turn===combat.you);
  const listed:FighterViewV1[]=combat.active?combat.order.flatMap(id=>byId.get(id)??[]):[...combat.fighters];
  const actor=combat.turn?byId.get(combat.turn):undefined;
  const target=byId.get(selected),delta=Math.abs(Math.trunc(Number(amount)))||0;
  // Whoever is selected reacts for the master; a player always reacts with their own character.
  const reactor=gm?target:me,off=!!reactor&&reactor.id!==combat.turn,ready=reactor?.reaction;
  return <section className="combat-panel" aria-label="Combate">
    <div className="rule"/><h3>{combat.active?`Combate · rodada ${combat.round}`:"Combate"}</h3>
    {blast&&blast.key>settled&&<BlastPanel key={blast.key} session={session} effect={blast} onDone={()=>setSettled(blast.key)}/>}
    {combat.active&&<p className="muted" data-testid="turn">Turno: <strong>{turn?turn.name:"mestre"}</strong>{combat.turn===combat.you?" (você)":""}</p>}
    {combat.resources&&<p className="muted">Movimento: {combat.resources.movement} · Ação: {combat.resources.action?"disponível":"usada"} · Ação bônus: {combat.resources.bonus?"disponível":"usada"} · Reação: {combat.resources.reaction?"disponível":"usada"}{combat.resources.attacks?` · Ataques restantes: ${combat.resources.attacks}`:""} · Espaços de magia: {combat.resources.slots}</p>}
    {mine&&actor?.toggles?.filter(t=>t.instant).map(t=><button className="subtle prepare-button" key={t.id} disabled={!online||!t.left} onClick={()=>session.fight({op:"effect",id:actor.id,effect:t.id,on:true})}>{t.name} ({t.left})</button>)}
    {reactor&&ready&&<details className="poi-card" open={off}><summary>Reação{gm?` de ${reactor.name}`:""}: {ready.ready?"disponível":"usada"}{ready.shielded?" · Escudo erguido (+5 CA)":""}</summary>
      {ready.shield&&<button className="primary" disabled={!online||!ready.ready||ready.shielded||!ready.slots} onClick={()=>session.fight({op:"react",id:reactor.id,kind:"shield"})}>Escudo <small>+5 CA · gasta espaço ({ready.slots})</small></button>}
      {ready.dodge&&<button className="subtle" disabled={!online||!ready.ready} onClick={()=>session.fight({op:"react",id:reactor.id,kind:"dodge"})}>Esquiva Sobrenatural <small>metade do dano</small></button>}
      <label>Outra reação<input value={reacting} maxLength={60} placeholder="ex.: Contramágica, ataque de oportunidade" onChange={e=>setReacting(e.target.value)}/></label>
      {ready.slots>0&&<label><input type="checkbox" checked={reactionSlot} onChange={e=>setReactionSlot(e.target.checked)}/> Gasta um espaço de magia</label>}
      <button className="subtle" disabled={!online||!ready.ready||!reacting.trim()} onClick={()=>{session.fight({op:"react",id:reactor.id,kind:"other",text:reacting.trim(),slot:reactionSlot&&ready.slots>0});setReacting("");setReactionSlot(false);}}>Usar reação</button>
      <p className="muted"><small>Para atacar ou conjurar como reação, toque no alvo na lista.</small></p>
    </details>}
    {me?.death&&!me.death.dead&&!me.death.stable&&<button className="primary prepare-button" disabled={!online||(combat.active&&combat.turn!==me.id)} onClick={()=>session.fight({op:"death:save",id:me.id})}>Rolar teste de morte</button>}
    {me?.focus&&<button className="subtle prepare-button" disabled={!online} onClick={()=>session.fight({op:"focus",id:me.id,name:""})}>Largar concentração ({me.focus})</button>}
    {listed.map(f=><button className="subtle poi-entry" key={f.id} aria-pressed={f.id===selected} onClick={()=>setSelected(f.id===selected?"":f.id)}>
      {f.id===combat.turn?"▶ ":""}{f.name}<small>{f.build?`${CLASS_NAMES[f.build.classId]} ${f.build.level} · `:""}{[f.hp!==undefined?`${f.hp}/${f.stats!.hpMax} PV`:HEALTH[f.health],...f.conditions.map(c=>CONDITION_INFO[c][0]),f.focus?`Concentrando: ${f.focus}`:"",f.death?f.death.dead?"Morto":f.death.stable?"Estável":`Morte: ${f.death.ok} sucesso(s), ${f.death.fail} falha(s)`:"",...(f.marks??[]),f.exhaustion?`Exaustão ${f.exhaustion}`:"",f.hides?.length?"oculto dos jogadores":""].filter(Boolean).join(" · ")}</small></button>)}
    {target&&<div className="poi-card">
      <TokenPicker key={target.id} session={session} fighter={target.id} name={target.name} editable={gm||target.id===combat.you}/>
      {target.conditions.map(c=><p className="muted" key={c}><strong>{CONDITION_INFO[c][0]}:</strong> {CONDITION_INFO[c][1]}</p>)}
      {target.exhaustion>0&&<p className="muted"><strong>Exaustão {target.exhaustion}:</strong> {exhaustionText(target.exhaustion)}</p>}
      {!gm&&combat.active&&ready?.ready&&off&&target.id!==me!.id&&<>
        <button className="subtle" disabled={!online} onClick={()=>session.fight({op:"react",id:me!.id,kind:"attack",target:target.id})}>Atacar como reação</button>
        <details><summary>Magia como reação</summary>{spellsFor(me!.build).map(s=><button className="subtle" key={s.id} disabled={!online||(s.slot&&!ready.slots)} onClick={()=>session.fight({op:"react",id:me!.id,kind:"cast",spell:s.id,target:target.id})}>{s.name}</button>)}</details></>}
      {target.toggles?.filter(t=>!t.instant).map(t=><button className="subtle" key={t.id} aria-pressed={t.on} disabled={!online||(!t.on&&!t.left)} onClick={()=>session.fight({op:"effect",id:target.id,effect:t.id,on:!t.on})}>{t.on?`Encerrar ${t.name}`:`Ativar ${t.name} (${t.left})`}</button>)}
      {mine&&target.id!==combat.turn&&<button className="primary" disabled={!online} onClick={()=>session.fight({op:"attack",target:target.id})}>Atacar {target.name}</button>}
      {mine&&combat.resources&&<details><summary>Magias</summary>{spellsFor(actor?.build).length===0&&<p className="muted">Essa classe não tem magias de combate.</p>}{spellsFor(actor?.build).filter(s=>s.kind==="heal"||target.id!==combat.turn).map(s=>
        <button className="subtle" key={s.id} disabled={!online||(s.slot&&!combat.resources!.slots)||!(s.bonus?combat.resources!.bonus:combat.resources!.action)}
          onClick={()=>session.fight({op:"cast",spell:s.id,target:target.id})}>{s.name} <small>{spellDice(s,actor?.build)}{s.slot?" · gasta espaço":""}{s.bonus?" · ação bônus":""}</small></button>)}</details>}
      {gm&&<>
        {target.kind==="npc"&&monsters.filter(m=>monsterName(m)===target.name.replace(/\s*\d+$/,"")).slice(0,1).map(m=><MonsterSheet key={m.id} monster={m}/>)}
        <label>Pontos de vida<input value={amount} inputMode="numeric" onChange={e=>setAmount(e.target.value)}/></label>
        <label>Tipo do dano<select value={damageType} onChange={e=>setDamageType(e.target.value)}><option value="">Sem tipo (ignora resistências)</option>{DAMAGE_KINDS.map(k=><option key={k} value={k}>{DAMAGE_TYPE_NAMES[k]}</option>)}</select></label>
        <button className="subtle" onClick={()=>session.fight({op:"hp",id:target.id,delta:-delta,...(damageType?{type:damageType as DamageKind}:{})})}>Causar dano</button>
        <button className="subtle" onClick={()=>session.fight({op:"hp",id:target.id,delta})}>Curar</button>
        {target.death&&!target.death.dead&&!target.death.stable&&<>
          <button className="subtle" disabled={!online} onClick={()=>session.fight({op:"death:save",id:target.id})}>Rolar teste de morte</button>
          <button className="subtle" disabled={!online} onClick={()=>session.fight({op:"death:stabilize",id:target.id})}>Estabilizar</button></>}
        <label>Concentração<input key={target.id} value={focusing} maxLength={60} placeholder={target.focus??"nome da magia"} onChange={e=>setFocusing(e.target.value)}/></label>
        <button className="subtle" disabled={!online||!focusing.trim()} onClick={()=>{session.fight({op:"focus",id:target.id,name:focusing.trim()});setFocusing("");}}>Marcar concentração</button>
        {target.focus&&<button className="subtle" disabled={!online} onClick={()=>session.fight({op:"focus",id:target.id,name:""})}>Encerrar {target.focus}</button>}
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
      {!combat.active&&<button className="subtle prepare-button" disabled={!online} onClick={()=>session.fight({op:"rest"})}>Descansar o grupo</button>}
      <button className="subtle prepare-button" aria-expanded={adding} onClick={()=>setAdding(!adding)}>Novo inimigo</button></>}
    {gm&&adding&&<div className="poi-card"><Bestiary monsters={monsters} onChoose={m=>{setChosen(m);setName(monsterName(m));setFoe(m.stats);}}/>{chosen&&<><img className="monster-art" key={chosen.id} src={`/monsters/${chosen.id}.png`} alt="" onError={e=>{e.currentTarget.hidden=true;}}/><MonsterSheet monster={chosen}/></>}<label>Nome<input value={name} maxLength={24} onChange={e=>setName(e.target.value)}/></label>
      <StatForm key={JSON.stringify(foe)} initial={foe} label="Escolher casa no mapa" disabled={!name.trim()} onSave={stats=>{setFoe(stats);setAdding(false);onPlace({kind:"add",name:name.trim(),stats,...(chosen?{art:chosen.id}:{})});}}/><p className="muted"><small>{SRD_52_ATTRIBUTION}</small></p></div>}
    {!gm&&me?.stats&&<><button className="subtle prepare-button" aria-expanded={sheet} onClick={()=>setSheet(!sheet)}>Minha ficha de combate</button>
      {sheet&&<><ClassPicker saved={me.build} sheet={features.sheet} disabled={!online||combat.active} onSuggest={setSuggested} onBuild={setBuild}/>
        <StatForm key={JSON.stringify(suggested)} initial={suggested??me.stats} label="Salvar ficha" disabled={!online||combat.active} onSave={stats=>{session.fight({op:"stats",stats,...(chosenBuild!==undefined?{build:chosenBuild}:{})});setSuggested(null);setBuild(undefined);}}/></>}</>}
    {features.notice&&!features.notice.ok&&<p role="status" className="feature-error">{features.notice.text}</p>}
    {combat.log.slice(0,5).map((line,i)=><p className="muted" key={`${combat.log.length-i}-${line}`}>{line}</p>)}
  </section>;
}
