import {useEffect,useMemo,useRef,useState} from "react";
import {ABILITY_IDS,ABILITY_NAMES,SHEET_CREATE,SKILLS,SKILL_IDS,abilityMod,attackMod,initiativeMod,signed,skillMod,type ClassId,type Creation,type Sheet} from "@gnobos/protocol";
import {buildSupplementalCatalog,type SupplementalCatalog} from "../../../../../packages/rules/src/progression/supplemental.ts";
import {STEPS,SUGGESTED,planCreation,type StepId} from "../../../../../packages/rules/src/progression/create.ts";
import {armorClass,compare,maxHp,speedFeet} from "../../../../../packages/rules/src/progression/derive.ts";
import {heroLines,listChanges,originLine,speciesTraits} from "../../../../../packages/rules/src/progression/display.ts";
import {SRD_52_ATTRIBUTION} from "../../../../../packages/rules/src/spells.ts";
import type {TableSession} from "../../core/session.ts";
import {ChoicePanel,choiceHasSpells} from "./ChoicePanel.tsx";
import {ScoreEditor} from "./ScoreEditor.tsx";
import {useSpellTexts} from "./use-spell-texts.ts";
import "./guided.css";

const START:Creation={method:"array",scores:SUGGESTED.fighter,picks:{}};
const HELP:Record<StepId,string>={
  species:"Comece por quem você é. Dá para voltar e trocar qualquer coisa depois.",class:"A classe define como você luta, conjura e ajuda o grupo.",
  background:"Seu passado dá atributos, perícias, um talento e equipamento.",abilities:"Seis números que dizem no que você é bom. O principal da sua classe deve ser o maior.",
  skills:"Coisas em que você tem prática: some a proficiência ao testar.",feat:"Um dom especial que vem do seu passado.",
  spells:"Escolha com o que você começa. A maioria pode mudar com o tempo.",gear:"Um conjunto pronto ou dinheiro para comprar na mesa.",
};
/** Survives leaving the screen, so a look at the map does not cost the work done. */
let kept:Creation|undefined;

export default function CharacterWizard({session,replacing,onClose}:{session:TableSession;replacing:boolean;onClose:()=>void}){
  const [draft,setDraft]=useState<Creation>(kept??START),[before,setBefore]=useState<Sheet>();
  const [touched,setTouched]=useState(!!kept),[at,setAt]=useState(0),[sending,setSending]=useState(false);
  const top=useRef<HTMLElement>(null);
  const supplemental=useMemo(()=>buildSupplementalCatalog(session.features.custom),[session.features.custom]);
  const plan=useMemo(()=>planCreation(draft,supplemental),[draft,supplemental]),{sheet}=plan,classId=sheet.classId as ClassId|"";
  const [step,title]=STEPS[at]!;
  const texts=useSpellTexts(plan.choices.some(c=>c.step===step&&choiceHasSpells(c)));
  const {notice}=session.features;
  useEffect(()=>{
    if(!sending||!notice)return;
    setSending(false);
    if(notice.ok){kept=undefined;onClose();}
  },[notice]);
  useEffect(()=>{if(!sending)return;const timer=setTimeout(()=>setSending(false),8000);return ()=>clearTimeout(timer);},[sending]);
  useEffect(()=>{top.current?.focus();top.current?.scrollTo(0,0);},[at]);

  function update(next:Creation){setBefore(sheet);setDraft(next);kept=next;}
  function pick(id:string,picked:string[]){
    // Until the player touches the scores, they follow the suggestion for the class.
    const scores=id==="class"&&picked[0]&&!touched&&draft.method==="array"?SUGGESTED[picked[0] as ClassId]:draft.scores;
    update({...draft,scores,picks:{...draft.picks,[id]:picked}});
  }
  const waiting=(id:StepId)=>plan.choices.some(c=>c.step===id&&c.picked.length<c.min)||(id==="abilities"&&!!plan.scoreError);
  /** Steps that only open once the class or the background is known. */
  const needs=(id:StepId)=>!classId&&!["species","class","background","abilities"].includes(id)?"class":id==="feat"&&!sheet.hero?.background||id==="abilities"&&!sheet.hero?.background?"background":"";
  const pending=STEPS.filter(([id])=>waiting(id)||needs(id));
  const choices=plan.choices.filter(c=>c.step===step),last=at===STEPS.length-1;
  function create(){
    setSending(true);
    session.features.send(SHEET_CREATE,{...draft,picks:Object.fromEntries(plan.choices.filter(c=>c.picked.length).map(c=>[c.id,c.picked]))});
  }
  const go=(id:StepId)=>setAt(STEPS.findIndex(([s])=>s===id));
  const open=needs(step);
  return <main className="customization guided" ref={top} tabIndex={-1}>
    <div className="publication-bar"><button className="subtle" onClick={onClose}>Voltar à ficha</button><span>Nada é salvo na mesa até você criar o personagem.</span></div>
    <nav className="steps" aria-label="Etapas"><ol>{STEPS.map(([id,name],i)=><li key={id}><button type="button" aria-current={i===at?"step":undefined} onClick={()=>setAt(i)}>
      <span aria-hidden="true">{waiting(id)||needs(id)?i+1:"✓"}</span>{name}<span className="sr">{waiting(id)||needs(id)?" (falta escolher)":" (pronta)"}</span></button></li>)}</ol></nav>
    <div className="guided-body">
      <header className="guided-title"><p className="kicker">ETAPA {at+1} DE {STEPS.length}</p><h1>{title}</h1><p className="muted">{HELP[step]}</p></header>
      <div className="guided-columns"><div>
        {step==="abilities"&&<ScoreEditor method={draft.method} scores={draft.scores} classId={classId} onChange={(method,scores)=>{setTouched(true);update({...draft,method,scores});}}/>}
        {choices.map(c=><ChoicePanel key={c.id} choice={c} spells={texts} onPick={picked=>pick(c.id,picked)}/>)}
        {open?<p className="muted">Escolha {open==="class"?"uma classe":"um antecedente"} para ver {step==="abilities"?"o bônus":"esta etapa"}. <button type="button" className="subtle" onClick={()=>go(open)}>Ir para {open==="class"?"Classe":"Antecedente"}</button></p>
          :!choices.length&&<p className="muted">Nada para escolher aqui com esta classe. Pode seguir.</p>}
      </div>
      <aside><details open className="summary-panel"><summary><h2>Resumo da ficha</h2></summary><Summary sheet={sheet} before={before} supplemental={supplemental}/></details></aside></div>
      <small className="muted">{SRD_52_ATTRIBUTION}</small>
    </div>
    <footer className="guided-confirm wizard-foot">
      <p className="quick" aria-live="polite"><Quick sheet={sheet} before={before} supplemental={supplemental}/></p>
      <span role="status">{notice&&!notice.ok?notice.text:plan.scoreError&&step==="abilities"?plan.scoreError:last&&pending.length?<>Falta: {pending.map(([id,name])=><button type="button" className="subtle" key={id} onClick={()=>go(id)}>{name}</button>)}</>
        :last&&replacing?"A ficha atual será substituída.":""}</span>
      <div><button className="subtle" disabled={at===0} onClick={()=>setAt(at-1)}>Voltar</button>
        {last?<button className="primary" disabled={!session.online||sending||pending.length>0} onClick={create}>{sending?"Criando…":"Criar personagem"}</button>
          :<button className="primary" onClick={()=>setAt(at+1)}>Próxima: {STEPS[at+1]![1]}</button>}</div>
    </footer>
  </main>;
}

/** Without a class on both sides there are no numbers to compare yet. */
const changes=(sheet:Sheet,before:Sheet|undefined,supplemental:SupplementalCatalog)=>({numbers:before?.classId&&sheet.classId?compare(before,sheet):[],lists:before?listChanges(before,sheet,supplemental):[]});
/** The numbers that fit in one line, always on screen. */
function Quick({sheet,before,supplemental}:{sheet:Sheet;before?:Sheet;supplemental:SupplementalCatalog}){
  const {numbers,lists}=changes(sheet,before,supplemental);
  const news=[...numbers.map(c=>`${c.label} ${c.from} → ${c.to}`),...lists.flatMap(c=>c.added.map(e=>`+ ${e}`))];
  return <>{originLine(sheet)||"Novo personagem"}{sheet.classId&&<> · PV <b>{maxHp(sheet)}</b> · CA <b>{armorClass(sheet)}</b> · Inic. <b>{signed(initiativeMod(sheet))}</b></>}
    {news.length>0&&<small className="news">Mudou: {news.slice(0,2).join(" · ")}{news.length>2?` e mais ${news.length-2}`:""}</small>}</>;
}

function Summary({sheet,before,supplemental}:{sheet:Sheet;before?:Sheet;supplemental:SupplementalCatalog}){
  const {numbers,lists}=changes(sheet,before,supplemental);
  const skills=SKILL_IDS.filter(s=>sheet.skills[s]);
  return <div className="summary"><p><strong>{originLine(sheet)||"Ainda sem escolhas"}</strong></p>
    {(numbers.length>0||lists.length>0)&&<section className="latest" aria-label="O que mudou"><h3>Mudou agora</h3><ul>
      {numbers.map(c=><li key={c.label}>{c.label}: {c.from} → <b>{c.to}</b></li>)}
      {lists.map(c=><li key={c.label}>{c.label}: {[...c.added.map(e=>`+ ${e}`),...c.removed.map(e=>`− ${e}`)].join(", ")}</li>)}</ul></section>}
    {sheet.classId&&<p className="pills"><span>PV <b>{maxHp(sheet)}</b></span><span>CA <b>{armorClass(sheet)}</b></span><span>Iniciativa <b>{signed(initiativeMod(sheet))}</b></span><span>Desloc. <b>{(speedFeet(sheet)*.3).toLocaleString("pt-BR")} m</b></span></p>}
    <p className="pills">{ABILITY_IDS.map(a=><span key={a}>{ABILITY_NAMES[a]} <b>{sheet.abilities[a]} ({signed(abilityMod(sheet.abilities[a]))})</b></span>)}</p>
    {skills.length>0&&<p><strong>Perícias:</strong> {skills.map(s=>`${SKILLS[s][0]} ${signed(skillMod(sheet,s))}`).join(", ")}</p>}
    {sheet.attacks.length>0&&<p><strong>Ataques:</strong> {sheet.attacks.map(a=>`${a.name} ${signed(attackMod(sheet,a))}`).join(", ")}</p>}
    {heroLines(sheet,supplemental).map(([label,entries])=><p key={label}><strong>{label}:</strong> {entries.join(", ")}</p>)}
    {speciesTraits(sheet).length>0&&<p><strong>Traços da espécie:</strong> {speciesTraits(sheet).map(([,name])=>name).join(", ")}</p>}
  </div>;
}
