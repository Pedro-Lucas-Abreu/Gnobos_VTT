import {ABILITIES,CLASSES,SCHOOLS,blankDraft,normalizeSearch,validateSpell,type Ability,type School,type Spell,type SpellClass} from "./spells.ts";
import {OFFLINE_SPELLS,EXAMPLE_SPELLS} from "./fixtures.ts";

export const SOURCE_DOCUMENT="srd-2014";
const API_ROOT="https://api.open5e.com/v2/spells/";
const PAGE_SIZE=100;
const MAX_PAGES=15;
const MAX_CATALOG_SIZE=1500;
const CACHE_MAX_AGE=1000*60*60*24*7;
export const CACHE_KEY="gnobos-rules:srd-2014:v1";
const srdAliases=Object.fromEntries(OFFLINE_SPELLS.filter(x=>x.source.kind==="srd").map(x=>[normalizeSearch(x.aliases[0]??x.name),[x.name]]));

function object(v:unknown):Record<string,unknown>{
  if(!v||typeof v!=="object"||Array.isArray(v)) throw new Error("Resposta Open5e inválida.");
  return v as Record<string,unknown>;
}
function str(v:unknown, fallback=""):string {return typeof v==="string"&&v.trim()?v:fallback;}
function knownKey<T extends string>(value:unknown, options:readonly T[]):T|undefined{
  if(typeof value!=="string") return;
  const normalized=normalizeSearch(value);
  return options.find(x=>normalized===x||normalized.endsWith(`_${x}`)||normalized.endsWith(`-${x}`));
}

/** Open5e V2 adapter. Only the explicitly authorized SRD 5.1 document is accepted. */
export function parseOpen5eSpell(value:unknown):Spell{
  const s=object(value),document=object(s.document);
  if(document.key!==SOURCE_DOCUMENT||object(document.gamesystem).key!=="5e-2014") throw new Error("Documento Open5e não autorizado.");
  if(typeof s.key!=="string"||typeof s.name!=="string"||typeof s.desc!=="string"||typeof s.level!=="number"||
    typeof s.ritual!=="boolean"||typeof s.concentration!=="boolean"||!Array.isArray(s.classes)||
    typeof s.casting_time!=="string"||typeof s.duration!=="string") throw new Error("Campos Open5e ausentes.");
  const schoolObj=object(s.school);
  const school=knownKey(schoolObj.name,Object.keys(SCHOOLS) as School[])??knownKey(schoolObj.key,Object.keys(SCHOOLS) as School[]);
  if(!school) throw new Error("Escola Open5e não reconhecida.");
  const classes=s.classes.flatMap(x=>{
    const c=object(x);
    const key=knownKey(c.name,Object.keys(CLASSES) as SpellClass[])??knownKey(c.key,Object.keys(CLASSES) as SpellClass[]);
    return key?[key]:[];
  });
  const ability=knownKey(s.saving_throw_ability,Object.keys(ABILITIES) as Ability[]);
  const castingTime=str(s.casting_time).replace(/^action$/,"1 ação").replace(/^bonus-action$/,"1 ação bônus").replace(/^reaction$/,"Reação");
  const components=[s.verbal===true?"V":"",s.somatic===true?"S":"",s.material===true?`M ${str(s.material_specified)}`.trim():""].filter(Boolean).join(", ");
  const range=str(s.range_text,typeof s.range==="number"&&s.range>=0?`${s.range} ${str(s.range_unit,"ft")}`:"Não especificado");
  const area=[str(s.shape_type),typeof s.shape_size==="number"?`${s.shape_size} ${str(s.shape_size_unit,"ft")}`:""].filter(Boolean).join(" ");
  const target=[typeof s.target_count==="number"?String(s.target_count):"",str(s.target_type)].filter(Boolean).join(" ");
  const damage=[str(s.damage_roll),...(Array.isArray(s.damage_types)?s.damage_types.filter((x):x is string=>typeof x==="string"):[])].filter(Boolean).join(" ");
  return validateSpell({
    ...blankDraft(),id:`srd-2014:${s.key}`,schemaVersion:1,source:{kind:"srd",document:"srd-2014",recordKey:s.key,provider:"open5e-v2"},
    name:s.name,aliases:srdAliases[normalizeSearch(s.name)]??[],level:s.level,school,classes,castingTime,range,area,target,
    duration:s.duration,concentration:s.concentration,ritual:s.ritual,components,
    resolution:{kind:ability?"save":s.attack_roll===true?"attack":"manual",ability:ability??null,damage,healing:""},
    description:s.desc,upcast:str(s.higher_level)
  });
}
export type CatalogCache={schemaVersion:1;storedAt:number;spells:Spell[]};
export interface CacheStorage {getItem(key:string):string|null;setItem(key:string,value:string):void}
export type CatalogResult={spells:Spell[];mode:"online"|"cache"|"offline";message:string};
type Fetcher=(url:string,init?:RequestInit)=>Promise<Response>;
function readCache(storage:CacheStorage|undefined):CatalogCache|null {
  try {
    const raw=storage?.getItem(CACHE_KEY);
    if(!raw||raw.length>15_000_000) return null;
    const r=object(JSON.parse(raw));
    if(r.schemaVersion!==1||typeof r.storedAt!=="number"||!Number.isFinite(r.storedAt)||!Array.isArray(r.spells)||r.spells.length===0||r.spells.length>MAX_CATALOG_SIZE) return null;
    const spells=r.spells.map(validateSpell);
    if(spells.some(s=>s.source.kind!=="srd"||s.source.provider!=="open5e-v2")||new Set(spells.map(s=>s.id)).size!==spells.length) return null;
    return {schemaVersion:1,storedAt:r.storedAt,spells};
  } catch {return null;}
}
export function getOfflineCatalog(storage?:CacheStorage):CatalogResult {
  const cache=readCache(storage);
  return cache?{spells:[...cache.spells,...EXAMPLE_SPELLS],mode:"cache",message:"Catálogo salvo neste navegador."}
    :{spells:[...OFFLINE_SPELLS],mode:"offline",message:"Amostra offline: resumos SRD e exemplos originais."};
}

/** Explicit refresh only. Reconstruct each request; never follow arbitrary next URLs. */
export async function loadSrdCatalog({fetcher=fetch,storage,force=false,now=Date.now(),signal}:{
  fetcher?:Fetcher;storage?:CacheStorage;force?:boolean;now?:number;signal?:AbortSignal;
}={}):Promise<CatalogResult>{
  const cache=readCache(storage);
  if(!force&&cache&&now>=cache.storedAt&&now-cache.storedAt<CACHE_MAX_AGE) return getOfflineCatalog(storage);
  try {
    const spells:Spell[]=[];
    const ids=new Set<string>();
    let total:number|undefined;
    const deadline=AbortSignal.timeout(25_000);
    const requestSignal=signal?AbortSignal.any([signal,deadline]):deadline;
    for(let page=1;page<=MAX_PAGES;page++){
      const params=new URLSearchParams({document__key:SOURCE_DOCUMENT,limit:String(PAGE_SIZE),page:String(page),ordering:"key"});
      const response=await fetcher(`${API_ROOT}?${params}`,{signal:requestSignal,credentials:"omit",redirect:"error",headers:{Accept:"application/json"}});
      if(!response.ok) throw new Error("Open5e indisponível.");
      const payload=await response.text();
      if(payload.length>8_000_000) throw new Error("Página Open5e excede limite de tamanho.");
      const json=object(JSON.parse(payload));
      if(typeof json.count!=="number"||!Number.isInteger(json.count)||json.count<1||json.count>MAX_CATALOG_SIZE||!Array.isArray(json.results)||json.results.length===0||json.results.length>PAGE_SIZE||(json.next!==null&&typeof json.next!=="string")) throw new Error("Página Open5e inválida.");
      if(total!==undefined&&json.count!==total) throw new Error("Catálogo mudou durante a atualização.");
      total=json.count;
      for(const record of json.results){
        const spell=parseOpen5eSpell(record);
        if(ids.has(spell.id)) throw new Error("ID duplicado na API.");
        ids.add(spell.id);spells.push(spell);
      }
      if(spells.length>total) throw new Error("Contagem Open5e inválida.");
      if(json.next===null){
        if(spells.length!==total) throw new Error("Catálogo incompleto.");
        try{storage?.setItem(CACHE_KEY,JSON.stringify({schemaVersion:1,storedAt:now,spells}));}catch{/* cache quota is optional */}
        return {spells:[...spells,...EXAMPLE_SPELLS],mode:"online",message:`${spells.length} magias SRD atualizadas pelo Open5e.`};
      }
    }
    throw new Error("Limite de páginas da API.");
  } catch {
    const fallback=getOfflineCatalog(storage);
    return {...fallback,message:`Não foi possível atualizar. ${fallback.message}`};
  }
}

/** Name lookup, inspired by the Obsidian sheet workflow. Never writes partial results into the full SRD cache. */
export async function searchSrdSpells(query:string,{fetcher=fetch,signal}:{fetcher?:Fetcher;signal?:AbortSignal}={}):Promise<Spell[]>{
 const q=query.trim();
 if(q.length<2||q.length>120)throw new Error("Digite entre 2 e 120 caracteres.");
 // Translate known local aliases for this explicit API query only.
 const local=OFFLINE_SPELLS.find(s=>s.source.kind==="srd"&&normalizeSearch(s.name)===normalizeSearch(q));
 const name=local?.aliases[0]??q;
 const params=new URLSearchParams({document__key:SOURCE_DOCUMENT,name__icontains:name,limit:"50",ordering:"name"});
 const deadline=AbortSignal.timeout(12_000);
 const response=await fetcher(API_ROOT+"?"+params,{signal:signal?AbortSignal.any([signal,deadline]):deadline,credentials:"omit",redirect:"error",headers:{Accept:"application/json"}});
 if(!response.ok)throw new Error("Open5e indisponível.");
 const raw=await response.text();
 if(raw.length>4_000_000)throw new Error("Resposta excede limite.");
 const data=object(JSON.parse(raw));
 if(!Array.isArray(data.results)||data.results.length>50||typeof data.count!=="number"||!Number.isInteger(data.count)||data.count<0||data.count<data.results.length)throw new Error("Busca Open5e inválida.");
 const results=data.results.map(parseOpen5eSpell);
 if(new Set(results.map(s=>s.id)).size!==results.length)throw new Error("Resposta duplicada.");
 return results; // At most 50 matches; refine query for more.
}
