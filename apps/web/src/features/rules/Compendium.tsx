import {useEffect,useState} from "react";
import {loadOptions2024} from "../../../../../packages/rules/src/options2024.ts";
import type {CharacterClass,Feat,Options,Trait} from "../../../../../packages/rules/src/options2024.ts";
import {SRD_52_ATTRIBUTION,normalizeSearch} from "../../../../../packages/rules/src/spells.ts";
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

export function Compendium(){
  const [data,setData]=useState<Options|null>(null),[failed,setFailed]=useState(false);
  const [tab,setTab]=useState<"classes"|"feats">("classes"),[query,setQuery]=useState(""),[selected,setSelected]=useState("");
  const load=()=>{setFailed(false);void loadOptions2024().then(setData,()=>setFailed(true));};
  useEffect(load,[]);
  const wanted=normalizeSearch(query);
  const list:(CharacterClass|Feat)[]=(data?.[tab]??[]).filter(x=>normalizeSearch(x.name).includes(wanted));
  const current=list.find(x=>x.id===selected)??list[0];
  return <section className="rules-catalog">
    <header className="rules-head"><div><h1>Compêndio</h1><p>Classes e talentos do SRD 5.2, em inglês</p></div>
      <div className="rules-head-actions">{(["classes","feats"] as const).map(key=><button key={key} aria-pressed={tab===key} className={tab===key?"rules-primary":undefined} onClick={()=>{setTab(key);setQuery("");setSelected("");}}>{key==="classes"?"Classes":"Talentos"}</button>)}</div></header>
    {!data&&<div className="rules-status" role="status">{failed?<>Não foi possível carregar. <button className="rules-text-button" onClick={load}>Tentar de novo</button></>:"Carregando…"}</div>}
    <div className="rules-layout">
      <aside className="rules-side">
        <label>Buscar<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
        <div className="rules-list">{list.map(x=><button className="rules-list-item" key={x.id} aria-pressed={current?.id===x.id} onClick={()=>setSelected(x.id)}><span><strong>{x.name}</strong></span></button>)}</div>
        {data&&list.length===0&&<p className="rules-empty">Nada encontrado.</p>}
      </aside>
      <main className="rules-main">{current&&("levels" in current?<ClassDetail key={current.id} item={current}/>:<FeatDetail key={current.id} item={current}/>)}</main>
    </div>
  </section>;
}
