import {useEffect,useMemo,useRef,useState} from "react";
import type {FormEvent} from "react";
import {ABILITIES,CLASSES,SCHOOLS,spellRecordKey,SRD_51_ATTRIBUTION,SRD_52_ATTRIBUTION,blankDraft,createHomebrew,filterSpells,sourceLabel,validateSpell,parseHomebrewImport,mergeHomebrewSpells} from "../../../../../packages/rules/src/spells.ts";
import type {Spell,SpellDraft,SpellFilters,SpellClass,School,Edition,Ability} from "../../../../../packages/rules/src/spells.ts";
import {loadSpellCatalog2024} from "../../../../../packages/rules/src/srd2024.ts";
import type {CacheStorage} from "../../../../../packages/rules/src/open5e.ts";
import type {ClassId,Sheet} from "@gnobos/protocol";
import {CLASS_NAMES,MAX_CUSTOM_SPELLS} from "@gnobos/protocol";
import {spellPt,formatSpellTime,formatSpellRange,formatSpellArea,formatSpellDamage,spellUpcastPt} from "../../../../../packages/rules/src/spell-pt.ts";
import {spellMaterialPt} from "../../../../../packages/rules/src/spell-materials-pt.ts";
import {resolveSpellComponents,componentSummary,materialGuidance} from "../../../../../packages/rules/src/spell-components.ts";
import {personalSpells,personalStatus,isReady} from "./spellbook/personal.ts";
import "./rules.css";

const HOME_KEY="gnobos-rules:homebrew:v1";
const HOME_SIZE_LIMIT=3_000_000;
const VISUAL_LABELS={none:"Sem efeito",projectile:"Projétil",beam:"Raio",circle:"Círculo",burst:"Explosão"} as const;
const memoryStorage=():CacheStorage|undefined=>{try{return window.localStorage;}catch{return undefined;}};
function readHome(storage:CacheStorage|undefined):Spell[]{
  try{
    const raw=storage?.getItem(HOME_KEY);
    if(!raw||raw.length>HOME_SIZE_LIMIT) return [];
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
  const {resolution:r}=spell, localized=spellPt(spell), components=resolveSpellComponents(spell);
  const material=spellMaterialPt(spell)??components.materialText;
  const upcast=spellUpcastPt(spell);
  const aliases=spell.aliases.filter(x=>x!==localized.name);
  if(localized.name!==spell.name)aliases.unshift(spell.name);
  return <article className="rules-detail">
    <div className="rules-detail-title"><div><p className="rules-meta">{levelLabel(spell.level)} · {SCHOOLS[spell.school]} · {spell.edition==="5e-2014"?"2014":"2024"}</p><h2>{localized.name}</h2>{aliases.length>0&&<p>{[...new Set(aliases)].join(" / ")}</p>}</div><EffectPreview visual={spell.visual}/></div>
    <div className="rules-source">{sourceLabel(spell.source)}{spell.source.kind==="homebrew"&&onEdit&&<button onClick={onEdit}>Editar</button>}</div>
    <dl className="rules-stats">{[
      ["Conjuração",formatSpellTime(spell.castingTime)],["Alcance",formatSpellRange(spell.range)],["Duração",formatSpellTime(spell.duration)],
      ["Área",formatSpellArea(spell.area)],["Alvo",spell.target],["Componentes",componentSummary(components)],
      ["Classes",spell.classes.map(x=>CLASSES[x]).join(", ")],
      ["Resolução",r.kind==="save"&&r.ability?`Teste · ${ABILITIES[r.ability]}`:r.kind==="attack"?"Ataque":"Manual"],
      [spell.source.kind==="srd"?"Dano indicado na fonte":"Dano",formatSpellDamage(r.damage)],["Cura",r.healing],
    ].filter(([,v])=>v).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    {(components.material||components.unknown)&&<section className="rules-materials">
      <h3>Materiais e requisitos</h3>{material&&<p>{material}</p>}
      {materialGuidance(components).map((line,i)=><p key={i}>{line}</p>)}
      {components.unknown&&<p>Componentes não verificados; confirme com o mestre.</p>}
      <small>Falta de componente gera aviso. A mesa pode permitir exceções; o débito de materiais não é obrigatório.</small>
    </section>}
    {children}<div className="rules-checks">{spell.concentration&&<span className="rules-meta-pill">Concentração</span>}{spell.ritual&&<span className="rules-meta-pill">Ritual</span>}</div>
    {localized.summary?<><h3>O que faz</h3><p className="rules-description">{localized.summary}</p>
      {upcast&&<><h3>Em níveis superiores</h3><p>{upcast}</p></>}
      <small>Resumo em português, não uma tradução oficial. Consulte a regra integral para dados e condições exatas.</small>
      {spell.source.kind==="srd" && <details className="rules-reference"><summary>Referência completa do SRD (inglês)</summary><p lang="en" className="rules-description">{spell.description}</p>
        {spell.upcast&&<><h3>Em níveis superiores</h3><p lang="en" className="rules-description">{spell.upcast}</p></>}
      </details>}</>:<><h3>Descrição</h3><p className="rules-description">{spell.description}</p>
        {spell.upcast&&<><h3>Em níveis superiores</h3><p className="rules-description">{spell.upcast}</p></>}
      </>}
    {spell.source.kind==="srd"&&<small className="rules-attribution">{spell.source.document==="srd-2024"?SRD_52_ATTRIBUTION:SRD_51_ATTRIBUTION}</small>}
  </article>;
}

/** Local prototype. CORE must supply campaign persistence and server authorization before multiplayer. */
/** The table's shared spells. Only the master may write them. */
export type TableSpells={spells:readonly unknown[];gm:boolean;error:string;save:(spells:Spell[])=>void;remove:(id:string)=>void};
export function SpellCatalog({onPick,isPicked,onCast,initialClass,table,sheet}:{table?:TableSpells;sheet?:Sheet|null;initialClass?:SpellClass;onPick?:(spell:Spell)=>void;isPicked?:(spell:Spell)=>boolean;onCast?:(spell:Spell)=>void}={}){
  const storage=useMemo(memoryStorage,[]);
  const [catalog,setCatalog]=useState<Spell[]|null>(null),[failed,setFailed]=useState(false),[home,setHome]=useState(()=>readHome(storage));
  const [filters,setFilters]=useState<SpellFilters>(initialClass?{spellClass:initialClass}:{}),[selected,setSelected]=useState<string|null>(null);
  const [scope,setScope]=useState<"personal"|"catalog">();
  const [personalClass,setPersonalClass]=useState<ClassId|"">("");
  const [readyOnly,setReadyOnly]=useState(false);
  const personal=useMemo(()=>personalSpells(sheet),[sheet]);
  const myGrimoire=!!sheet?.hero&&(scope??"personal")==="personal";
  const ownedClasses=useMemo(()=>[...new Set([...personal.values()].flatMap(origins=>origins.flatMap(o=>o.classId?[o.classId]:[])))],[personal]);
  const origins=(spell:Spell)=>personal.get(spellRecordKey(spell))??[];
  const [editing,setEditing]=useState<Spell|null|undefined>(undefined);
  const [notice,setNotice]=useState("");
  const [importing,setImporting]=useState<Spell[]|null>(null);
  const importInput=useRef<HTMLInputElement>(null);
  const download=(data:Spell[],filename:string)=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
    const anchor=document.createElement("a");anchor.href=url;anchor.download=filename;
    document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  async function previewImport(file:File){
    setNotice("");setImporting(null);
    try{
      if(file.size>6_000_000)throw Error("Arquivo de magias grande demais.");
      const entries=parseHomebrewImport(await file.text(),MAX_CUSTOM_SPELLS);
      const result=mergeHomebrewSpells(table?.gm?shared:home,entries);
      if(result.length>MAX_CUSTOM_SPELLS)throw Error(`Limite de ${MAX_CUSTOM_SPELLS} magias próprias.`);
      if(!table?.gm&&JSON.stringify(result).length>HOME_SIZE_LIMIT)throw Error("Catálogo local grande demais. Encurte as descrições.");
      setImporting(entries);
    }catch(error){setNotice(error instanceof Error?error.message:"Não foi possível importar.");}
  }
  function confirmImport(){
    if(!importing)return;
    const entries=importing;
    if(table?.gm){table.save(entries);setNotice("Importação enviada para validação da mesa.");}
    else {
      const next=mergeHomebrewSpells(home,entries);
      if(next.length>MAX_CUSTOM_SPELLS){setNotice("Limite de magias próprias excedido.");return;}
      if(JSON.stringify(next).length>HOME_SIZE_LIMIT){setNotice("Catálogo local grande demais. Encurte as descrições.");return;}
      setNotice(writeHome(next)?"Magias importadas neste navegador.":"Magias importadas apenas nesta sessão.");
    }
    setImporting(null);setEditing(undefined);setScope("catalog");setFilters({source:"homebrew"});setSelected(null);
  }
  const load=()=>{setFailed(false);void loadSpellCatalog2024().then(setCatalog,()=>setFailed(true));};
  useEffect(load,[]);
  const shared=useMemo(()=>(table?.spells??[]).flatMap(value=>{try{return [validateSpell(value)];}catch{return [];}}),[table?.spells]);
  const isShared=(id:string)=>shared.some(s=>s.id===id);
  const own=home.filter(s=>!isShared(s.id));
  const filtered=useMemo(()=>{
    const official=(catalog??[]).map(spell=>spellRecordKey(spell)==="chain-lightning"&&!spell.aliases.includes("Relâmpago em Cadeia")?{...spell,aliases:[...spell.aliases,"Relâmpago em Cadeia"]}:spell);
    const all=[...official,...shared,...home.filter(s=>!shared.some(q=>q.id===s.id))];
    const pool=myGrimoire?all.filter(s=>{
      const entries=(personal.get(spellRecordKey(s))??[]).filter(o=>!personalClass||o.classId===personalClass);
      return entries.length>0&&(!readyOnly||isReady(entries));
    }):all;
    return filterSpells(pool,myGrimoire?{...filters,spellClass:undefined}:filters);
  },[catalog,shared,home,filters,myGrimoire,personal,personalClass,readyOnly]);
  const writeHome=(next:Spell[])=>{setHome(next);try{if(!storage)return false;storage.setItem(HOME_KEY,JSON.stringify(next));return true;}catch{return false;}};
  const current=filtered.find(s=>s.id===selected)??filtered[0];
  const setFilter=<K extends keyof SpellFilters>(key:K,value:SpellFilters[K])=>{setFilters(f=>({...f,[key]:value}));setEditing(undefined);};
  const save=(draft:SpellDraft)=>{
    const before=editing??null,spell=createHomebrew(draft,before?before.id.slice("homebrew:".length):crypto.randomUUID());
    setEditing(undefined);setScope("catalog");setFilters({source:"homebrew"});setSelected(spell.id);
    // The master's spells live in the table, so everyone sees them and the backup carries them.
    if(table?.gm){table.save([spell]);setNotice("Magia enviada para a mesa.");return;}
    if(!before&&home.length>=150)throw new Error("Limite de 150 magias locais.");
    const next=mergeHomebrewSpells(home,[spell]);
    if(JSON.stringify(next).length>HOME_SIZE_LIMIT)throw Error("Catálogo local grande demais. Encurte as descrições.");
    const saved=writeHome(next);
    setNotice(saved?"Magia salva neste navegador.":"Magia salva apenas nesta sessão; armazenamento indisponível.");
  };
  return <section className="rules-catalog">
    <header className="rules-head"><div><h1>Grimório</h1><p>{myGrimoire?"Magias registradas na ficha do personagem":"Catálogo de magias e criação livre"}</p></div><div className="rules-head-actions">{table?.gm&&own.length>0&&<button onClick={()=>{table.save(own);setNotice("Enviando suas magias para a mesa.");}}>Compartilhar com a mesa ({own.length})</button>}<button type="button" onClick={()=>importInput.current?.click()}>Importar JSON</button>
      <input ref={importInput} type="file" accept=".json,application/json" hidden onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void previewImport(file);}}/>
      <button type="button" onClick={()=>download([createHomebrew({...blankDraft(),edition:"5e-2024",name:"Brilho do viajante",description:"Cria uma pequena luz decorativa. O efeito é adjudicado pelo mestre.",classes:["wizard"]},"brilho-viajante")],"modelo-magias-gnobos.json")}>Modelo JSON</button>
      {(shared.length>0||home.length>0)&&<button type="button" onClick={()=>download(mergeHomebrewSpells(home,shared),"magias-proprias-gnobos.json")}>Exportar próprias</button>}
      <button className="rules-primary" onClick={()=>{setScope("catalog");setEditing(null);setNotice("");}}>+ Nova magia</button></div></header>
    <div className="rules-status" role="status">{table?.error||notice||(failed?"Não foi possível carregar o catálogo.":catalog?`${catalog.length} magias · edição 2024 · nomes e resumos em português.`:"Carregando magias…")} {failed&&<button className="rules-text-button" onClick={load}>Tentar de novo</button>}</div>
    {importing&&<section className="rules-import-preview" aria-label="Revisar importação">
      <h2>Importar {importing.length} magia(s) própria(s)</h2>
      <p>Destino: {table?.gm?"catálogo compartilhado da mesa":"este navegador"}. Use apenas material original ou autorizado. Registros de mesmo ID conservam a edição mais recente; registros da mesma edição são atualizados.</p>
      <p className="muted">Estas magias ficam no catálogo; a seleção automatizada de classe e o gasto de recursos não são concedidos pela importação.</p>
      <ul>{importing.slice(0,8).map(s=><li key={s.id}>{s.name} · {s.edition==="5e-2024"?"2024":"2014"} · {levelLabel(s.level)}</li>)}</ul>
      {importing.length>8&&<p>Mais {importing.length-8} magia(s).</p>}
      <div className="rules-head-actions"><button type="button" className="rules-primary" onClick={confirmImport}>Confirmar importação</button><button type="button" onClick={()=>setImporting(null)}>Cancelar</button></div>
    </section>}
    <div className="rules-layout">
      <aside className="rules-side">
        {!!sheet?.hero&&<nav className="rules-scope" aria-label="Seções do grimório">
          <button aria-pressed={myGrimoire} onClick={()=>{setScope("personal");setSelected(null);setEditing(undefined);}}>Minhas magias ({personal.size})</button>
          <button aria-pressed={!myGrimoire} onClick={()=>{setScope("catalog");setSelected(null);setEditing(undefined);}}>Catálogo completo</button>
        </nav>}
        <label>Buscar magia<input type="search" placeholder="Nome em português ou inglês" value={filters.query??""} onChange={e=>setFilter("query",e.target.value)}/></label>
        <div className="rules-filter-grid">
          <label>Nível<select aria-label="Nível" value={filters.level??""} onChange={e=>setFilter("level",e.target.value===""?undefined:Number(e.target.value))}><option value="">Todos</option>{Array.from({length:10},(_,i)=><option key={i} value={i}>{levelLabel(i)}</option>)}</select></label>
          {myGrimoire?<label>Classe de origem<select aria-label="Classe de origem" value={personalClass} onChange={e=>{setPersonalClass(e.target.value as ClassId|"");setSelected(null);}}><option value="">Todas / origens extras</option>{ownedClasses.map(id=><option key={id} value={id}>{CLASS_NAMES[id]}</option>)}</select></label>
          :<label>Classe<select aria-label="Classe" value={filters.spellClass??""} onChange={e=>setFilter("spellClass",(e.target.value||undefined) as SpellClass|undefined)}><option value="">Todas</option>{Object.entries(CLASSES).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>}
          <label>Escola<select aria-label="Escola" value={filters.school??""} onChange={e=>setFilter("school",(e.target.value||undefined) as School|undefined)}><option value="">Todas</option>{Object.entries(SCHOOLS).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
          <label>Edição<select aria-label="Edição" value={filters.edition??""} onChange={e=>setFilter("edition",(e.target.value||undefined) as Edition|undefined)}><option value="">Todas</option><option value="5e-2014">2014</option><option value="5e-2024">2024</option></select></label>
          <label>Origem<select aria-label="Origem" value={filters.source??""} onChange={e=>setFilter("source",(e.target.value||undefined) as Spell["source"]["kind"]|undefined)}><option value="">Todas</option><option value="srd">SRD</option><option value="supplement">Complementares</option><option value="homebrew">Homebrew</option><option value="fixture">Exemplo</option></select></label>
        </div>
        <div className="rules-checks">{myGrimoire&&<label><input type="checkbox" checked={readyOnly} onChange={e=>setReadyOnly(e.target.checked)}/>Só preparadas, truques e concedidas</label>}<label><input type="checkbox" checked={filters.concentration===true} onChange={e=>setFilter("concentration",e.target.checked?true:undefined)}/>Concentração</label><label><input type="checkbox" checked={filters.ritual===true} onChange={e=>setFilter("ritual",e.target.checked?true:undefined)}/>Ritual</label></div>
        <div className="rules-list-head"><span>{filtered.length} magia(s)</span><button className="rules-text-button" onClick={()=>{setFilters({});setPersonalClass("");setReadyOnly(false);setEditing(undefined);}}>Limpar filtros</button></div>
        <div className="rules-list">{filtered.map(spell=>{const display=spellPt(spell).name;const owned=origins(spell);return <button className="rules-list-item" key={spell.id} aria-pressed={current?.id===spell.id&&editing===undefined} onClick={()=>{setSelected(spell.id);setEditing(undefined);}}>
          <span className="rules-level">{spell.level===0?"T":spell.level}</span><span><strong>{display}</strong><small>{display!==spell.name?`${spell.name} · `:""}{SCHOOLS[spell.school]} · {sourceLabel(spell.source)}</small>
            {owned.length>0&&<small className="rules-known">{owned.map(personalStatus).join(" · ")}</small>}</span>
        </button>;})}</div>
        {filtered.length===0&&<p className="rules-empty">{myGrimoire&&personal.size===0?"Nenhuma magia registrada. Aprenda magias na criação ou evolução do personagem.":"Nenhuma magia encontrada."}</p>}
      </aside>
      <main className="rules-main">{editing!==undefined?<SpellEditor key={editing?.id??"new"} initial={editing} onSave={save} onCancel={()=>setEditing(undefined)}/>:current?<SpellDetail spell={current} onEdit={!isShared(current.id)||table?.gm?()=>setEditing(current):undefined}>{table?.gm&&isShared(current.id)&&<p><button type="button" onClick={()=>{if(confirm(`Apagar "${current.name}" da mesa?`)){writeHome(home.filter(s=>s.id!==current.id));table.remove(current.id);}}}>Apagar da mesa</button></p>}{sheet?.hero&&<div className="rules-known-detail"><strong>{origins(current).length?"Origens na ficha":"Não registrada na ficha"}</strong>{origins(current).map((o,i)=><small key={i}>{personalStatus(o)}</small>)}
        {!isReady(origins(current))&&<small>Esta magia não está preparada/concedida. O efeito manual continua disponível para adjudicação.</small>}</div>}
      {onCast&&<p><button type="button" className="rules-primary" onClick={()=>onCast(current)}>{!sheet?.hero||isReady(origins(current))?"Conjurar na mesa":"Conjurar na mesa · manual"}</button></p>}{onPick&&<button className="rules-primary" disabled={isPicked?.(current)} onClick={()=>onPick(current)}>{isPicked?.(current)?"No grimório":"+ Adicionar ao grimório"}</button>}</SpellDetail>:<p className="rules-empty">Ajuste os filtros ou crie uma magia.</p>}</main>
    </div>
  </section>;
}
