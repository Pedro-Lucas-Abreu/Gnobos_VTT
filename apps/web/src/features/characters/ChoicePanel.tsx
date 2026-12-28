import {useState} from "react";
import type {Choice,Option} from "../../../../../packages/rules/src/progression/choices.ts";
import type {Spell} from "../../../../../packages/rules/src/spells.ts";
import {normalizeSearch} from "../../../../../packages/rules/src/spells.ts";

/** Lists longer than this get a search box, and their locked entries are folded away. */
const LONG=20;
export type SpellTexts=ReadonlyMap<string,Spell>;

export function ChoicePanel({choice,spells,onPick}:{choice:Choice;spells?:SpellTexts;onPick:(picked:string[])=>void}){
  const {id,title,hint,min,max,options,picked,text}=choice;
  const [query,setQuery]=useState("");
  const long=options.length>LONG,wanted=normalizeSearch(query);
  const shown=wanted?options.filter(o=>normalizeSearch(`${o.name} ${o.summary} ${o.group??""} ${spells?.get(o.id)?.aliases.join(" ")??""}`).includes(wanted)):options;
  const free=shown.filter(o=>!o.locked||!long),folded=long?shown.filter(o=>o.locked):[];
  const full=picked.length>=max,done=picked.length>=min;
  function toggle(option:Option){
    const times=picked.filter(p=>p===option.id).length;
    if((option.times??1)>1){if(!full&&times<option.times!)onPick([...picked,option.id]);return;}
    if(times)onPick(picked.filter(p=>p!==option.id));
    // With a single slot, tapping another card is enough to change your mind.
    else if(max===1)onPick([option.id]);
    else if(!full)onPick([...picked,option.id]);
  }
  const drop=(value:string)=>{const at=picked.lastIndexOf(value);onPick(picked.filter((_,i)=>i!==at));};
  const card=(option:Option)=>{
    const times=picked.filter(p=>p===option.id).length,spell=spells?.get(option.id),stacks=(option.times??1)>1;
    return <div className={"choice-card"+(times?" chosen":"")+(option.locked?" locked":"")} key={option.id}>
      <button type="button" aria-pressed={times>0} disabled={!!option.locked||(!times&&full&&max!==1)||(stacks&&full)} onClick={()=>toggle(option)}>
        <strong>{option.name}{spell?.aliases[0]?` (${spell.aliases[0]})`:""}{times>1?` ×${times}`:""}</strong>{option.summary&&<span>{option.summary}</span>}
        {option.locked&&<em><span aria-hidden="true">🔒 </span>{option.locked}</em>}
      </button>
      {stacks&&times>0&&<button type="button" className="subtle" onClick={()=>drop(option.id)}>Tirar um ponto</button>}
      {spell&&<details><summary>Detalhes</summary><p>{spell.castingTime} · {spell.range} · {spell.duration}{spell.concentration?" · Concentração":""}{spell.ritual?" · Ritual":""}</p><p lang="en">{spell.description}</p></details>}
    </div>;
  };
  const groups=(list:readonly Option[])=>[...new Set(list.map(o=>o.group??""))].map(group=><div key={group}>
    {group&&<h4>{group}</h4>}<div className="choice-grid">{list.filter(o=>(o.group??"")===group).map(card)}</div></div>);
  return <section className="choice" aria-label={title} data-choice={id}>
    <header><h3>{title}</h3><span className={done?"choice-count done":"choice-count"}>{text?`${picked.length} de até ${max}`:min===max?`${picked.length} de ${max}`:min?`${picked.length} (de ${min} a ${max})`:`${picked.length} de até ${max}, opcional`}</span></header>
    {hint&&<p className="muted">{hint}</p>}
    {text?<FreeText picked={picked} max={max} title={title} onPick={onPick}/>:<>
      {long&&<input type="search" value={query} placeholder="Buscar" aria-label={`Buscar em ${title}`} onChange={e=>setQuery(e.target.value)}/>}
      {long&&picked.length>0&&<p className="chosen-line">Escolhido: {picked.map(p=>options.find(o=>o.id===p)?.name).join(", ")}</p>}
      {groups(free)}
      {long&&!shown.length&&<p className="muted">Nada encontrado.</p>}
      {folded.length>0&&<details className="folded"><summary>Bloqueadas agora ({folded.length})</summary>{groups(folded)}</details>}
    </>}
  </section>;
}

/** For the few lists the SRD data used by the project does not bring. */
function FreeText({picked,max,title,onPick}:{picked:readonly string[];max:number;title:string;onPick:(picked:string[])=>void}){
  const [value,setValue]=useState("");
  const add=()=>{const name=value.trim();if(name&&!picked.includes(name)&&picked.length<max){onPick([...picked,name]);setValue("");}};
  return <div className="free-text">
    {picked.map(name=><button type="button" className="subtle" key={name} onClick={()=>onPick(picked.filter(p=>p!==name))} aria-label={`Remover ${name}`}>{name} ×</button>)}
    {picked.length<max&&<form onSubmit={e=>{e.preventDefault();add();}}><input value={value} maxLength={60} aria-label={`${title}: nome`} placeholder="Nome da opção" onChange={e=>setValue(e.target.value)}/><button className="subtle" disabled={!value.trim()}>Anotar</button></form>}
  </div>;
}
