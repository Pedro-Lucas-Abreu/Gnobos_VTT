import {test} from "node:test";
import assert from "node:assert/strict";
import { CustomContent } from "../src/custom.ts";
import { buildSupplementalCatalog } from "../../../packages/rules/src/progression/supplemental.ts";
const item={id:"prism",name:"Prisma",requires:"",text:"Talento da mesa.",edition:2024};
const sub={id:"mist",classId:"druid",name:"Névoa",edition:2024,source:"Mesa",lineage:"mist"};
test("catalog import is atomic, newest-only on repeat imports and survives backups",()=>{
  const content=new CustomContent({spells:[],feats:[],subclasses:[],catalogVersion:1});
  content.apply({op:"catalog:save",feats:[item],subclasses:[sub]});
  content.apply({op:"catalog:save",feats:[{...item,edition:2014,name:"Antigo"}],subclasses:[{...sub,edition:2014,name:"Antiga"}]});
  assert.equal(content.view().feats[0]!.name,"Prisma");
  assert.equal(content.view().subclasses![0]!.name,"Névoa");
  const before=JSON.stringify(content.view());
  assert.throws(()=>content.apply({op:"catalog:save",feats:[{...item,id:"other"}],subclasses:[{...sub,sourceUrl:"javascript:alert(1)"}]}));
  assert.equal(JSON.stringify(content.view()),before);
  content.apply({op:"catalog:save",feats:[],subclasses:[{...sub,id:"mist-next",edition:2025,name:"Névoa futura"}]});
  const recovered=new CustomContent(JSON.parse(JSON.stringify(content.view())));
  assert.deepEqual(recovered.view(),content.view());
  assert.equal(buildSupplementalCatalog(recovered.view()).subclasses[0]!.name,"Névoa futura");
  assert.equal(new CustomContent({spells:[],feats:[]}).view().subclasses?.length,144);
  assert.equal(new CustomContent().view().subclasses?.length,144);
  assert.deepEqual(new CustomContent({spells:[],feats:[],subclasses:[],catalogVersion:1}).view().subclasses,[]);
});

test("new and migrated tables include unique reference feats; deletion stays deleted after backup",()=>{
  const content=new CustomContent();
  const view=content.view(), projection=buildSupplementalCatalog(view);
  assert.equal(projection.feats.length,235);
  assert.equal(projection.feats.filter(f=>f.referenceOnly).length,81);
  assert.equal(new Set(projection.feats.map(f=>f.id)).size,235);
  assert.ok(!projection.feats.some(f=>f.name==="Tough"||f.name.includes("Durão")));
  const chosen=projection.feats.find(f=>f.referenceOnly)!;
  assert.ok(chosen);
  content.apply({op:"feat:remove",id:chosen.recordId});
  const restored=new CustomContent(JSON.parse(JSON.stringify(content.view())));
  assert.equal(restored.view().feats.length,view.feats.length - 1);
  assert.ok(!restored.view().feats.some(f=>f.id===chosen.recordId));
  const legacy=new CustomContent({spells:[],feats:[item]});
  assert.equal(legacy.view().feats.length,view.feats.length + 1);
});

test("shared spell imports keep newer editions, validate atomically and survive backup",async()=>{
  const {blankDraft,createHomebrew}=await import("../../../packages/rules/src/spells.ts");
  const initial=createHomebrew({...blankDraft(),name:"Luz cinzenta",description:"Um efeito original."},"luz-cinzenta");
  const newer={...initial,name:"Luz prateada",edition:"5e-2024"};
  const content=new CustomContent({spells:[],feats:[],subclasses:[],catalogVersion:1});
  content.apply({op:"spells:save",spells:[newer,initial]});
  assert.deepEqual(content.view().spells,[newer]);
  content.apply({op:"spells:save",spells:[initial]});
  assert.deepEqual(content.view().spells,[newer]);
  assert.throws(()=>content.apply({op:"spells:save",spells:[{...initial,id:"homebrew:other"},{...initial,level:10}]}));
  assert.deepEqual(content.view().spells,[newer]);
  const restored=new CustomContent(JSON.parse(JSON.stringify(content.view())));
  assert.deepEqual(restored.view().spells,[newer]);
});
