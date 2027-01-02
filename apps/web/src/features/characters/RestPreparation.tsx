import {useEffect,useMemo,useRef,useState} from "react";
import {CLASS_NAMES,SHEET_PREPARE,type ClassId,type RestPreparationPicks,type Sheet} from "@gnobos/protocol";
import type {Choice,Option} from "../../../../../packages/rules/src/progression/choices.ts";
import {planRestPreparation,type RestPreparationClass} from "../../../../../packages/rules/src/progression/rest-preparation.ts";
import {BEASTS,spellNamePt} from "../../../../../packages/rules/src/progression/catalog.ts";
import {SRD_52_ATTRIBUTION} from "../../../../../packages/rules/src/spells.ts";
import type {TableSession} from "../../core/session.ts";
import {ChoicePanel,type SpellTexts} from "./ChoicePanel.tsx";
import {useSpellTexts} from "./use-spell-texts.ts";
import "./guided.css";

type Selection=Pick<RestPreparationClass,"current"|"options"|"limit">;
const unchanged=(a:readonly string[],b:readonly string[])=>a.length===b.length&&a.every(id=>b.includes(id));
const removed=(from:readonly string[],to:readonly string[])=>from.filter(id=>!to.includes(id));
const empty:RestPreparationPicks={};
const choiceName=(id:string)=>BEASTS.get(id)?.name??spellNamePt(id);

/** For classes limited to one exchange, allow the intermediate removal of a spell,
 * but never allow two removals or replacements at once. */
function withinExchange(current:readonly string[],next:readonly string[],mode:"one"|"all"){
  return mode==="all"||(removed(current,next).length<=1&&removed(next,current).length<=1);
}
function PreparationChoices({id,title,selection,mode,picked,onPick,texts}:{id:string;title:string;selection:Selection;mode:"one"|"all";picked:readonly string[];onPick:(next:readonly string[])=>void;texts?:SpellTexts}){
  const {current,options,limit}=selection;
  const target=mode==="one"?current.length:limit;
  // Legacy sheets may contain a choice that no longer appears in the permitted list.
  // Let the player remove it and replace it with a valid entry.
  const source:Option[]=[...options,...current.filter(id=>!options.some(o=>o.id===id)).map(id=>({
    id,name:choiceName(id),summary:"Escolha anterior fora da lista atual.",locked:picked.includes(id)?undefined:"Não está disponível nesta classe.",
  }))];
  const canRemove=(id:string)=>withinExchange(current,picked.filter(p=>p!==id),mode);
  const locked=(o:Option)=>{
    if(mode==="all")return o;
    const chosen=picked.includes(o.id),candidate=chosen?picked.filter(p=>p!==o.id):target===1?[o.id]:[...picked,o.id];
    return withinExchange(current,candidate,mode)?o:{...o,locked:"Só uma troca por descanso."};
  };
  const choice:Choice={id,title,step:"rest",hint:mode==="one"?"Se quiser trocar, retire uma escolha e selecione outra. As demais permanecem.":"Retire e acrescente magias até completar a lista da classe.",min:target,max:target,options:source.map(locked),picked};
  return <section className="rest-section">
    {target>0&&<div className="rest-picked">
      <h3>Seleção atual <small>{picked.length}/{target}</small></h3>
      <div className="rest-pills">{picked.map(id=><button className="subtle" key={id} type="button" disabled={!canRemove(id)}
        aria-label={`Retirar ${choiceName(id)} de ${title}`} title={canRemove(id)?"Retirar da seleção":"Só uma troca por descanso"}
        onClick={()=>onPick(picked.filter(p=>p!==id))}>{choiceName(id)} <span aria-hidden="true">×</span></button>)}
        {!picked.length&&<p className="muted">Nenhuma escolha selecionada.</p>}</div>
      {!unchanged(current,picked)&&<button type="button" className="subtle" onClick={()=>onPick(current)}>Restaurar escolhas desta lista</button>}
    </div>}
    {target>0?<ChoicePanel choice={choice} spells={texts} searchable selectionChips={false} onPick={next=>{if(withinExchange(current,next,mode))onPick(next);}}/>:
      <p className="muted">{title}: nenhuma escolha registrada para trocar neste descanso.</p>}
  </section>;
}

const cantripKey=(classId:ClassId)=>classId==="artificer"?"artificerCantrips":classId==="wizard"?"wizardCantrips":undefined;
function summary(classPlan:RestPreparationClass,picks:RestPreparationPicks){
  const selected=picks.prepared?.[classPlan.classId]??classPlan.current;
  return {out:removed(classPlan.current,selected),into:removed(selected,classPlan.current)};
}

export default function RestPreparation({session,sheet,ticket,onClose}:{session:TableSession;sheet:Sheet;ticket:string;onClose:()=>void}){
  const initial=useMemo(()=>planRestPreparation(sheet),[sheet]);
  const [classId,setClassId]=useState<ClassId|undefined>(initial.classes[0]?.classId);
  const [picks,setPicks]=useState<RestPreparationPicks>(empty),[sending,setSending]=useState(false),[timedOut,setTimedOut]=useState(false);
  const top=useRef<HTMLElement>(null);
  const openingNotice=useRef(session.features.notice);
  const notice=session.features.notice;
  const preview=useMemo(()=>planRestPreparation(sheet,picks),[sheet,picks]);
  const selected=initial.classes.find(c=>c.classId===classId)??initial.classes[0];
  const texts=useSpellTexts(initial.classes.length>0);
  const selectedCantripKey=selected?cantripKey(selected.classId):undefined;
  const hasChanges=Object.keys(picks.prepared??{}).length>0||picks.wizardCantrips!==undefined||picks.artificerCantrips!==undefined||picks.druidForms!==undefined;
  const newNotice=notice&&notice!==openingNotice.current?notice:null;
  useEffect(()=>top.current?.focus(),[]);
  useEffect(()=>{if(newNotice){setSending(false);setTimedOut(false);}},[newNotice]);
  useEffect(()=>{if(!sending)return;const timer=setTimeout(()=>{setSending(false);setTimedOut(true);},8000);return ()=>clearTimeout(timer);},[sending]);
  function pick(classPlan:RestPreparationClass,next:readonly string[]){
    setPicks(old=>{
      const prepared={...old.prepared};
      if(unchanged(classPlan.current,next))delete prepared[classPlan.classId];else prepared[classPlan.classId]=next;
      return {...old,prepared};
    });
  }
  function pickCantrips(next:readonly string[]){
    if(!selected)return;
    const original=selected.cantrips?.current??[],key=cantripKey(selected.classId);
    if(key)setPicks(old=>({...old,[key]:unchanged(original,next)?undefined:next}));
  }
  function confirm(){
    if(preview.error||sending||!session.online||session.features.preparation?.ticket!==ticket)return;
    setTimedOut(false);setSending(true);
    const clean:RestPreparationPicks={...(Object.keys(picks.prepared??{}).length?{prepared:picks.prepared}:{}),...(picks.wizardCantrips!==undefined?{wizardCantrips:picks.wizardCantrips}:{}),...(picks.artificerCantrips!==undefined?{artificerCantrips:picks.artificerCantrips}:{}),...(picks.druidForms!==undefined?{druidForms:picks.druidForms}:{})};
    session.features.send(SHEET_PREPARE,{ticket,picks:clean});
  }
  if(!selected)return <main className="customization guided"><div className="publication-bar"><button className="subtle" onClick={onClose}>Voltar à ficha</button></div>
    <div className="guided-body"><h1>Preparação de magias</h1><p>Não há classes com escolhas de preparação disponíveis nesta ficha.</p></div></main>;
  return <main className="customization guided rest-preparation" ref={top} tabIndex={-1}>
    <div className="publication-bar"><button className="subtle" disabled={sending} onClick={onClose}>Voltar à ficha</button>
      <span>Seu descanso já foi registrado. A preparação pode ser confirmada uma vez.</span></div>
    <div className="guided-body">
      <header className="guided-title"><h1>Preparação de magias</h1><p>Revise as listas de suas classes após o descanso longo. Nada muda sem sua confirmação.</p></header>
      <fieldset className="rest-fieldset" disabled={sending}>
        <legend className="sr">Escolhas de preparação</legend>
        {initial.classes.length>1&&<section className="level-class-picker"><h2>Classes</h2>
          <div className="level-class-grid">{initial.classes.map(c=>{
            const key=cantripKey(c.classId),changed=(c.classId==="druid"&&picks.druidForms!==undefined)||!!picks.prepared?.[c.classId]||(key!==undefined&&picks[key]!==undefined);
            return <button key={c.classId} className={selected.classId===c.classId?"level-class selected":"level-class"} aria-pressed={selected.classId===c.classId} onClick={()=>setClassId(c.classId)}>
              <strong>{CLASS_NAMES[c.classId]}</strong><small>Nível {c.classLevel}{changed?" · Alterada":""}</small></button>;
          })}</div>
        </section>}
        <div className="guided-columns rest-columns"><div>
          <h2>{CLASS_NAMES[selected.classId]} · nível {selected.classLevel}</h2>
          <p className="muted">{selected.classId==="wizard"?"Você pode preparar magias do seu grimório, até o círculo permitido pelo seu nível de Mago.":selected.mode==="one"?"Esta classe permite trocar uma magia preparada por descanso longo.":"Prepare as magias da lista desta classe, até o círculo permitido pelo nível dela."} A preparação não altera seus espaços de magia.</p>
          <PreparationChoices key={`${selected.classId}:prepared`} id={`rest-${selected.classId}`} title={`Magias de ${CLASS_NAMES[selected.classId]}`}
            selection={selected} mode={selected.mode} picked={picks.prepared?.[selected.classId]??selected.current} onPick={next=>pick(selected,next)} texts={texts}/>
          {selected.alwaysPrepared.length>0&&<section className="rest-always"><h3>Sempre preparadas</h3><p className="muted">Estas magias não ocupam as escolhas acima.</p>
            <div className="pills">{selected.alwaysPrepared.map(o=><span key={o.id}>{o.name}</span>)}</div></section>}
          {selected.cantrips&&selectedCantripKey&&<><h2>Truques de {CLASS_NAMES[selected.classId]}</h2><PreparationChoices key={`${selected.classId}:cantrips`} id={`rest-${selected.classId}-cantrips`} title={`Truques de ${CLASS_NAMES[selected.classId]}`}
            selection={selected.cantrips} mode="one" picked={picks[selectedCantripKey]??selected.cantrips.current} onPick={pickCantrips} texts={texts}/></>}
          {selected.forms&&<><h2>Forma Selvagem</h2><PreparationChoices key="druid-forms" id="rest-druid-forms" title="Formas conhecidas" selection={selected.forms} mode="one" picked={picks.druidForms??selected.forms.current}
            onPick={next=>setPicks(old=>({...old,druidForms:unchanged(selected.forms!.current,next)?undefined:next}))}/></>}
        </div><aside className="rest-summary">
          <h2>Resumo das mudanças</h2>
          {initial.classes.map(c=>{
            const changes=summary(c,picks),key=cantripKey(c.classId),next=key?picks[key]:undefined,cantrips=c.cantrips&&next?{out:removed(c.cantrips.current,next),into:removed(next,c.cantrips.current)}:undefined,forms=c.forms&&picks.druidForms?{out:removed(c.forms.current,picks.druidForms),into:removed(picks.druidForms,c.forms.current)}:undefined;
            return <section key={c.classId}><h3>{CLASS_NAMES[c.classId]}</h3>
              {!changes.out.length&&!changes.into.length&&!cantrips&&!forms&&<p className="muted">Sem alterações.</p>}
              {[...changes.out,...(cantrips?.out??[]),...(forms?.out??[])].length>0&&<p><b>Saem:</b> {[...changes.out,...(cantrips?.out??[]),...(forms?.out??[])].map(choiceName).join(", ")}</p>}
              {[...changes.into,...(cantrips?.into??[]),...(forms?.into??[])].length>0&&<p><b>Entram:</b> {[...changes.into,...(cantrips?.into??[]),...(forms?.into??[])].map(choiceName).join(", ")}</p>}
            </section>;
          })}
        </aside></div>
        <small className="muted">{SRD_52_ATTRIBUTION}</small>
      </fieldset>
    </div>
    <footer className="guided-confirm rest-confirm">
      <span role="status">{sending?"Aguardando resposta da mesa…":newNotice&&!newNotice.ok?newNotice.text:timedOut?"A mesa não respondeu. Confira a conexão antes de confirmar de novo.":preview.error??(hasChanges?"Tudo pronto para atualizar suas escolhas.":"Você pode manter as escolhas atuais.")}</span>
      <button className="primary" disabled={!session.online||sending||!!preview.error} onClick={confirm}>{sending?"Aplicando…":hasChanges?"Confirmar preparação":"Manter escolhas atuais"}</button>
    </footer>
  </main>;
}
