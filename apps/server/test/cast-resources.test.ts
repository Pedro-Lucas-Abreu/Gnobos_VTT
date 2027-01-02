import {test} from "node:test";
import assert from "node:assert/strict";
import {Client,type Room} from "@colyseus/sdk";
import {ROOM,COMBAT,COMBAT_VIEW,NOTICE,INV_SAVE,INV_VIEW,SHEET_SAVE,SHEET_LEVELUP,SHEET_VIEW,SPELL_CAST,SPELL_EFFECT,emptyInventory,emptySheet,type CombatViewV1,type Inventory,type Sheet,type Notice,type Picks,type ClassId} from "@gnobos/protocol";
import {planLevelUp} from "../../../packages/rules/src/progression/level-up.ts";
import {createGameServer} from "../src/server.ts";
const delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function until(fn:()=>boolean){for(let i=0;i<240;i++){if(fn())return;await delay(25);}assert.fail("State did not converge");}
function choices(sheet:Sheet,id:ClassId,wish:Picks={}):Picks {
  let picks:Picks={...wish};
  for(let i=0;i<16;i++){
    const plan=planLevelUp(sheet,picks,id);if(!plan.missing.length)return picks;
    const next={...picks};
    for(const c of plan.choices){
      if(!c.min||c.picked.length>=c.min||wish[c.id])continue;
      const values:string[]=[];
      for(const o of c.options)if(!o.locked)for(let n=0;n<(o.times??1)&&values.length<c.min;n++)values.push(o.id);
      next[c.id]=values;
    }
    if(JSON.stringify(next)===JSON.stringify(picks))break;
    picks=next;
  }
  assert.fail("Could not complete choices: "+JSON.stringify(planLevelUp(sheet,picks,id).missing));
}
test("server persists multiclasse, spends selected slots and materials, and separates Pact recovery",async()=>{
  const server=createGameServer();await server.listen(2605,"127.0.0.1");
  const sdk=new Client("ws://127.0.0.1:2605");
  try{
    const gm=await sdk.create(ROOM,{name:"GM"}),p=await sdk.joinById(gm.roomId,{name:"P"}),other=await sdk.joinById(gm.roomId,{name:"O"});
    let sheet:Sheet|null|undefined,bag:Inventory|undefined,combat:CombatViewV1|undefined,outsider:CombatViewV1|undefined;const notices:Notice[]=[],effects:unknown[]=[];
    gm.onMessage(SPELL_EFFECT,m=>effects.push(m));p.onMessage(SPELL_EFFECT,()=>{});
    p.onMessage(SHEET_VIEW,(m:Sheet)=>sheet=m);p.onMessage(INV_VIEW,(m:Inventory)=>bag=m);p.onMessage(COMBAT_VIEW,(m:CombatViewV1)=>combat=m);p.onMessage(NOTICE,(m:Notice)=>notices.push(m));
    other.onMessage(COMBAT_VIEW,(m:CombatViewV1)=>outsider=m);
    const reply=async(type:string,payload:unknown)=>{const n=notices.length;p.send(type,payload);await until(()=>notices.length>n);return notices.at(-1)!;};
    const fighter:Sheet={...emptySheet(),classId:"fighter",abilities:{str:14,dex:14,con:14,int:16,wis:14,cha:14}};
    await delay(300);assert.equal((await reply(SHEET_SAVE,fighter)).ok,true);
    const wizard=choices(sheet!,"wizard",{book:["shield","magic-missile","witch-bolt","detect-magic","sleep","burning-hands"],"spells-wizard":["shield","magic-missile","witch-bolt","sleep"]});
    assert.equal((await reply(SHEET_LEVELUP,{from:1,classId:"wizard",picks:wizard})).ok,true);
    await until(()=>sheet?.level===2);
    await delay(750);
    assert.equal((await reply(SHEET_LEVELUP,{from:2,classId:"warlock",picks:choices(sheet!,"warlock")})).ok,true);
    await until(()=>sheet?.level===3);
    const me=()=>combat?.fighters.find(f=>f.id===combat?.you);
    await until(()=>!!me()?.slots?.pact[0]);
    assert.deepEqual(sheet!.hero!.classHistory,["fighter","wizard","warlock"]);
    assert.equal(me()!.slots!.normal[0],2);assert.equal(me()!.slots!.pact[0],1);
    await until(()=>!!outsider?.fighters.find(f=>f.name==="P")?.build);
    assert.equal(outsider!.fighters.find(f=>f.name==="P")!.build!.spellcasting,undefined);
    const ritual={name:"Detectar Magia",level:1,visual:"projectile",color:"#ccbbee",x:0,y:0,spellId:"srd-2024:detect-magic",componentMode:"manual",sourceId:"class:wizard",ritual:true};
    assert.equal((await reply(SPELL_CAST,ritual)).ok,true);
    assert.equal(me()!.slots!.normal[0],2);assert.equal(me()!.slots!.pact[0],1);
    await delay(1050);
    assert.equal((await reply(SPELL_CAST,{...ritual,spellId:"srd-2024:magic-missile"})).ok,false);
    await delay(1050);

    const cast={name:"Mísseis mágicos",level:1,visual:"projectile",color:"#ccbbee",x:0,y:0,spellId:"srd-2024:magic-missile",componentMode:"manual"};
    assert.equal((await reply(SPELL_CAST,{...cast,slot:{pool:"normal",level:1}})).ok,true);
    await until(()=>me()?.slots?.normal[0]===1);
    await delay(1050);
    assert.equal((await reply(SPELL_CAST,{...cast,slot:{pool:"pact",level:1}})).ok,true);
    await until(()=>me()?.slots?.pact[0]===0);
    gm.send(COMBAT,{op:"short-rest"});await until(()=>me()?.slots?.pact[0]===1);assert.equal(me()!.slots!.normal[0],1);
    const inventory={...emptyInventory(),items:[{name:"Pó de diamante (100 PO)",qty:2,slot:"",note:"",attuned:false}]};
    p.send(INV_SAVE,inventory);await until(()=>bag?.revision===1);
    await delay(1050);
    const restore={...cast,name:"Restauração maior",level:5,spellId:"srd-2024:greater-restoration",componentMode:"inventory",inventoryRevision:1};
    assert.equal((await reply(SPELL_CAST,restore)).ok,true);await until(()=>bag?.revision===2);
    assert.equal(bag!.items[0]!.qty,1);
    await delay(1050);
    const before=effects.length;assert.equal((await reply(SPELL_CAST,restore)).ok,false);
    assert.equal(bag!.items[0]!.qty,1);await delay(100);assert.equal(effects.length,before);
    await delay(1050);
    const bolt = {...cast, name:"Raio de Bruxa", spellId:"supplement-2024:witch-bolt",
      sourceId:"class:wizard", slot:{pool:"normal", level:1}};
    assert.equal((await reply(SPELL_CAST, bolt)).ok, true);
    await until(() => me()?.slots?.normal[0] === 0);
  }finally{await server.gracefullyShutdown(false);}
});
