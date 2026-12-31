import {useEffect,useState} from "react";
import {loadOptions2024} from "../../../../../packages/rules/src/options2024.ts";
import type {CharacterClass,Feat,Options,Trait} from "../../../../../packages/rules/src/options2024.ts";
import {SRD_52_ATTRIBUTION,normalizeSearch} from "../../../../../packages/rules/src/spells.ts";
import type {TableFeat} from "../../../../../packages/protocol/src/custom.ts";
import "./rules.css";

const FEAT_TYPES={origin:"Origem",general:"Geral","fighting-style":"Estilo de luta","epic-boon":"Dádiva épica"} as const;
/** The source text only uses **bold** run-in headings. */
const Text=({value}:{value:string})=><p className="rules-description">{value.split("**").map((part,i)=>i%2?<strong key={i}>{part}</strong>:part)}</p>;
const Traits=({items}:{items:Trait[]})=><>{items.map((t,i)=><details key={t.name+i}><summary>Nível {t.level} · {t.name}</summary><Text value={t.description}/></details>)}</>;

function ClassDetail({item}:{item:CharacterClass}){
  return <article className="rules-detail">
    <h2>{item.name}</h2>
    <dl className="rules-stats">{[
      ["Dado de vida","d"+item.hitDie],["Atributo principal",item.primary],["Testes de resistência",item.saves.join(", ")],
      ["Proficiências",item.proficiencies.join(", ")],["Escolhas",item.choices.join(" ")],
    ].filter(([,v])=>v).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    <h3>Tabela de níveis</h3>
    {item.levels.map(row=><p key={row.level}><strong>{row.level}</strong> · Proficiência +{row.proficiency}{row.values.map(([k,v])=>` · ${k}: ${v}`).join("")}</p>)}
    <h3>Características</h3><Traits items={item.features}/>
    {item.subclasses.map(sub=><section key={sub.name}><h3>Subclasse: {sub.name}</h3><Text value={sub.description}/><Traits items={sub.features}/></section>)}
    <small className="rules-attribution">{SRD_52_ATTRIBUTION}</small>
  </article>;
}
function FeatDetail({item}:{item:Feat}){
  return <article className="rules-detail">
    <p className="rules-meta">{FEAT_TYPES[item.type]}{item.repeatable?" · Repetível":""}</p><h2>{item.name}</h2>
    {item.requires&&<p>Pré-requisito: {item.requires}</p>}
    <Text value={item.description}/>
    <small className="rules-attribution">{SRD_52_ATTRIBUTION}</small>
  </article>;
}

/** The table's own feats. Only the master may write them. */
export type TableFeats={feats:readonly TableFeat[];gm:boolean;error:string;save:(feat:TableFeat)=>void;remove:(id:string)=>void};
function FeatForm({initial,onSave,onCancel}:{initial?:TableFeat;onSave:(feat:TableFeat)=>void;onCancel:()=>void}){
  const [name,setName]=useState(initial?.name??""),[requires,setRequires]=useState(initial?.requires??""),[text,setText]=useState(initial?.text??"");
  return <form className="rules-form" onSubmit={e=>{e.preventDefault();if(name.trim()&&text.trim())onSave({id:initial?.id??crypto.randomUUID(),name,requires,text});}}>
    <div className="rules-editor-title"><div><h2>{initial?"Editar talento":"Novo talento"}</h2></div><button type="button" className="rules-text-button" onClick={onCancel}>Cancelar</button></div>
    <label>Nome<input required maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label>
    <label>Pré-requisito<input maxLength={200} value={requires} onChange={e=>setRequires(e.target.value)}/></label>
    <label>Descrição<textarea required rows={6} maxLength={6000} value={text} onChange={e=>setText(e.target.value)}/></label>
    <div className="rules-form-actions"><button type="submit" className="rules-primary">Salvar talento</button></div>
  </form>;
}

export function Compendium({table}:{table?:TableFeats}){
  // undefined: not editing; null: a new feat.
  const [editing,setEditing]=useState<TableFeat|null|undefined>(undefined);
  const [data,setData]=useState<Options|null>(null),[failed,setFailed]=useState(false);
  const [tab,setTab]=useState<"classes"|"feats">("classes"),[query,setQuery]=useState(""),[selected,setSelected]=useState("");
  const load=()=>{setFailed(false);void loadOptions2024().then(setData,()=>setFailed(true));};
  useEffect(load,[]);
  const wanted=normalizeSearch(query);
  const list:(CharacterClass|Feat)[]=(data?.[tab]??[]).filter(x=>normalizeSearch(x.name).includes(wanted));
  const mine=tab==="feats"?(table?.feats??[]).filter(x=>normalizeSearch(x.name).includes(wanted)):[];
  const own=mine.find(x=>x.id===selected)??(list.some(x=>x.id===selected)?undefined:mine[0]);
  const current=own?undefined:list.find(x=>x.id===selected)??list[0];
  return <section className="rules-catalog">
    <header className="rules-head"><div><h1>Compêndio</h1><p>Classes e talentos do SRD 5.2, em inglês</p></div>
      <div className="rules-head-actions">{(["classes","feats"] as const).map(key=><button key={key} aria-pressed={tab===key} className={tab===key?"rules-primary":undefined} onClick={()=>{setTab(key);setQuery("");setSelected("");setEditing(undefined);}}>{key==="classes"?"Classes":"Talentos"}</button>)}{tab==="feats"&&table?.gm&&<button onClick={()=>setEditing(null)}>+ Novo talento</button>}</div></header>
    {table?.error&&<p className="rules-error" role="alert">{table.error}</p>}
    {!data&&<div className="rules-status" role="status">{failed?<>Não foi possível carregar. <button className="rules-text-button" onClick={load}>Tentar de novo</button></>:"Carregando…"}</div>}
    <div className="rules-layout">
      <aside className="rules-side">
        <label>Buscar<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
        <div className="rules-list">{mine.map(x=><button className="rules-list-item" key={x.id} aria-pressed={own?.id===x.id} onClick={()=>{setSelected(x.id);setEditing(undefined);}}><span><strong>{x.name}</strong><small>Da mesa</small></span></button>)}{list.map(x=><button className="rules-list-item" key={x.id} aria-pressed={current?.id===x.id} onClick={()=>{setSelected(x.id);setEditing(undefined);}}><span><strong>{x.name}</strong></span></button>)}</div>
        {data&&list.length===0&&mine.length===0&&<p className="rules-empty">Nada encontrado.</p>}
      </aside>
      <main className="rules-main">{editing!==undefined&&table?<FeatForm key={editing?.id??"new"} initial={editing??undefined} onCancel={()=>setEditing(undefined)} onSave={feat=>{table.save(feat);setSelected(feat.id);setEditing(undefined);}}/>
        :own?<article className="rules-detail"><p className="rules-meta">Talento da mesa</p><h2>{own.name}</h2>{own.requires&&<p>Pré-requisito: {own.requires}</p>}<p className="rules-description">{own.text}</p>
          {table?.gm&&<p><button onClick={()=>setEditing(own)}>Editar</button> <button onClick={()=>{if(confirm(`Apagar "${own.name}" da mesa?`))table.remove(own.id);}}>Apagar da mesa</button></p>}</article>
        :current&&("levels" in current?<ClassDetail key={current.id} item={current}/>:<FeatDetail key={current.id} item={current}/>)}</main>
    </div>
  </section>;
}
