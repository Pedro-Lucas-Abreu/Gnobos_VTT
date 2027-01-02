import test from "node:test";
import assert from "node:assert/strict";
import {blankDraft,createHomebrew,filterSpells,validateSpell} from "../src/spells.ts";
import {OFFLINE_SPELLS} from "../src/fixtures.ts";
import {CACHE_KEY,getOfflineCatalog,loadSrdCatalog,parseOpen5eSpell} from "../src/open5e.ts";

const sample = (key = "srd_example") => ({
  key,name:"Sample Spell",desc:"Original synthetic record for adapter tests.",level:2,
  document:{key:"srd-2014",gamesystem:{key:"5e-2014"}},
  school:{key:"evocation",name:"Evocation"},classes:[{key:"srd_wizard",name:"Wizard"}],
  casting_time:"action",duration:"instantaneous",range_text:"60 feet",concentration:false,ritual:false,
  verbal:true,somatic:true,material:false,saving_throw_ability:"dexterity",damage_roll:"2d6",
  damage_types:["fire"],shape_type:"sphere",shape_size:10,shape_size_unit:"feet",higher_level:""
});
const store=()=>{const data=new Map<string,string>();return {
  getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value);}
};};
const response=(results:unknown[],count=results.length,next:string|null=null)=>new Response(JSON.stringify({results,count,next}),{status:200});

test("offline contains clearly identified SRD samples and original examples; bilingual accents and combined filters",()=>{
  const found=filterSpells(OFFLINE_SPELLS,{query:"raio fogo",level:0,spellClass:"wizard",school:"evocation",edition:"5e-2014",source:"srd"});
  assert.deepEqual(found.map(x=>x.name),["Raio de Fogo"]);
  assert.equal(filterSpells(OFFLINE_SPELLS,{query:"fire bolt"})[0]?.name,"Raio de Fogo");
  assert.equal(filterSpells(OFFLINE_SPELLS,{query:"faisca ambar",source:"fixture"})[0]?.name,"Faísca Âmbar");
  assert.equal(filterSpells(OFFLINE_SPELLS,{ritual:true,concentration:true}).length,1);
  assert.equal(new Set(OFFLINE_SPELLS.map(s=>s.id)).size,OFFLINE_SPELLS.length);
});

test("homebrew source cannot be edited or forged through form; validates round trip and rejects bad values",()=>{
 const draft={...blankDraft(),name:"Rajada da lua",description:"Um efeito original.",classes:["wizard" as const],resolution:{kind:"save" as const,ability:"wisdom" as const,damage:"",healing:""}};
 const spell=createHomebrew({...draft,source:{kind:"srd"}} as typeof draft,"test-1");
 assert.equal(spell.source.kind,"homebrew");assert.deepEqual(validateSpell(JSON.parse(JSON.stringify(spell))),spell);
 assert.throws(()=>createHomebrew({...draft,level:10},"test"));
 assert.throws(()=>createHomebrew({...draft,name:" "},"test"));
 assert.throws(()=>createHomebrew({...draft,visual:{kind:"projectile",color:"red"}},"test"));
 assert.throws(()=>validateSpell({...spell,id:"srd-2014:example"}));
 assert.throws(()=>validateSpell({...spell,edition:"unknown"}));
 assert.throws(()=>validateSpell({...spell,resolution:{kind:"save",ability:null,damage:"",healing:""}}));
 assert.equal("secret" in validateSpell({...spell,secret:"not projected"}),false);
});

test("Open5e mapping keeps source and edition, exact document allowlist, and separates presentation",()=>{
 const spell=parseOpen5eSpell(sample());assert.equal(spell.id,"srd-2014:srd_example");
 assert.equal(spell.edition,"5e-2014");assert.equal(spell.source.kind,"srd");
 assert.equal(spell.area,"sphere 10 feet"); assert.equal(spell.resolution.ability,"dexterity");
 assert.equal(spell.visual.kind,"none");
 assert.throws(()=>parseOpen5eSpell({...sample(),document:{key:"third-party",gamesystem:{key:"5e-2014"}}}));
 assert.throws(()=>parseOpen5eSpell({...sample(),document:{key:"srd-2014",gamesystem:{key:"5e-2024"}}}));
 assert.throws(()=>parseOpen5eSpell({...sample(),level:-1}));
});

test("fixed source URL, pagination, validated cache, network fallback",async()=>{
 const storage=store(),calls:string[]=[];
 const result=await loadSrdCatalog({storage,now:5,fetcher:async url=>{
   calls.push(url);const u=new URL(url);assert.equal(u.origin,"https://api.open5e.com");
   assert.equal(u.pathname,"/v2/spells/");assert.equal(u.searchParams.get("document__key"),"srd-2014");
   return u.searchParams.get("page")==="1"?response([sample()],2,"https://unexpected.example/x"):response([sample("srd_example2")],2);
 }});
 assert.equal(result.mode,"online");assert.equal(calls.length,2);
 assert.equal(result.spells.filter(s=>s.source.kind==="srd").length,2);
 const cached=await loadSrdCatalog({storage,now:6,fetcher:async()=>{throw new Error("should not be accessed");}});
 assert.equal(cached.mode,"cache");
 const failed=await loadSrdCatalog({storage,force:true,fetcher:async()=>{throw new Error("offline");}});
 assert.equal(failed.mode,"cache");
 storage.setItem(CACHE_KEY,"invalid json");assert.equal(getOfflineCatalog(storage).mode,"offline");
});

test("rejects duplicate/partial/foreign documents instead of saving partial catalogue",async()=>{
 for(const fetcher of [
   async()=>response([sample(),sample()]),
   async()=>response([sample()],3),
   async()=>response([{...sample(),document:{key:"other",gamesystem:{key:"5e-2014"}}}]),
 ]){const storage=store(); const result=await loadSrdCatalog({storage,fetcher});
   assert.equal(result.mode,"offline");assert.equal(storage.getItem(CACHE_KEY),null);}
});

test("authorized homebrew JSON import validates the full batch and keeps the most recent edition by stable ID", async()=>{
  const {parseHomebrewImport,mergeHomebrewSpells}=await import("../src/spells.ts");
  const old=createHomebrew({...blankDraft(),name:"Brilho antigo",description:"Um efeito original."},"brilho");
  const revised={...old,name:"Brilho revisado",edition:"5e-2024" as const};
  const another=createHomebrew({...blankDraft(),name:"Véu da aurora",description:"Outro efeito original."},"veu");
  assert.deepEqual(parseHomebrewImport(JSON.stringify([revised,old,another])),[revised,another]);
  assert.deepEqual(mergeHomebrewSpells([revised],[old]),[revised]);
  assert.deepEqual(mergeHomebrewSpells([revised],[{...revised,name:"Corrigido"}]),[{...revised,name:"Corrigido"}]);
  assert.throws(()=>parseHomebrewImport(JSON.stringify([revised,{...another,level:10}])),/Magia 2/);
  assert.throws(()=>parseHomebrewImport(JSON.stringify([revised,OFFLINE_SPELLS[0]])),/próprias/);
  assert.throws(()=>parseHomebrewImport(JSON.stringify([old,another]),1),/1 a 1/);
  assert.throws(()=>parseHomebrewImport("invalid"),/JSON inválido/);
});
