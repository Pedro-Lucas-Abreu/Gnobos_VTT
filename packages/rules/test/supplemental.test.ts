import { test } from "node:test";
import assert from "node:assert/strict";
import { emptySheet, parsePicks, type ClassId, type Creation, type Picks, type Sheet } from "../../protocol/src/index.ts";
import type { TableFeat, TableSubclass } from "../../protocol/src/custom.ts";
import { applyLevelUp, gainsAt, planLevelUp } from "../src/progression/level-up.ts";
import { SUGGESTED, applyCreation, planCreation } from "../src/progression/create.ts";
import { NO_HERO, Run } from "../src/progression/choices.ts";
import { featOptions } from "../src/progression/feats.ts";
import { entryName, heroLines } from "../src/progression/display.ts";
import { attackEffects } from "../src/effects.ts";
import { buildSupplementalCatalog, manualFeatId, manualSubclassId, parseSupplementalImport, supplementalSubclassName, validateTableFeat, validateTableSubclass, type SupplementalCatalog } from "../src/progression/supplemental.ts";

const feat = (patch: Partial<TableFeat> = {}): TableFeat => ({ id: "amber-2014", lineage: "amber", name: "Observador de Âmbar", requires: "Conferir a mesa", text: "Um talento original da mesa.", edition: 2014, ...patch });
const subclass = (patch: Partial<TableSubclass> = {}): TableSubclass => ({ id: "mist-2014", lineage: "mist", classId: "fighter", name: "Guardiões da Névoa", edition: 2014, source: "Nossa campanha", ...patch });
const start = (classId: ClassId = "fighter", level = 2): Sheet => ({
  ...emptySheet(), classId, level, abilities: { str: 15, dex: 14, con: 14, int: 14, wis: 14, cha: 12 },
  hero: { ...NO_HERO, lists: { styles: ["defense"], masteries: ["longsword", "dagger", "spear"] } },
});
function complete(sheet: Sheet, catalog: SupplementalCatalog, wish: Picks = {}, target = sheet.classId as ClassId): Picks {
  let picks: Picks = { ...wish };
  for (let i = 0; i < 12; i++) {
    const plan = planLevelUp(sheet, picks, target, catalog);
    if (plan.missing.length === 0) return picks;
    const next = { ...picks };
    for (const choice of plan.choices) {
      if (choice.picked.length >= choice.min || wish[choice.id]) continue;
      const values: string[] = [];
      for (const option of choice.options) if (!option.locked)
        for (let n = 0; n < (option.times ?? 1) && values.length < choice.min; n++) values.push(option.id);
      next[choice.id] = values;
    }
    picks = next;
  }
  throw new Error("Não foi possível preencher as escolhas do teste.");
}

test("source validation keeps descriptive data and rejects executable effects or dangerous references", () => {
  assert.deepEqual(validateTableFeat({id:"old",name:"Talento",requires:"",text:"Texto original."}), {id:"old",name:"Talento",requires:"",text:"Texto original."});
  assert.throws(() => validateTableFeat({...feat(), effects:[{dex:30}]}), /efeitos executáveis/);
  assert.throws(() => validateTableSubclass({...subclass(), classId:"other"}), /Classe/);
  assert.throws(() => validateTableSubclass({...subclass(), sourceUrl:"javascript:alert(1)"}), /HTTPS/);
  assert.throws(() => validateTableFeat({...feat(), sourceUrl:"https://username:password@example.test"}), /credenciais/);
  assert.throws(() => validateTableFeat({...feat(), category:"epic-boon", level:1}), /level/);
  assert.throws(() => validateTableFeat({...feat(), lineage:"<b>x</b>"}), /Identificador/);
  const id = manualFeatId(feat({id:"A".repeat(64),lineage:undefined}));
  assert.ok(id.length <= 60 && parsePicks({feat:[id]}));
});

test("explicit lineage collapses editions and classes stay separate, SRD names cannot shadow built-in mechanics", () => {
  const f = feat(), newer = feat({id:"amber-2024", edition:2024, name:"Observador Revisado"});
  const s = subclass(), updated = subclass({id:"mist-2024",edition:2024,name:"Guardiões Revisados"});
  const c = buildSupplementalCatalog({ feats:[f,newer,feat({id:"alert",lineage:undefined,name:"Alerta"})], subclasses:[
    s,updated,subclass({id:"mist-wizard",classId:"wizard"}),subclass({id:"fake",lineage:"champion",name:"Falso Campeão",edition:2024}),
  ] });
  assert.equal(c.feats.length,1);
  assert.equal(c.feats[0]!.id,manualFeatId(f));
  assert.equal(c.feats[0]!.name,newer.name);
  assert.equal(c.subclasses.length,2);
  assert.equal(c.subclasses[0]!.id,manualSubclassId(s));
  assert.equal(c.subclasses[0]!.name,updated.name);
  assert.notEqual(c.subclasses[0]!.id,c.subclasses[1]!.id);
  assert.deepEqual(c.subclasses[0]!.features,[]);
  assert.deepEqual(c.subclasses[0]!.always,{});
});

test("candidate metadata imports only references and skips unsupported classes, preserves newer edition and source", () => {
  const entry = (id:string,name:string,edition:string,source="https://example.test/book",className="Fighter") => ({
    id:className.toLowerCase()+":"+id,name,edition,source_url:source,source_label:"Livro da mesa",category:"unearthed_arcana",class:className,
  });
  const result = parseSupplementalImport({schema_version:1,kind:"subclass-candidates",classes:[
    {class_name:"Fighter",subclasses:[entry("mist","Névoa", "2014","http://example.test/old"),entry("mist","Nova Névoa","2024"),entry("champion","Champion","2024")]},
    {class_name:"Artificer",subclasses:[entry("original","Original","2024","https://example.test","Artificer")]},
    {class_name:"Mystic",subclasses:[entry("original","Original","2024","https://example.test","Mystic")]},
    {class_name:"Blood Hunter (Homebrew)",subclasses:[{...entry("ghostslayer","Ghostslayer","2022","https://example.test","Blood Hunter (Homebrew)"),id:"blood-hunter-homebrew:ghostslayer"}]},
  ]});
  assert.equal(result.subclasses.length,2);
  assert.equal(result.subclasses[1]!.classId,"artificer");
  assert.equal(result.subclasses[0]!.name,"Nova Névoa");
  assert.equal(result.subclasses[0]!.sourceUrl,"https://example.test/book");
  assert.match(result.subclasses[0]!.requires!,/teste/);
  assert.match(result.subclasses[0]!.summary!,/Nenhuma característica/);
  assert.ok(result.warnings.some(x=>x.includes("não suportadas")));
  assert.ok(result.warnings.some(x=>x.includes("SRD")));
  assert.ok(result.warnings.some(x=>x.includes("anteriores")));
  assert.throws(() => parseSupplementalImport({kind:"subclass-candidates",schema_version:50,classes:[]}), /Versão/);
});

test("only options supplied by this table can be taken, and manual subclass/feat never grants automatic abilities", () => {
  const f = feat(), s = subclass(), c = buildSupplementalCatalog({feats:[f],subclasses:[s]});
  const fid = manualFeatId(f), sid = manualSubclassId(s), hero = start();
  assert.ok(planLevelUp(hero, {}, "fighter", c).choices.find(c=>c.id==="subclass-fighter")?.options.some(o=>o.id===sid));
  assert.ok(!planLevelUp(hero, {}, "wizard", c).choices.find(c=>c.id==="subclass-wizard")?.options.some(o=>o.id===sid));
  const picks = complete(hero,c,{"subclass-fighter":[sid]});
  const advanced = applyLevelUp(hero,picks,"fighter",c);
  assert.ok("sheet" in advanced);
  const withoutAuthorization = applyLevelUp(hero,picks,"fighter");
  assert.ok("error" in withoutAuthorization);
  assert.equal(advanced.sheet.hero!.subclass,sid);
  assert.ok(gainsAt("fighter",3,sid,c).some(g=>g.id==="manual-subclass"));
  assert.ok(!gainsAt("fighter",3,sid,c).some(g=>g.id.startsWith("champion-")));
  const featPicks = complete(advanced.sheet,c,{feat:[fid]});
  const withFeat = applyLevelUp(advanced.sheet,featPicks,"fighter",c);
  assert.ok("sheet" in withFeat);
  assert.ok(withFeat.sheet.hero!.lists.feats!.includes(fid));
  assert.deepEqual(withFeat.sheet.abilities,hero.abilities);
  assert.equal(attackEffects(withFeat.sheet).savageAttacker,false);
  assert.ok(heroLines(withFeat.sheet,c).flatMap(x=>x[1]).includes(f.name));
  assert.match(supplementalSubclassName(sid)!,/removido/);
  assert.ok(heroLines(withFeat.sheet).flatMap(x=>x[1]).some(s=>s.includes("registro removido")));
  assert.ok(featOptions(new Run(withFeat.sheet,{},undefined,c)).find(o=>o.id===fid)?.locked);
});

test("manual feat categories and level requirements are enforced; unknown prerequisites are explicitly manual", () => {
  const origin = feat({id:"origin",lineage:undefined,category:"origin",name:"Guardião da Vila",level:1});
  const epic = feat({id:"epic",lineage:undefined,category:"epic-boon",name:"Visão de Âmbar",level:19});
  const catalog = buildSupplementalCatalog({feats:[origin,epic]});
  const run = new Run(start("fighter",1),{},undefined,catalog);
  assert.equal(featOptions(run,"origin").find(f=>f.id===manualFeatId(origin))?.locked,undefined);
  const locked = featOptions(run).find(f=>f.id===manualFeatId(epic))!;
  assert.match(locked.locked!,/nível 19/);
  assert.match(locked.summary,/mestre confere/);
});


test("creation uses the authorized manual origin feat and fighting style; neither creates an automated rule", () => {
  const origin = feat({id:"local-origin",lineage:undefined,name:"Guardião da Vila",category:"origin"});
  const style = feat({id:"local-style",lineage:undefined,name:"Estilo da Vila",category:"fighting-style"});
  const catalog = buildSupplementalCatalog({feats:[origin,style]});
  const fid=manualFeatId(origin), sid=manualFeatId(style);
  const creation: Creation = {method:"array",scores:SUGGESTED.fighter,picks:{species:["human"],class:["fighter"],background:["soldier"],"feat-human":[fid],"style-fighter":[sid]}};
  let picks=creation.picks;
  for(let i=0;i<15;i++) {
    const draft=planCreation({...creation,picks},catalog);
    if (!draft.missing.length) break;
    const next={...picks};
    for(const choice of draft.choices) {
      if(choice.picked.length>=choice.min)continue;
      const values=[...choice.picked];
      for(const option of choice.options) if(!option.locked)
        for(let n=values.filter(v=>v===option.id).length; n<(option.times??1)&&values.length<choice.min;n++)values.push(option.id);
      next[choice.id]=values;
    }
    picks=next;
  }
  const done={...creation,picks}, result=applyCreation(done,catalog);
  assert.ok("sheet" in result, "error" in result?result.error:"");
  assert.ok(result.sheet.hero!.lists.feats!.includes(fid));
  assert.ok(result.sheet.hero!.lists.styles!.includes(sid));
  assert.ok("error" in applyCreation(done));
  assert.equal(attackEffects(result.sheet).ignoreResistance.length,0);
  // A deleted style is no longer selectable, but it can be replaced when a fighter advances.
  const later=planLevelUp(result.sheet,{},"fighter");
  assert.ok(later.choices.find(c=>c.id==="style-out")?.options.some(o=>o.id===sid&&o.name.includes("removido")));
});


test("hero spellbook and choice history show Portuguese names without changing canonical IDs", () => {
  assert.equal(entryName("book","fireball"),"Bola de Fogo");
  assert.equal(entryName("options","magic-initiate-spell:wizard:shield"),"Iniciado em Magia: Escudo Arcano");
  const sheet={...start("wizard",5),hero:{...NO_HERO,lists:{book:["fireball"],spells:["shield"],extraCantrips:["light"]}}};
  const lines=new Map(heroLines(sheet));
  assert.deepEqual(lines.get("Grimório"),["Bola de Fogo"]);
  assert.deepEqual(lines.get("Magias preparadas"),["Escudo Arcano"]);
  assert.deepEqual(lines.get("Truques extras"),["Luz"]);
  assert.deepEqual(sheet.hero.lists.book,["fireball"]);
});

test("special references remain readable but cannot be selected until the master enables them",()=>{
  const record=feat({id:"rare",lineage:"rare",referenceOnly:true});
  let catalog=buildSupplementalCatalog({feats:[record]});
  const id=manualFeatId(record),sheet=start("fighter",3);
  assert.equal(catalog.feats.find(f=>f.id===id)?.referenceOnly,true);
  assert.ok(!planLevelUp(sheet,{},"fighter",catalog).choices.find(c=>c.id==="feat")?.options.some(o=>o.id===id));
  assert.ok("error" in applyLevelUp(sheet,{feat:[id]},"fighter",catalog));
  catalog=buildSupplementalCatalog({feats:[{...record,referenceOnly:false}]});
  assert.ok(planLevelUp(sheet,{},"fighter",catalog).choices.find(c=>c.id==="feat")?.options.some(o=>o.id===id));
});
