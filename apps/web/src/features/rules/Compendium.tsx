import {useEffect,useMemo,useState} from "react";
import {loadOptions2024} from "../../../../../packages/rules/src/options2024.ts";
import type {CharacterClass,Feat,Options,Trait} from "../../../../../packages/rules/src/options2024.ts";
import {SRD_52_ATTRIBUTION,normalizeSearch} from "../../../../../packages/rules/src/spells.ts";
import {CLASS_IDS,CLASS_NAMES,type ClassId} from "@gnobos/protocol";
import {FEAT_CATEGORIES,type FeatCategory,type TableFeat,type TableSubclass} from "../../../../../packages/protocol/src/custom.ts";
import {buildSupplementalCatalog,parseSupplementalImport,manualFeatId,manualSubclassId} from "../../../../../packages/rules/src/progression/supplemental.ts";
import {FEATS} from "../../../../../packages/rules/src/progression/features-pt.ts";
import {featAutomation} from "../../../../../packages/rules/src/progression/feat-mechanics.ts";
import {gainsAt} from "../../../../../packages/rules/src/progression/level-up.ts";
import {CATALOG,REVIEWED_FEATS,subclassesFor,subclassText} from "../../../../../packages/rules/src/progression/catalog.ts";
import "./rules.css";

const FEAT_TYPES={origin:"Origem",general:"Geral","fighting-style":"Estilo de luta","epic-boon":"Dádiva épica"} as const;
const MIN_LEVEL:Record<FeatCategory,number>={origin:1,general:4,"fighting-style":1,"epic-boon":19};
const reviewed=REVIEWED_FEATS.map(f=>({...f,requires:f.id==="speedy"?"Nível 4+, Destreza ou Constituição 13+":f.id==="hb-f-war-caster"?"Nível 4+, Conjuração ou Magia de Pacto":f.id==="hb-f-great-weapon-master"?"Nível 4+, Força 13+":f.id==="hb-f-observant"?"Nível 4+, Inteligência ou Sabedoria 13+":f.id==="hb-f-keen-mind"?"Nível 4+, Inteligência 13+":f.id==="hb-f-athlete"?"Nível 4+, Força ou Destreza 13+":f.id==="hb-f-actor"?"Nível 4+, Carisma 13+":f.level>1?`Nível ${f.level}+`:"",description:""} satisfies Feat));
const supplementalClasses:CharacterClass[]=[
  {id:"artificer",name:"Artificer",hitDie:8,primary:"Inteligência",saves:["Constituição","Inteligência"],proficiencies:[],choices:[],features:[],levels:[],subclasses:[]},
  {id:"blood-hunter",name:"Blood Hunter",hitDie:10,primary:"Força ou Destreza e Inteligência",saves:["Destreza","Inteligência"],proficiencies:[],choices:[],features:[],levels:[],subclasses:[]},
];
const names=(item:CharacterClass|Feat)=>"levels" in item?CLASS_NAMES[item.id as ClassId]??item.name:FEATS[item.id]?.[0]??item.name;
const Text=({value}:{value:string})=><p className="rules-description">{value.split("**").map((part,i)=>i%2?<strong key={i}>{part}</strong>:part)}</p>;
const Traits=({items}:{items:Trait[]})=><>{items.map((t,i)=><details key={t.name+i}><summary>Nível {t.level} · {t.name}</summary><Text value={t.description}/></details>)}</>;
function ClassDetail({item}:{item:CharacterClass}){
  const classId=item.id as ClassId,optional=classId==="artificer"||classId==="blood-hunter";
  return <article className="rules-detail">
    <h2>{names(item)} <small>({item.name})</small></h2>
    <p>Dado de Vida: d{item.hitDie}</p>{optional&&<p>{classId==="artificer"?"Eberron 2025 · revisão das regras de 2024; Reanimador 2026.":"Matt Mercer · conteúdo parceiro/homebrew de 2020 com errata de 2022. Confirme a adoção com o mestre."} Os benefícios especiais marcados como manuais dependem da mesa.</p>}<h3>Progressão</h3>
    {Array.from({length:20},(_,i)=>i+1).map(level=><details key={level}><summary>Nível {level}</summary>{gainsAt(classId,level,"none").map(g=><p key={g.id}><strong>{g.name}</strong> · {g.summary}</p>)}</details>)}
    {!optional?<><details><summary>Regra integral do SRD (inglês)</summary>
      <dl className="rules-stats">{[["Atributo principal",item.primary],["Testes de resistência",item.saves.join(", ")],["Proficiências",item.proficiencies.join(", ")],["Escolhas",item.choices.join(" ")]].filter(([,v])=>v).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {item.levels.map(row=><p key={row.level}><strong>{row.level}</strong> · Proficiência +{row.proficiency}{row.values.map(([k,v])=>` · ${k}: ${v}`).join("")}</p>)}<Traits items={item.features}/>
      {item.subclasses.map(sub=><section key={sub.name}><h3>Subclasse: {sub.name}</h3><Text value={sub.description}/><Traits items={sub.features}/></section>)}
    </details>
    <small className="rules-attribution">{SRD_52_ATTRIBUTION}</small></>:<p><a href={classId==="artificer"?"https://www.dndbeyond.com/posts/2106-whats-new-with-the-artificer-in-eberron-forge-of":"https://www.dndbeyond.com/classes/357975-blood-hunter"} target="_blank" rel="noreferrer noopener">Referência da classe</a></p>}
  </article>;
}
function FeatDetail({item}:{item:Feat}){
  const automation=featAutomation(item.id);
  return <article className="rules-detail">
    <p className="rules-meta">{FEAT_TYPES[item.type]}{item.repeatable?" · Repetível":""}</p><h2>{names(item)} <small>({item.name})</small></h2>
    {FEATS[item.id]?.[1]&&<p>{FEATS[item.id]![1]}</p>}
    <p><strong>{automation.label}:</strong> {automation.detail}</p>
    {REVIEWED_FEATS.some(f=>f.id===item.id)?<>{item.requires&&<p>Pré-requisito: {item.requires}</p>}<p><a href="https://dnd2024.wikidot.com/feat:all" target="_blank" rel="noreferrer noopener">Referência de regras de 2024</a></p></>:<><details><summary>Regra integral do SRD (inglês)</summary>{item.requires&&<p>Pré-requisito: {item.requires}</p>}<Text value={item.description}/></details><small className="rules-attribution">{SRD_52_ATTRIBUTION}</small></>}
  </article>;
}

type CatalogImport=ReturnType<typeof parseSupplementalImport>;
export type TableFeats={feats:readonly TableFeat[];subclasses?:readonly TableSubclass[];gm:boolean;error:string;save:(feat:TableFeat)=>void;remove:(id:string)=>void;saveSubclass:(sub:TableSubclass)=>void;removeSubclass:(id:string)=>void;importCatalog:(pack:CatalogImport)=>void};
function FeatForm({initial,onSave,onCancel}:{initial?:TableFeat;onSave:(feat:TableFeat)=>void;onCancel:()=>void}){
  const [name,setName]=useState(initial?.name??""),[requires,setRequires]=useState(initial?.requires??""),[text,setText]=useState(initial?.text??"");
  const [category,setCategory]=useState<FeatCategory>(initial?.category??"general"),[level,setLevel]=useState(initial?.level??MIN_LEVEL[category]),[edition,setEdition]=useState(initial?.edition??2024),[source,setSource]=useState(initial?.source??"Criação da mesa"),[lineage,setLineage]=useState(initial?.lineage??""),[sourceUrl,setSourceUrl]=useState(initial?.sourceUrl??""),[referenceOnly,setReferenceOnly]=useState(!!initial?.referenceOnly);
  return <form className="rules-form" onSubmit={e=>{e.preventDefault();if(name.trim()&&text.trim())onSave({id:initial?.id??crypto.randomUUID(),name,requires,text,category,level,edition,source,...(referenceOnly?{referenceOnly:true}:{}),...(lineage?{lineage}:{}),...(sourceUrl?{sourceUrl}:{})});}}>
    <div className="rules-editor-title"><h2>{initial?"Editar talento":"Novo talento"}</h2><button type="button" className="rules-text-button" onClick={onCancel}>Cancelar</button></div>
    <label>Nome<input required maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label>
    <label>Categoria<select value={category} onChange={e=>{const c=e.target.value as FeatCategory;setCategory(c);setLevel(MIN_LEVEL[c]);}}>{FEAT_CATEGORIES.map(c=><option key={c} value={c}>{FEAT_TYPES[c]}</option>)}</select></label>
    <label>Nível mínimo<input required type="number" min={MIN_LEVEL[category]} max={20} value={level} onChange={e=>setLevel(Number(e.target.value))}/></label>
    <label className="rules-check"><input type="checkbox" checked={referenceOnly} onChange={e=>setReferenceOnly(e.target.checked)}/> Somente referência no compêndio (não oferecer no level up)</label>
    <label>Pré-requisito<input maxLength={200} value={requires} onChange={e=>setRequires(e.target.value)}/></label>
    <label>Descrição<textarea required rows={5} maxLength={6000} value={text} onChange={e=>setText(e.target.value)}/></label>
    <label>Edição<input required type="number" min={2014} max={2100} value={edition} onChange={e=>setEdition(Number(e.target.value))}/></label>
    <label>Fonte<input maxLength={240} value={source} onChange={e=>setSource(e.target.value)}/></label>
    <label>Link HTTPS da fonte (opcional)<input type="url" maxLength={300} value={sourceUrl} onChange={e=>setSourceUrl(e.target.value)}/></label>
    <label>Identidade da versão (opcional)<input pattern="[a-zA-Z0-9-]+" maxLength={60} value={lineage} onChange={e=>setLineage(e.target.value)}/></label>
    <p className="muted">Se habilitado, o talento aparecerá no level up quando elegível. Seus efeitos e requisitos adicionais são conferidos pelo mestre.</p>
    <div className="rules-form-actions"><button type="submit" className="rules-primary">Salvar talento</button></div>
  </form>;
}
function SubclassForm({initial,onSave,onCancel}:{initial?:TableSubclass;onSave:(sub:TableSubclass)=>void;onCancel:()=>void}){
  const [classId,setClass]=useState<ClassId>(initial?.classId??"druid"),[name,setName]=useState(initial?.name??""),[edition,setEdition]=useState(initial?.edition??2024),[source,setSource]=useState(initial?.source??"Criação da mesa");
  const [lineage,setLineage]=useState(initial?.lineage??""),[url,setUrl]=useState(initial?.sourceUrl??""),[requires,setRequires]=useState(initial?.requires??""),[summary,setSummary]=useState(initial?.summary??"");
  return <form className="rules-form" onSubmit={e=>{e.preventDefault();onSave({id:initial?.id??crypto.randomUUID(),classId,name,edition,source,...(lineage?{lineage}:{}),...(url?{sourceUrl:url}:{}),requires,summary});}}>
    <div className="rules-editor-title"><h2>{initial?"Editar subclasse":"Nova subclasse"}</h2><button type="button" className="rules-text-button" onClick={onCancel}>Cancelar</button></div>
    <label>Classe<select value={classId} onChange={e=>setClass(e.target.value as ClassId)}>{CLASS_IDS.map(c=><option key={c} value={c}>{CLASS_NAMES[c]}</option>)}</select></label>
    <label>Nome<input required maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label>
    <label>Edição<input required type="number" min={2014} max={2100} value={edition} onChange={e=>setEdition(Number(e.target.value))}/></label>
    <label>Fonte<input required maxLength={240} value={source} onChange={e=>setSource(e.target.value)}/></label>
    <label>Link HTTPS da fonte (opcional)<input type="url" maxLength={300} value={url} onChange={e=>setUrl(e.target.value)}/></label>
    <label>Identidade da versão (opcional)<input pattern="[a-zA-Z0-9-]+" maxLength={60} value={lineage} onChange={e=>setLineage(e.target.value)}/></label>
    <label>Requisitos adicionais<input maxLength={200} value={requires} onChange={e=>setRequires(e.target.value)}/></label>
    <label>Notas próprias (opcional)<textarea rows={4} maxLength={6000} value={summary} onChange={e=>setSummary(e.target.value)}/></label>
    <p className="muted">Subclasses adicionais ficam disponíveis na progressão, mas não concedem regras automatizadas sem revisão.</p>
    <button className="rules-primary" type="submit">Salvar subclasse</button>
  </form>;
}
function ImportCatalog({onImport,onCancel}:{onImport:(pack:CatalogImport)=>void;onCancel:()=>void}){
  const [preview,setPreview]=useState<CatalogImport|null>(null),[error,setError]=useState("");
  return <div className="rules-form"><div className="rules-editor-title"><h2>Importar catálogo suplementar</h2><button className="rules-text-button" onClick={onCancel}>Cancelar</button></div>
    <p>Selecione um JSON com suas opções ou a lista deduplicada de referências. Registros de fonte mais recente substituem os antigos no level up; a aplicação de regras é manual.</p>
    <input type="file" accept=".json,application/json" aria-label="Arquivo de catálogo" onChange={async e=>{const file=e.target.files?.[0];setPreview(null);setError("");if(!file)return;try{if(file.size>1_500_000)throw Error("Arquivo acima de 1,5 MB.");setPreview(parseSupplementalImport(JSON.parse(await file.text())));}catch(err){setError(err instanceof Error?err.message:"Arquivo inválido.");}}}/>
    {error&&<p role="alert">{error}</p>}
    {preview&&<><p>{preview.feats.length} talentos e {preview.subclasses.length} subclasses válidos para importar.</p>{preview.warnings.length>0&&<details><summary>{preview.warnings.length} avisos da importação</summary><ul>{preview.warnings.map((w,i)=><li key={i}>{w}</li>)}</ul></details>}
    <button className="rules-primary" disabled={!preview.feats.length&&!preview.subclasses.length} onClick={()=>onImport(preview)}>Importar opções da mesa</button></>}
  </div>;
}
export function Compendium({table}:{table?:TableFeats}){
  const [editing,setEditing]=useState<TableFeat|null|undefined>(undefined),[subEditing,setSubEditing]=useState<TableSubclass|null|undefined>(undefined),[importing,setImporting]=useState(false);
  const [data,setData]=useState<Options|null>(null),[failed,setFailed]=useState(false);
  const [tab,setTab]=useState<"classes"|"feats"|"subclasses">("classes"),[query,setQuery]=useState(""),[selected,setSelected]=useState("");
  const catalog=useMemo(()=>buildSupplementalCatalog({feats:table?.feats,subclasses:table?.subclasses}),[table?.feats,table?.subclasses]);
  const load=()=>{setFailed(false);void loadOptions2024().then(setData,()=>setFailed(true));};
  useEffect(load,[]);
  const wanted=normalizeSearch(query),matches=(...v:string[])=>normalizeSearch(v.join(" ")).includes(wanted);
  const list:(CharacterClass|Feat)[]=tab==="subclasses"?[]:(tab==="feats"?[...data?.feats??[],...reviewed]:[...data?.classes??[],...supplementalClasses]).filter(x=>matches(x.name,names(x)));
  const mine=tab==="feats"?catalog.feats.filter(x=>matches(x.name,x.source)).sort((a,b)=>Number(a.recordId.startsWith("ref-"))-Number(b.recordId.startsWith("ref-"))):tab==="subclasses"?catalog.subclasses.filter(x=>matches(x.name,x.source,CLASS_NAMES[x.classId])):[];
  const coreSubs=tab==="subclasses"?CLASS_IDS.flatMap(classId=>subclassesFor(classId).map(sub=>({classId,sub,name:subclassText(sub)[0]}))).filter(x=>matches(x.name,CLASS_NAMES[x.classId],x.sub.id)):[];
  const own=mine.find(x=>x.id===selected)??(list.some(x=>x.id===selected)||coreSubs.some(x=>x.sub.id===selected)?undefined:mine[0]);
  const current=own?undefined:list.find(x=>x.id===selected)??list[0],currentSub=own?undefined:coreSubs.find(x=>x.sub.id===selected)??coreSubs[0];
  const rawFeat=own?table?.feats.find(f=>f.id===own.recordId):undefined,rawSub=own?table?.subclasses?.find(f=>f.id===own.recordId):undefined;
  const switchTab=(key:typeof tab)=>{setTab(key);setQuery("");setSelected("");setEditing(undefined);setSubEditing(undefined);setImporting(false);};
  const select=(id:string)=>{setSelected(id);setEditing(undefined);setSubEditing(undefined);setImporting(false);};
  return <section className="rules-catalog">
    <header className="rules-head"><div><h1>Compêndio</h1><p>Classes, talentos e subclasses</p></div>
      <div className="rules-head-actions">{(["classes","subclasses","feats"] as const).map(key=><button key={key} aria-pressed={tab===key} className={tab===key?"rules-primary":undefined} onClick={()=>switchTab(key)}>{key==="classes"?"Classes":key==="subclasses"?"Subclasses":"Talentos"}</button>)}{tab==="feats"&&table?.gm&&<button onClick={()=>{setEditing(null);setImporting(false);}}>+ Novo talento</button>}{tab==="subclasses"&&table?.gm&&<button onClick={()=>{setSubEditing(null);setImporting(false);}}>+ Nova subclasse</button>}{table?.gm&&<button onClick={()=>{setEditing(undefined);setSubEditing(undefined);setImporting(true);}}>Importar JSON</button>}</div></header>
    {table?.error&&<p className="rules-error" role="alert">{table.error}</p>}
    {!data&&<div className="rules-status" role="status">{failed?<>Não foi possível carregar. <button className="rules-text-button" onClick={load}>Tentar de novo</button></>:"Carregando…"}</div>}
    <div className="rules-layout">
      <aside className="rules-side"><label>Buscar<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
        <div className="rules-list">{mine.map(x=><button className="rules-list-item" key={x.id} aria-pressed={own?.id===x.id} onClick={()=>select(x.id)}><span><strong>{x.name}</strong><small>Da mesa · {x.edition} · {"referenceOnly" in x&&x.referenceOnly?"Referência":"Manual"}</small></span></button>)}{list.map(x=><button className="rules-list-item" key={x.id} aria-pressed={current?.id===x.id} onClick={()=>select(x.id)}><span><strong>{names(x)}</strong><small>{x.name}</small></span></button>)}{coreSubs.map(x=><button className="rules-list-item" key={x.sub.id} aria-pressed={currentSub?.sub.id===x.sub.id} onClick={()=>select(x.sub.id)}><span><strong>{x.name}</strong><small>{CLASS_NAMES[x.classId]} · {x.sub.source??"SRD 5.2.1"}</small></span></button>)}</div>
        {data&&list.length===0&&mine.length===0&&coreSubs.length===0&&<p className="rules-empty">Nada encontrado.</p>}
      </aside>
      <main className="rules-main">{importing&&table?<ImportCatalog onCancel={()=>setImporting(false)} onImport={pack=>{table.importCatalog(pack);setImporting(false);switchTab(pack.subclasses.length?"subclasses":"feats");}}/>
        :editing!==undefined&&table?<FeatForm key={editing?.id??"new"} initial={editing??undefined} onCancel={()=>setEditing(undefined)} onSave={feat=>{table.save(feat);setSelected(manualFeatId(feat));setEditing(undefined);}}/>
        :subEditing!==undefined&&table?<SubclassForm key={subEditing?.id??"new"} initial={subEditing??undefined} onCancel={()=>setSubEditing(undefined)} onSave={sub=>{table.saveSubclass(sub);setSelected(manualSubclassId(sub));setSubEditing(undefined);}}/>
        :own?<article className="rules-detail"><p className="rules-meta">Opção da mesa · {own.edition} · Aplicação manual</p><h2>{own.name}</h2><p>{own.source}</p>{own.sourceUrl&&<p><a href={own.sourceUrl} target="_blank" rel="noreferrer noopener">Referência da fonte</a></p>}
          {own.requires&&<p>Pré-requisito: {own.requires}</p>}{rawFeat&&<p className="rules-description">{rawFeat.text}</p>}{rawSub?.summary&&<p className="rules-description">{rawSub.summary}</p>}
          <p className="muted">{"referenceOnly" in own&&own.referenceOnly?"Somente referência: o mestre pode habilitar a seleção após conferir os requisitos especiais.":"Disponível no level up. Os efeitos não são aplicados automaticamente."}</p>
          {table?.gm&&<p>{rawFeat&&<><button onClick={()=>setEditing(rawFeat)}>Editar</button> <button onClick={()=>{if(confirm(`Apagar "${own.name}" da mesa?`))table.remove(rawFeat.id);}}>Apagar da mesa</button></>}{rawSub&&<><button onClick={()=>setSubEditing(rawSub)}>Editar</button> <button onClick={()=>{if(confirm(`Apagar "${own.name}" da mesa?`))table.removeSubclass(rawSub.id);}}>Apagar da mesa</button></>}</p>}</article>
        :current&&("levels" in current?<ClassDetail key={current.id} item={current}/>:<FeatDetail key={current.id} item={current}/>)||currentSub&&<article className="rules-detail"><p>{CLASS_NAMES[currentSub.classId]} · {currentSub.sub.source??"SRD 5.2.1"}</p><h2>{currentSub.name}</h2><p>{subclassText(currentSub.sub)[1]}</p>{Array.from({length:20},(_,i)=>i+1).flatMap(n=>gainsAt(currentSub.classId,n,currentSub.sub.id).filter(g=>!gainsAt(currentSub.classId,n,"none").some(b=>b.id===g.id)).map(g=><p key={g.id}><strong>Nível {n} · {g.name}</strong> · {g.summary}</p>))}</article>}</main>
    </div>
  </section>;
}
