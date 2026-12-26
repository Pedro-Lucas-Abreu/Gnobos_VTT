import {useEffect,useMemo,useRef,useState} from "react";
import type {FormEvent} from "react";
import {ABILITIES,CLASSES,SCHOOLS,SRD_51_ATTRIBUTION,blankDraft,createHomebrew,filterSpells,sourceLabel,validateSpell} from "../../../../../packages/rules/src/spells.ts";
import type {Spell,SpellDraft,SpellFilters,SpellClass,School,Edition,Ability} from "../../../../../packages/rules/src/spells.ts";
import {getOfflineCatalog,loadSrdCatalog,searchSrdSpells} from "../../../../../packages/rules/src/open5e.ts";
import type {CacheStorage,CatalogResult} from "../../../../../packages/rules/src/open5e.ts";
import "./rules.css";

const HOME_KEY="gnobos-rules:homebrew:v1";
const VISUAL_LABELS={none:"Sem efeito",projectile:"Projétil",beam:"Raio",circle:"Círculo",burst:"Explosão"} as const;
const memoryStorage=():CacheStorage|undefined=>{try{return window.localStorage;}catch{return undefined;}};
function readHome(storage:CacheStorage|undefined):Spell[]{
  try{
    const raw=storage?.getItem(HOME_KEY);
    if(!raw||raw.length>3_000_000) return [];
    const parsed:unknown=JSON.parse(raw);
    if(!Array.isArray(parsed)||parsed.length>150) return [];
    const spells=parsed.map(validateSpell);
    if(spells.some(s=>s.source.kind!=="homebrew")||new Set(spells.map(s=>s.id)).size!==spells.length)return [];
    return spells;
  }catch{return [];}
}
const getDraft=(spell:Spell):SpellDraft=>{
  const {source:_,id:__,schemaVersion:___,...draft}=spell;return draft;
};
const levelLabel=(n:number)=>n===0?"Truque":`Nível ${n}`;

function EffectPreview({visual}:{visual:SpellDraft["visual"]}){
  return <div className="rules-effect" style={{color:visual.color}} aria-label={`Prévia visual: ${VISUAL_LABELS[visual.kind]}`}>
    {visual.kind==="none"?<span className="rules-effect-none">· · ·</span>:<span className={`rules-effect-shape rules-effect-${visual.kind}`} />}
    <small>{VISUAL_LABELS[visual.kind]}</small>
  </div>;
}
function SpellEditor({initial,onSave,onCancel}:{initial:Spell|null;onSave:(draft:SpellDraft)=>void;onCancel:()=>void}){
  const [draft,setDraft]=useState<SpellDraft>(()=>initial?getDraft(initial):blankDraft());
  const [aliases,setAliases]=useState(draft.aliases.join(", "));
  const [error,setError]=useState("");
  const set=<K extends keyof SpellDraft>(k:K,v:SpellDraft[K])=>setDraft(d=>({...d,[k]:v}));
  const submit=(event:FormEvent)=>{event.preventDefault();try{
    onSave({...draft,aliases:aliases.split(",").map(s=>s.trim()).filter(Boolean)});
  }catch(e){setError(e instanceof Error?e.message:"Magia inválida.");}};
  const field=(name:"name"|"range"|"castingTime"|"area"|"target"|"duration"|"components",label:string,max=160)=><label>{label}<input required={["name","range","castingTime","duration"].includes(name)} value={draft[name]} onChange={e=>set(name,e.target.value)} maxLength={max}/></label>;
  return <form className="rules-form" onSubmit={submit}>
    <div className="rules-editor-title"><div><h2>{initial?"Editar magia":"Nova magia"}</h2><p>Homebrew local · resolução pelo mestre</p></div><button type="button" className="rules-text-button" onClick={onCancel}>Cancelar</button></div>
    <div className="rules-form-grid">
      {field("name","Nome",120)}
      <label>Nomes alternativos (PT/EN)<input value={aliases} onChange={e=>setAliases(e.target.value)} placeholder="Separar por vírgulas" maxLength={1450}/></label>
      <label>Edição<select aria-label="Edição" value={draft.edition} onChange={e=>set("edition",e.target.value as Edition)}><option value="5e-2014">5e · 2014</option><option value="5e-2024">5e · 2024</option></select></label>
      <label>Nível<select aria-label="Nível" value={draft.level} onChange={e=>set("level",Number(e.target.value))}>{Array.from({length:10},(_,n)=><option key={n} value={n}>{levelLabel(n)}</option>)}</select></label>
      <label>Escola<select aria-label="Escola" value={draft.school} onChange={e=>set("school",e.target.value as School)}>{Object.entries(SCHOOLS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      {field("castingTime","Tempo de conjuração")}
      {field("range","Alcance")}{field("area","Área")}{field("target","Alvo")}{field("duration","Duração")}{field("components","Componentes",1000)}
    </div>
    <fieldset><legend>Classes</legend><div className="rules-checks">{Object.entries(CLASSES).map(([k,v])=><label key={k}><input type="checkbox" checked={draft.classes.includes(k as SpellClass)} onChange={e=>set("classes",e.target.checked?[...draft.classes,k as SpellClass]:draft.classes.filter(c=>c!==k))}/>{v}</label>)}</div></fieldset>
    <div className="rules-checks"><label><input type="checkbox" checked={draft.concentration} onChange={e=>set("concentration",e.target.checked)}/>Concentração</label><label><input type="checkbox" checked={draft.ritual} onChange={e=>set("ritual",e.target.checked)}/>Ritual</label></div>
    <fieldset><legend>Resolução</legend><div className="rules-form-grid">
      <label>Tipo<select aria-label="Tipo" value={draft.resolution.kind} onChange={e=>{const kind=e.target.value as SpellDraft["resolution"]["kind"];set("resolution",{...draft.resolution,kind,ability:kind==="save"?"dexterity":null});}}><option value="manual">Manual</option><option value="attack">Ataque</option><option value="save">Teste de resistência</option></select></label>
      {draft.resolution.kind==="save"&&<label>Atributo<select aria-label="Atributo" value={draft.resolution.ability??"dexterity"} onChange={e=>set("resolution",{...draft.resolution,ability:e.target.value as Ability})}>{Object.entries(ABILITIES).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>}
      <label>Dano<input value={draft.resolution.damage} maxLength={160} onChange={e=>set("resolution",{...draft.resolution,damage:e.target.value})} placeholder="Ex.: 2d6 fogo"/></label>
      <label>Cura<input value={draft.resolution.healing} maxLength={160} onChange={e=>set("resolution",{...draft.resolution,healing:e.target.value})} placeholder="Ex.: 1d8"/></label>
    </div></fieldset>
    <label>Descrição<textarea value={draft.description} onChange={e=>set("description",e.target.value)} rows={4} maxLength={18000} required/></label>
    <label>Em níveis superiores<textarea value={draft.upcast} onChange={e=>set("upcast",e.target.value)} rows={2} maxLength={6000}/></label>
    <fieldset><legend>Efeito visual (cosmético)</legend><div className="rules-visual-form">
      <label>Forma<select aria-label="Forma" value={draft.visual.kind} onChange={e=>set("visual",{...draft.visual,kind:e.target.value as SpellDraft["visual"]["kind"]})}>{Object.entries(VISUAL_LABELS).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
      <label>Cor<input value={draft.visual.color} type="color" onChange={e=>set("visual",{...draft.visual,color:e.target.value})}/></label><EffectPreview visual={draft.visual}/>
    </div></fieldset>
    {error&&<p role="alert" className="rules-error">{error}</p>}
    <div className="rules-form-actions"><button type="submit" className="rules-primary">Salvar magia</button></div>
  </form>;
}

export function SpellDetail({spell,onEdit,children}:{spell:Spell;onEdit?:()=>void;children?:React.ReactNode}){
  const {resolution:r}=spell;
  return <article className="rules-detail">
    <div className="rules-detail-title"><div><p className="rules-meta">{levelLabel(spell.level)} · {SCHOOLS[spell.school]} · {spell.edition==="5e-2014"?"2014":"2024"}</p><h2>{spell.name}</h2><p>{spell.aliases.join(" / ")}</p></div><EffectPreview visual={spell.visual}/></div>
    <div className="rules-source">{sourceLabel(spell.source)}{spell.source.kind==="homebrew"&&onEdit&&<button onClick={onEdit}>Editar</button>}</div>
    <dl className="rules-stats">{[
      ["Conjuração",spell.castingTime],["Alcance",spell.range],["Duração",spell.duration],
      ["Área",spell.area],["Alvo",spell.target],["Componentes",spell.components],
      ["Classes",spell.classes.map(x=>CLASSES[x]).join(", ")],
      ["Resolução",r.kind==="save"&&r.ability?`Teste · ${ABILITIES[r.ability]}`:r.kind==="attack"?"Ataque":"Manual"],
      ["Dano",r.damage],["Cura",r.healing],
    ].filter(([,v])=>v).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    {children}<div className="rules-checks">{spell.concentration&&<span className="rules-meta-pill">Concentração</span>}{spell.ritual&&<span className="rules-meta-pill">Ritual</span>}</div>
    <h3>Descrição</h3><p className="rules-description">{spell.description}</p>
    {spell.upcast&&<><h3>Em níveis superiores</h3><p className="rules-description">{spell.upcast}</p></>}
    {spell.source.kind==="srd"&&<small className="rules-attribution">{SRD_51_ATTRIBUTION}{spell.source.provider==="local-snapshot"?" Adaptação resumida em português.":" Recuperado pelo Open5e V2."}</small>}
  </article>;
}

/** Local prototype. CORE must supply campaign persistence and server authorization before multiplayer. */
export function SpellCatalog({onPick,isPicked,onCast}:{onPick?:(spell:Spell)=>void;isPicked?:(spell:Spell)=>boolean;onCast?:(spell:Spell)=>void}={}){
  const storage=useMemo(memoryStorage,[]);
  const [catalog,setCatalog]=useState<CatalogResult>(()=>getOfflineCatalog(storage)),[home,setHome]=useState(()=>readHome(storage));
  const [filters,setFilters]=useState<SpellFilters>({}),[selected,setSelected]=useState<string|null>(null);
  const [editing,setEditing]=useState<Spell|null|undefined>(undefined),[refreshing,setRefreshing]=useState(false);
  const [notice,setNotice]=useState(""),[lookup,setLookup]=useState<Spell[]>([]);
  const aborter=useRef<AbortController|null>(null);
  useEffect(()=>()=>aborter.current?.abort(),[]);
  const filtered=useMemo(()=>filterSpells([...new Map([...catalog.spells,...lookup,...home].map(s=>[s.id,s])).values()],filters),[catalog.spells,lookup,home,filters]);
  const current=filtered.find(s=>s.id===selected)??filtered[0];
  const setFilter=<K extends keyof SpellFilters>(key:K,value:SpellFilters[K])=>{setFilters(f=>({...f,[key]:value}));setEditing(undefined);};
  const refresh=async()=>{
    setRefreshing(true);setNotice("");const controller=new AbortController();aborter.current=controller;
    const result=await loadSrdCatalog({storage,force:true,signal:controller.signal});
    if(!controller.signal.aborted){setCatalog(result);setRefreshing(false);}
  };
  const searchOnline=async()=>{
    const query=filters.query?.trim()??"";
    setRefreshing(true);setNotice("");
    const controller=new AbortController();aborter.current=controller;
    try{
      const result=await searchSrdSpells(query,{signal:controller.signal});
      if(!controller.signal.aborted){setLookup(result);setNotice(result.length?result.length+" resultado(s) Open5e · refine a busca se necessário.":"Nenhuma magia encontrada no Open5e.");}
    }catch(e){if(!controller.signal.aborted)setNotice("Busca online indisponível. O catálogo local continua acessível.");}
    finally{if(!controller.signal.aborted)setRefreshing(false);}
  };
  const save=(draft:SpellDraft)=>{
    const before=editing??null,spell=createHomebrew(draft,before?before.id.slice("homebrew:".length):crypto.randomUUID());
    if(!before&&home.length>=150)throw new Error("Limite de 150 magias locais.");
    const next=before?home.map(s=>s.id===before.id?spell:s):[...home,spell];
    let saved=false;
    try{if(storage){storage.setItem(HOME_KEY,JSON.stringify(next));saved=true;}}catch{/* local preview still works */}
    setHome(next);setEditing(undefined);setFilters({source:"homebrew"});setSelected(spell.id);
    setNotice(saved?"Magia salva neste navegador.":"Magia salva apenas nesta sessão; armazenamento indisponível.");
  };
  return <section className="rules-catalog">
    <header className="rules-head"><div><h1>Grimório</h1><p>Catálogo de magias e criação livre</p></div><div className="rules-head-actions"><button onClick={()=>void refresh()} disabled={refreshing}>{refreshing?"Consultando…":"Atualizar SRD 5.1"}</button><button className="rules-primary" onClick={()=>{setEditing(null);setNotice("");}}>+ Nova magia</button></div></header>
    <div className="rules-status" role="status">{notice||catalog.message} <span>{catalog.mode==="online"?"Online":catalog.mode==="cache"?"Cache":"Offline"}</span></div>
    <div className="rules-layout">
      <aside className="rules-side">
        <label>Buscar magia<input type="search" placeholder="Nome em português ou inglês" value={filters.query??""} onChange={e=>setFilter("query",e.target.value)}/></label>
        <button className="rules-text-button" disabled={refreshing||(filters.query?.trim().length??0)<2||(filters.query?.length??0)>120} onClick={()=>void searchOnline()}>Buscar no Open5e</button><div className="rules-filter-grid">
          <label>Nível<select aria-label="Nível" value={filters.level??""} onChange={e=>setFilter("level",e.target.value===""?undefined:Number(e.target.value))}><option value="">Todos</option>{Array.from({length:10},(_,i)=><option key={i} value={i}>{levelLabel(i)}</option>)}</select></label>
          <label>Classe<select aria-label="Classe" value={filters.spellClass??""} onChange={e=>setFilter("spellClass",(e.target.value||undefined) as SpellClass|undefined)}><option value="">Todas</option>{Object.entries(CLASSES).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
          <label>Escola<select aria-label="Escola" value={filters.school??""} onChange={e=>setFilter("school",(e.target.value||undefined) as School|undefined)}><option value="">Todas</option>{Object.entries(SCHOOLS).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
          <label>Edição<select aria-label="Edição" value={filters.edition??""} onChange={e=>setFilter("edition",(e.target.value||undefined) as Edition|undefined)}><option value="">Todas</option><option value="5e-2014">2014</option><option value="5e-2024">2024</option></select></label>
          <label>Origem<select aria-label="Origem" value={filters.source??""} onChange={e=>setFilter("source",(e.target.value||undefined) as Spell["source"]["kind"]|undefined)}><option value="">Todas</option><option value="srd">SRD 5.1</option><option value="homebrew">Homebrew</option><option value="fixture">Exemplo</option></select></label>
        </div>
        <div className="rules-checks"><label><input type="checkbox" checked={filters.concentration===true} onChange={e=>setFilter("concentration",e.target.checked?true:undefined)}/>Concentração</label><label><input type="checkbox" checked={filters.ritual===true} onChange={e=>setFilter("ritual",e.target.checked?true:undefined)}/>Ritual</label></div>
        <div className="rules-list-head"><span>{filtered.length} magia(s)</span><button className="rules-text-button" onClick={()=>{setFilters({});setEditing(undefined);}}>Limpar filtros</button></div>
        <div className="rules-list">{filtered.map(spell=><button className="rules-list-item" key={spell.id} aria-pressed={current?.id===spell.id&&editing===undefined} onClick={()=>{setSelected(spell.id);setEditing(undefined);}}>
          <span className="rules-level">{spell.level===0?"T":spell.level}</span><span><strong>{spell.name}</strong><small>{SCHOOLS[spell.school]} · {sourceLabel(spell.source)}</small></span>
        </button>)}</div>
        {filtered.length===0&&<p className="rules-empty">Nenhuma magia encontrada.</p>}
      </aside>
      <main className="rules-main">{editing!==undefined?<SpellEditor key={editing?.id??"new"} initial={editing} onSave={save} onCancel={()=>setEditing(undefined)}/>:current?<SpellDetail spell={current} onEdit={()=>setEditing(current)}>{onCast&&<p><button type="button" className="rules-primary" onClick={()=>onCast(current)}>Conjurar na mesa</button></p>}{onPick&&<button className="rules-primary" disabled={isPicked?.(current)} onClick={()=>onPick(current)}>{isPicked?.(current)?"No grimório":"+ Adicionar ao grimório"}</button>}</SpellDetail>:<p className="rules-empty">Ajuste os filtros ou crie uma magia.</p>}</main>
    </div>
  </section>;
}
