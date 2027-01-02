import {useState} from "react";
import type {ClassResourceOp, CombatViewV1, FighterViewV1, SlotChoice} from "@gnobos/protocol";
import {sorcerySlotCost} from "../../../../packages/rules/src/progression/class-resources.ts";

type Props={combat:CombatViewV1;owner:FighterViewV1;target?:FighterViewV1;online:boolean;send:(op:ClassResourceOp)=>void};
export function ClassResourceControls({combat,owner,target,online,send}:Props){
  const [heal,setHeal]=useState("5"),[focus,setFocus]=useState("1"),[points,setPoints]=useState("1"),[circle,setCircle]=useState("1"),[slot,setSlot]=useState(""),[zealot,setZealot]=useState("1");
  const [chosenTarget,setTarget]=useState("");
  const resources=owner.classResources??[], get=(id:string)=>resources.find(r=>r.id===id),lay=get("lay-on-hands"),f=get("focus"),s=get("sorcery"),z=get("zealot-healing"),psiF=get("psi-fighter"),psiR=get("psi-rogue");
  if(!resources.length&&!owner.innateSorcery&&!owner.monkAttack)return null;
  const recipient=combat.fighters.find(person=>person.id===chosenTarget)||target||owner;
  const act=online&&(!combat.active||combat.turn===owner.id),bonus=act&&(!combat.active||!!combat.resources?.bonus);
  const inCombat=act&&combat.active,pay=(v:string,left:number)=>Number.isSafeInteger(Number(v))&&Number(v)>0&&Number(v)<=left;
  const dispatch=(cmd:Omit<ClassResourceOp,"op"|"id"> & Record<string,unknown>)=>send({op:"class-resource",id:owner.id,...cmd} as ClassResourceOp);
  const slots:SlotChoice[]=owner.slots?(["normal","pact"] as const).flatMap(pool=>owner.slots![pool].flatMap((n,i)=>n?[{pool,level:i+1}]:[])):[];
  const selected=slots.find(c=>`${c.pool}:${c.level}`===slot)??slots[0];
  const sorcerer=owner.build?.classLevels?.sorcerer??(owner.build?.classId==="sorcerer"?owner.build.level:s?.max??0);
  const cost=sorcerySlotCost(sorcerer,Number(circle));
  return <details className="poi-card" open><summary>Recursos de classe · {owner.name}</summary>
    {lay&&<fieldset><legend>Cura pelas Mãos: {lay.left}/{lay.max} PV</legend>
      <label>Alvo da cura<select value={recipient.id} onChange={e=>setTarget(e.target.value)}>{combat.fighters.map(person=><option key={person.id} value={person.id}>{person.name}</option>)}</select></label>
      <label>PV a curar<input type="number" min={1} max={lay.left} value={heal} onChange={e=>setHeal(e.target.value)}/></label>
      <button className="subtle" disabled={!bonus||!pay(heal,lay.left)} onClick={()=>dispatch({kind:"lay-heal",target:recipient.id,amount:Number(heal)})}>Curar com as mãos</button>
      <button className="subtle" disabled={!bonus||lay.left<5||!recipient.conditions.includes("poisoned")} onClick={()=>dispatch({kind:"lay-poison",target:recipient.id})}>Remover Envenenado (5 PV da reserva)</button>
    </fieldset>}
    {owner.monkAttack&&<button className="subtle" disabled={!inCombat||!bonus||!target||target.id===owner.id} onClick={()=>dispatch({kind:"monk-bonus",target:target!.id})}>Artes Marciais · golpe de ação bônus</button>}
    {owner.monkAttack&&<button className="subtle" disabled={!inCombat||!target||target.id===owner.id||!combat.resources?.action&&!combat.resources?.attacks} onClick={()=>dispatch({kind:"monk-attack",target:target!.id})}>Ataque desarmado · Artes Marciais</button>}
    {f&&<fieldset><legend>Foco: {f.left}/{f.max}</legend>
      <button className="subtle" disabled={!inCombat||!bonus} onClick={()=>dispatch({kind:"monk-dash"})}>Passo do Vento · Disparada grátis</button>
      <button className="subtle" disabled={!inCombat||!bonus||!f.left} onClick={()=>dispatch({kind:"monk-wind"})}>Passo do Vento (1 Foco)</button>
      <button className="subtle" disabled={!inCombat||!bonus||!f.left} onClick={()=>dispatch({kind:"monk-patient"})}>Defesa Paciente (1 Foco)</button>
      <button className="subtle" disabled={!inCombat||!bonus||!f.left} onClick={()=>dispatch({kind:"monk-flurry"})}>Rajada de Golpes (1 Foco)</button>
      {!!owner.monkStrikes&&<button className="primary" disabled={!inCombat||!target||target.id===owner.id} onClick={()=>dispatch({kind:"monk-strike",target:target!.id})}>Golpear {target?.name??"alvo"} ({owner.monkStrikes} restantes)</button>}
      <button className="subtle" disabled={!inCombat||!owner.monkMetabolism} onClick={()=>dispatch({kind:"monk-metabolism"})}>Metabolismo Incomum</button>
      {owner.monkStunTarget&&<button className="primary" disabled={!inCombat||!f.left} onClick={()=>dispatch({kind:"monk-stun",target:owner.monkStunTarget!})}>Golpe Atordoante em {combat.fighters.find(t=>t.id===owner.monkStunTarget)?.name??"alvo"} (1 Foco)</button>}
      <label>Gasto manual de Foco<input type="number" min={1} max={f.left} value={focus} onChange={e=>setFocus(e.target.value)}/></label>
      <button className="subtle" disabled={!online||!pay(focus,f.left)} onClick={()=>dispatch({kind:"focus-spend",amount:Number(focus)})}>Registrar gasto de Foco</button>
    </fieldset>}
    {owner.innateSorcery&&<fieldset><legend>Feitiçaria Inata · {owner.innateSorcery.left}/2 usos</legend>
      <button className="subtle" disabled={!inCombat||!bonus||!owner.innateSorcery.canActivate} onClick={()=>dispatch({kind:"sorcery-innate"})}>{owner.innateSorcery.active?"Feitiçaria Inata ativa":owner.innateSorcery.left?"Ativar Feitiçaria Inata":"Ativar por 2 pontos"}</button>
    </fieldset>}
    {s&&<fieldset><legend>Pontos de Feitiçaria: {s.left}/{s.max}</legend>
      <label>Círculo a criar<select value={circle} onChange={e=>setCircle(e.target.value)}>{[1,2,3,4,5].filter(n=>sorcerySlotCost(sorcerer,n)!==undefined).map(n=><option key={n} value={n}>{n}º · {sorcerySlotCost(sorcerer,n)} pontos</option>)}</select></label>
      <button className="subtle" disabled={!bonus||!cost||cost>s.left||!owner.slots} onClick={()=>dispatch({kind:"sorcery-create",level:Number(circle)})}>Criar espaço de magia</button>
      <label>Espaço a converter<select value={selected?`${selected.pool}:${selected.level}`:""} onChange={e=>setSlot(e.target.value)}>{slots.length?slots.map(c=><option key={`${c.pool}:${c.level}`} value={`${c.pool}:${c.level}`}>{c.level}º · {c.pool==="normal"?"Normal":"Pacto"}</option>):<option value="">Sem espaços</option>}</select></label>
      <button className="subtle" disabled={!act||!selected||s.left===s.max} onClick={()=>dispatch({kind:"sorcery-convert",slot:selected!})}>Converter em pontos</button>
      <label>Gasto manual de pontos<input type="number" min={1} max={s.left} value={points} onChange={e=>setPoints(e.target.value)}/></label>
      <button className="subtle" disabled={!online||!pay(points,s.left)} onClick={()=>dispatch({kind:"sorcery-spend",amount:Number(points)})}>Registrar gasto de Metamagia</button>
    </fieldset>}
    {[psiF,psiR].map(r=>r&&<fieldset key={r.id}><legend>{r.id==="psi-fighter"?"Guerreiro Psiônico":"Lâmina da Alma"}: {r.left}/{r.max}d{r.die}</legend>
      <button className="subtle" disabled={!online||!r.left} onClick={()=>dispatch({kind:r.id==="psi-fighter"?"psi-fighter-die":"psi-rogue-die",roll:true})}>Rolar e gastar dado psiônico</button>
      <button className="subtle" disabled={!online||!r.left} onClick={()=>dispatch({kind:r.id==="psi-fighter"?"psi-fighter-die":"psi-rogue-die",roll:false})}>Registrar gasto confirmado (sem rolar)</button>
      {r.id==="psi-fighter"&&owner.psiStrikeTarget&&<button className="primary" disabled={!inCombat||!r.left} onClick={()=>dispatch({kind:"psi-strike",target:owner.psiStrikeTarget!})}>Golpe Psiônico em {combat.fighters.find(t=>t.id===owner.psiStrikeTarget)?.name??"alvo"}</button>}
    </fieldset>)}
    {z&&<fieldset><legend>Guerreiro dos Deuses: {z.left}/{z.max}d12</legend>
      <label>Dados de cura<input type="number" min={1} max={z.left} value={zealot} onChange={e=>setZealot(e.target.value)}/></label>
      <button className="subtle" disabled={!bonus||!pay(zealot,z.left)||owner.hp===owner.stats?.hpMax} onClick={()=>dispatch({kind:"zealot-heal",amount:Number(zealot)})}>Guerreiro dos Deuses · autocura</button>
    </fieldset>}
  </details>;
}
