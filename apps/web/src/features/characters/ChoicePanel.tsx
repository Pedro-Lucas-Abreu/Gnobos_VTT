import {useId,useState} from "react";
import type {Choice,Option} from "../../../../../packages/rules/src/progression/choices.ts";
import {SPELLS,spellNamePt} from "../../../../../packages/rules/src/progression/catalog.ts";
import type {Spell} from "../../../../../packages/rules/src/spells.ts";
import {normalizeSpellQuery,sourceLabel} from "../../../../../packages/rules/src/spells.ts";

import {spellPt,formatSpellTime,formatSpellRange,formatSpellArea,spellUpcastPt} from "../../../../../packages/rules/src/spell-pt.ts";
import {spellMaterialPt} from "../../../../../packages/rules/src/spell-materials-pt.ts";
import {resolveSpellComponents,componentSummary,materialGuidance} from "../../../../../packages/rules/src/spell-components.ts";
/** Lists longer than this get a search box, and their locked entries are folded away. */
const LONG=20;
export type SpellTexts=ReadonlyMap<string,Spell>;

/** Verify the actual option instead of guessing from a choice group ID (e.g. Lore discoveries).
 * The name check avoids treating an unrelated choice with the same ID as a spell. */
function spellOptionKey(option:Option):string|undefined{
  const key=/^(mastered|signature|magic-initiate-spell|magic-initiate-cantrip|lore-discovery):/.test(option.id)?option.id.split(":").at(-1)!:option.id;
  const ref=SPELLS.get(key);
  return ref&&(option.name===ref.name||option.name===spellNamePt(key))?key:undefined;
}
export const choiceHasSpells=(choice:Choice):boolean=>choice.options.some(option=>!!spellOptionKey(option));

export function ChoicePanel({choice,spells,onPick,searchable=false,selectionChips=true,disabled=false}:{choice:Choice;spells?:SpellTexts;onPick:(picked:string[])=>void;searchable?:boolean;selectionChips?:boolean;disabled?:boolean}){
  const {id,title,hint,min,max,options,picked}=choice;
  const [query,setQuery]=useState("");
  const detailGroup=useId();
  const findSpell=(option:Option)=>{const key=spellOptionKey(option);return key?spells?.get(key):undefined;};
  const optionName=(option:Option)=>{const spell=findSpell(option);return spell?spellPt(spell).name:option.name;};
  const long=options.length>LONG,wanted=normalizeSpellQuery(query);
  const shown=wanted?options.filter(o=>{const spell=findSpell(o);return normalizeSpellQuery([o.name,optionName(o),o.id.replace(/[-:]/g," "),o.summary,o.group,spell?.name,spell?.aliases.join(" "),spell&&spellPt(spell).summary].filter(Boolean).join(" ")).includes(wanted);}):options;
  const free=shown.filter(o=>!o.locked||!long),folded=long?shown.filter(o=>o.locked):[];
  const full=picked.length>=max,done=picked.length>=min&&picked.length<=max;
  const timesOf=(id:string)=>picked.filter(p=>p===id).length;
  const optionDisabled=(option:Option)=>{
    const times=timesOf(option.id),stacks=(option.times??1)>1;
    return disabled||!!option.locked||max===0||(!times&&full&&max!==1)||(stacks&&(full||times>=option.times!));
  };
  function toggle(option:Option){
    if(optionDisabled(option))return;
    const times=timesOf(option.id);
    if((option.times??1)>1){if(!full&&times<option.times!)onPick([...picked,option.id]);return;}
    if(times)onPick(picked.filter(p=>p!==option.id));
    // With a single slot, tapping another card is enough to change your mind.
    else if(max===1)onPick([option.id]);
    else if(!full)onPick([...picked,option.id]);
  }
  // The selected entries stay accessible even when a search has hidden their cards.
  const drop=(value:string)=>{
    const at=picked.lastIndexOf(value),option=options.find(o=>o.id===value);
    if(disabled||at===-1||option?.locked)return;
    onPick(picked.filter((_,i)=>i!==at));
  };
  const card=(option:Option)=>{
    const times=picked.filter(p=>p===option.id).length,spell=findSpell(option),stacks=(option.times??1)>1;
    const localized=spell&&spellPt(spell),components=spell&&resolveSpellComponents(spell);
    return <div className={"choice-card"+(times?" chosen":"")+(option.locked?" locked":"")} key={option.id}>
      <button type="button" aria-pressed={times>0} disabled={optionDisabled(option)} onClick={()=>toggle(option)}>
        <strong>{localized?.name??option.name}{localized&&spell&&localized.name!==spell.name?` (${spell.name})`:""}{times>1?` ×${times}`:""}</strong>{option.summary&&<span>{option.summary}</span>}
        {option.locked&&<em><span aria-hidden="true">🔒 </span>{option.locked}</em>}
      </button>
      {stacks&&times>0&&<button type="button" className="subtle" disabled={disabled||!!option.locked} onClick={()=>drop(option.id)}>Tirar um ponto</button>}
      {spell&&components&&<details className="choice-spell-details" name={detailGroup}><summary aria-label={`Detalhes da magia: ${localized?.name??option.name}`}>Detalhes da magia</summary>
        {localized?.summary&&<p><strong>O que faz: </strong>{localized.summary}</p>}
        <dl>
          <div><dt>Conjuração</dt><dd>{formatSpellTime(spell.castingTime)}</dd></div>
          <div><dt>Alcance</dt><dd>{formatSpellRange(spell.range)}</dd></div>
          <div><dt>Duração</dt><dd>{formatSpellTime(spell.duration)}{spell.concentration?" · Concentração":""}{spell.ritual?" · Ritual":""}</dd></div>
          {spell.area&&<div><dt>Área</dt><dd>{formatSpellArea(spell.area)}</dd></div>}
          <div><dt>Componentes</dt><dd>{componentSummary(components)}</dd></div>
        </dl>
        {components.material&&<p><strong>Material: </strong>{spellMaterialPt(spell)??components.materialText}</p>}
        {materialGuidance(components).map((line,i)=><p key={i}>{line}</p>)}
        {spellUpcastPt(spell)&&<p><strong>Em níveis superiores: </strong>{spellUpcastPt(spell)}</p>}
        <p><small>{sourceLabel(spell.source)} · Resumo em português, não uma tradução oficial.</small></p>
        {spell.source.kind==="srd" && <details><summary>Regra integral (inglês)</summary><p lang="en">{spell.description}</p>{spell.upcast&&<p lang="en">{spell.upcast}</p>}</details>}
      </details>}
    </div>;
  };
  const groups=(list:readonly Option[])=>[...new Set(list.map(o=>o.group??""))].map(group=><div key={group}>
    {group&&<h4>{group}</h4>}<div className="choice-grid">{list.filter(o=>(o.group??"")===group).map(card)}</div></div>);
  return <section className="choice" aria-label={title} data-choice={id}>
    <header><h3>{title}</h3><span className={done?"choice-count done":"choice-count"} aria-live="polite">{min===max?`${picked.length} de ${max}`:min?`${picked.length} (de ${min} a ${max})`:`${picked.length} de até ${max}, opcional`}</span></header>
    {hint&&<p className="muted">{hint}</p>}
      {(long||searchable)&&<input type="search" value={query} placeholder="Buscar" aria-label={`Buscar em ${title}`} disabled={disabled} onChange={e=>setQuery(e.target.value)}/>}
      {long&&selectionChips&&picked.length>0&&<div className="choice-picked" role="group" aria-label={`Seleção atual: ${title}`}>
        <span className="muted">Escolhido:</span>
        <div>{[...new Set(picked)].map(value=>{
          const option=options.find(o=>o.id===value),name=option?optionName(option):value,count=timesOf(value);
          return <button type="button" key={value} className="subtle choice-chip" disabled={disabled||!!option?.locked} aria-label={`Retirar ${name}${count>1?" (um ponto)":""} de ${title}`} title={option?.locked??"Retirar da seleção"} onClick={()=>drop(value)}>
            <span>{name}{count>1?` ×${count}`:""}</span><span aria-hidden="true">×</span>
          </button>;
        })}</div>
      </div>}
      {groups(free)}
      {(long||searchable)&&!shown.length&&<p className="muted">Nada encontrado.</p>}
      {folded.length>0&&<details className="folded"><summary>Bloqueadas agora ({folded.length})</summary>{groups(folded)}</details>}
  </section>;
}
