import {useEffect,useMemo,useRef,useState} from "react";
import {SHEET_LEVELUP,type ClassId,type Picks,type Sheet} from "@gnobos/protocol";
import type {Change} from "../../../../../packages/rules/src/progression/derive.ts";
import {availableLevelUpClasses,gainsAt,levelUpBlock,planLevelUp} from "../../../../../packages/rules/src/progression/level-up.ts";
import {buildSupplementalCatalog,EMPTY_SUPPLEMENTAL,type SupplementalCatalog} from "../../../../../packages/rules/src/progression/supplemental.ts";
import {classLevelOf,subclassOf} from "../../../../../packages/rules/src/progression/class-levels.ts";
import {SRD_52_ATTRIBUTION} from "../../../../../packages/rules/src/spells.ts";
import {CLASS_NAMES} from "../../core/character-sheet.tsx";
import type {TableSession} from "../../core/session.ts";
import {ChoicePanel} from "./ChoicePanel.tsx";
import {useSpellTexts} from "./use-spell-texts.ts";
import "./guided.css";

export function Changes({changes}:{changes:readonly Change[]}){
  return changes.length?<table className="changes"><thead><tr><th scope="col">Ficha</th><th scope="col">Antes</th><th scope="col">Depois</th></tr></thead>
    <tbody>{changes.map(c=><tr key={c.label}><th scope="row">{c.label}</th><td>{c.from}</td><td><b>{c.to}</b></td></tr>)}</tbody></table>
    :<p className="muted">Nada mudou ainda.</p>;
}

export function LevelTrack({classId,subclass,level,supplemental=EMPTY_SUPPLEMENTAL}:{classId:ClassId;subclass:string;level:number;supplemental?:SupplementalCatalog}){
  return <section className="track"><h2>Trilha de {CLASS_NAMES[classId]}</h2><ol>{Array.from({length:20},(_,i)=>i+1).map(n=>{
    const gains=gainsAt(classId,n,subclass,supplemental);
    return <li key={n} className={n<level?"past":n===level?"now":""} aria-current={n===level?"step":undefined}><details open={n===level}>
      <summary><b>{n}</b><span>{gains.map(g=>g.name).join(", ")||"Mais PV e poder"}</span></summary>
      {gains.map(g=><p key={g.id}><strong>{g.name}.</strong> {g.summary}{g.choice?" (escolha)":""}</p>)}</details></li>;
  })}</ol></section>;
}

const NO_PICKS:Picks={};
export default function LevelUp({session,sheet,onClose}:{session:TableSession;sheet:Sheet;onClose:()=>void}){
  const [classPicks,setClassPicks]=useState<Partial<Record<ClassId,Picks>>>({}),[sending,setSending]=useState(false),[timedOut,setTimedOut]=useState(false);
  const top=useRef<HTMLElement>(null);
  const [classId,setClassId]=useState<ClassId>(sheet.classId as ClassId);
  const picks=classPicks[classId]??NO_PICKS;
  const classes=availableLevelUpClasses(sheet);
  const blocked=levelUpBlock(sheet,classId);
  const supplemental=useMemo(()=>buildSupplementalCatalog(session.features.custom),[session.features.custom]);
  const plan=useMemo(()=>blocked?undefined:planLevelUp(sheet,picks,classId,supplemental),[blocked,sheet,picks,classId,supplemental]);
  const selector=<section className="level-class-picker"><h2>Em qual classe você quer evoluir?</h2>
    <p className="muted">Escolha uma classe. Cada nível do personagem aumenta apenas o nível da classe selecionada.</p>
    <div className="level-class-grid">{classes.map(c=><button key={c.id} className={`level-class${c.id===classId?" selected":""}${c.blocked?" blocked":""}`} aria-pressed={c.id===classId} disabled={!!c.blocked||sending} title={c.blocked||undefined} onClick={()=>{if(!sending&&!c.blocked)setClassId(c.id);}}>
      <strong>{CLASS_NAMES[c.id]}</strong><small>{c.currentLevel? `Nível ${c.currentLevel} → ${c.nextLevel}`:"Nova classe · nível 1"}</small>{c.blocked&&<small className="level-requirement">{c.blocked}</small>}</button>)}</div></section>;
  const texts=useSpellTexts(!!plan?.choices.some(c=>/cantrip|spell|book|arcanum|signature|mastered/.test(c.id)));
  const {notice}=session.features;
  // Ignore messages already present when the screen opened. A reply finishes the wait;
  // a successful new level unmounts this screen when the saved sheet is received.
  const openingNotice=useRef(notice),reply=notice&&notice!==openingNotice.current?notice:null;
  useEffect(()=>{if(reply){setSending(false);setTimedOut(false);}},[reply]);
  useEffect(()=>{if(!sending)return;const timer=setTimeout(()=>{setSending(false);setTimedOut(true);},8000);return ()=>clearTimeout(timer);},[sending]);
  useEffect(()=>top.current?.focus(),[]);
  if(!plan)return <main className="customization guided" ref={top} tabIndex={-1}><div className="publication-bar"><button className="subtle" disabled={sending} onClick={onClose}>Voltar à ficha</button></div>
    <div className="guided-body"><header className="guided-title"><h1>Subir de nível</h1></header><div className="level-status" role="alert">{blocked}</div>{!session.online&&<p className="level-status" role="status">Sem conexão com a mesa. Reconecte para confirmar o próximo nível.</p>}{selector}{classId&&<LevelTrack classId={classId} subclass={subclassOf(sheet,classId)} level={classLevelOf(sheet,classId)} supplemental={supplemental}/>}</div></main>;
  function confirm(){
    if(!plan||plan.missing.length>0||sending||!session.online)return;
    setTimedOut(false);setSending(true);
    // Only what is still on screen goes out: picks left behind by a changed mind are dropped.
    session.features.send(SHEET_LEVELUP,{from:sheet.level,classId,picks:Object.fromEntries(plan.choices.filter(c=>c.picked.length).map(c=>[c.id,c.picked]))});
  }
  const waiting=plan.missing.length,refused=[...new Set(plan.refused)];
  const status=sending?(session.online?"Aguardando resposta da mesa…":"Conexão perdida. Aguardando resposta da mesa…"):
    !session.online?"Sem conexão com a mesa. Reconecte para confirmar o próximo nível.":reply&&!reply.ok?reply.text:timedOut?"A mesa não respondeu. Confira sua conexão antes de confirmar novamente.":waiting?`Falta escolher: ${plan.missing.join(", ")}`:"Tudo pronto.";
  return <main className="customization guided" ref={top} tabIndex={-1}>
    <div className="publication-bar"><button className="subtle" disabled={sending} onClick={onClose}>Voltar à ficha</button>
      <span>Nada muda na sua ficha até você confirmar.</span></div>
    <div className="guided-body">
      <header className="guided-title"><p className="kicker">SUBIR DE NÍVEL</p><h1>Nível {sheet.level} <span aria-label="para">→</span> {plan.level}</h1><p><span>{CLASS_NAMES[classId]} · nível {plan.classLevel}</span> <small>(nível da classe)</small></p></header>
      {selector}
      {refused.length>0&&<section className="level-status" aria-label="Escolhas descartadas"><p>Algumas escolhas anteriores não estão mais disponíveis e não serão incluídas na confirmação.</p><ul>{refused.map(text=><li key={text}>{text}</li>)}</ul></section>}
      <div className="guided-columns"><div>
        <section><h2>O que você ganha</h2><ul className="gains">
          {plan.gains.filter(g=>!g.choice).map(g=><li key={g.id}><strong>{g.name}</strong><span>{g.summary}</span></li>)}
          <li><strong>Mais vida e poder</strong><span>{["PV máximos","Bônus de proficiência"].flatMap(label=>{const c=plan.changes.find(x=>x.label===label);return c?[`${label}: ${c.from} → ${c.to}`]:[];}).join(" · ")}</span></li>
        </ul></section>
        {plan.choices.length>0&&<><h2>Suas escolhas</h2>{plan.choices.map(c=><ChoicePanel key={`${classId}:${c.id}`} choice={c} spells={texts} disabled={sending} onPick={picked=>{if(!sending)setClassPicks(all=>({...all,[classId]:{...(all[classId]??NO_PICKS),[c.id]:picked}}));}}/>)}</>}
      </div>
      <aside><h2>Antes e depois</h2><Changes changes={plan.changes}/></aside></div>
      <LevelTrack classId={classId} subclass={subclassOf(plan.sheet,classId)} level={plan.classLevel} supplemental={supplemental}/>
      <small className="muted">{SRD_52_ATTRIBUTION}</small>
    </div>
    <footer className="guided-confirm level-confirm">
      <span className="level-status-text" role="status">{status}</span>
      <button className="primary" disabled={!session.online||sending||waiting>0} onClick={confirm}>{sending?"Aplicando…":`Confirmar nível ${plan.level}`}</button>
    </footer>
  </main>;
}
