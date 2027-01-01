import {useState} from "react";
import type {Choice,Option} from "../../../../../packages/rules/src/progression/choices.ts";
import type {Spell} from "../../../../../packages/rules/src/spells.ts";
import {normalizeSearch,sourceLabel} from "../../../../../packages/rules/src/spells.ts";

import {spellPt,formatSpellTime,formatSpellRange,spellUpcastPt} from "../../../../../packages/rules/src/spell-pt.ts";
import {spellMaterialPt} from "../../../../../packages/rules/src/spell-materials-pt.ts";
import {resolveSpellComponents,componentSummary,materialGuidance} from "../../../../../packages/rules/src/spell-components.ts";
/** Lists longer than this get a search box, and their locked entries are folded away. */
const LONG=20;
export type SpellTexts=ReadonlyMap<string,Spell>;

export function ChoicePanel({choice,spells,onPick}:{choice:Choice;spells?:SpellTexts;onPick:(picked:string[])=>void}){
  const {id,title,hint,min,max,options,picked}=choice;
  const [query,setQuery]=useState("");
  const findSpell=(option:Option)=>spells?.get(option.id)??(/^(mastered|signature|magic-initiate-spell|magic-initiate-cantrip|lore-discovery):/.test(option.id)?spells?.get(option.id.split(":").at(-1)!):undefined);
  const optionName=(option:Option)=>{const spell=findSpell(option);return spell?spellPt(spell).name:option.name;};
  const long=options.length>LONG,wanted=normalizeSearch(query);
  const shown=wanted?options.filter(o=>{const spell=findSpell(o);return normalizeSearch([o.name,optionName(o),o.id.replace(/[-:]/g," "),o.summary,o.group,spell?.name,spell?.aliases.join(" "),spell&&spellPt(spell).summary].filter(Boolean).join(" ")).includes(wanted);}):options;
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
    const times=picked.filter(p=>p===option.id).length,spell=findSpell(option),stacks=(option.times??1)>1;
    const localized=spell&&spellPt(spell),components=spell&&resolveSpellComponents(spell);
    return <div className={"choice-card"+(times?" chosen":"")+(option.locked?" locked":"")} key={option.id}>
      <button type="button" aria-pressed={times>0} disabled={!!option.locked||(!times&&full&&max!==1)||(stacks&&full)} onClick={()=>toggle(option)}>
        <strong>{localized?.name??option.name}{localized&&spell&&localized.name!==spell.name?` (${spell.name})`:""}{times>1?` ×${times}`:""}</strong>{option.summary&&<span>{option.summary}</span>}
        {localized?.summary&&<span>{localized.summary}</span>}
        {option.locked&&<em><span aria-hidden="true">🔒 </span>{option.locked}</em>}
      </button>
      {stacks&&times>0&&<button type="button" className="subtle" onClick={()=>drop(option.id)}>Tirar um ponto</button>}
      {spell&&components&&<details><summary>Detalhes da magia</summary>
        <p>{formatSpellTime(spell.castingTime)} · {formatSpellRange(spell.range)} · {formatSpellTime(spell.duration)}{spell.concentration?" · Concentração":""}{spell.ritual?" · Ritual":""}</p>
        <p>{componentSummary(components)}</p>
        {spellMaterialPt(spell)&&<p>{spellMaterialPt(spell)}</p>}
        {materialGuidance(components).map((line,i)=><p key={i}>{line}</p>)}
        {spellUpcastPt(spell)&&<p><strong>Em níveis superiores: </strong>{spellUpcastPt(spell)}</p>}
        <p>{sourceLabel(spell.source)}</p>
        <details><summary>Regra integral (inglês)</summary><p lang="en">{spell.description}</p>{spell.upcast&&<p lang="en">{spell.upcast}</p>}</details>
      </details>}
    </div>;
  };
  const groups=(list:readonly Option[])=>[...new Set(list.map(o=>o.group??""))].map(group=><div key={group}>
    {group&&<h4>{group}</h4>}<div className="choice-grid">{list.filter(o=>(o.group??"")===group).map(card)}</div></div>);
  return <section className="choice" aria-label={title} data-choice={id}>
    <header><h3>{title}</h3><span className={done?"choice-count done":"choice-count"}>{min===max?`${picked.length} de ${max}`:min?`${picked.length} (de ${min} a ${max})`:`${picked.length} de até ${max}, opcional`}</span></header>
    {hint&&<p className="muted">{hint}</p>}
      {long&&<input type="search" value={query} placeholder="Buscar" aria-label={`Buscar em ${title}`} onChange={e=>setQuery(e.target.value)}/>}
      {long&&picked.length>0&&<p className="chosen-line">Escolhido: {picked.map(p=>{const option=options.find(o=>o.id===p);return option?optionName(option):p;}).join(", ")}</p>}
      {groups(free)}
      {long&&!shown.length&&<p className="muted">Nada encontrado.</p>}
      {folded.length>0&&<details className="folded"><summary>Bloqueadas agora ({folded.length})</summary>{groups(folded)}</details>}
  </section>;
}
