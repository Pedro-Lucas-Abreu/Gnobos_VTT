import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {Client,type Room} from "@colyseus/sdk";
import {ROOM,COMBAT,COMBAT_VIEW,NOTICE,SHEET_SAVE,SHEET_LEVELUP,SHEET_VIEW,SHEET_PREPARE,SHEET_GET,PREPARATION_VIEW,SPELL_CAST,emptySheet,parseTableCommand,type CombatViewV1,type Sheet,type Notice,type Picks,type PreparationView} from "@gnobos/protocol";
import {planLevelUp} from "../../../packages/rules/src/progression/level-up.ts";
import {classListOf} from "../../../packages/rules/src/progression/class-levels.ts";
import {createGameServer} from "../src/server.ts";
const delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function until(fn:()=>boolean){for(let i=0;i<240;i++){if(fn())return;await delay(25);}assert.fail("State did not converge");}
const ticket=randomUUID();
test("preparation command admits only bounded spell IDs, class lists and the private ticket",()=>{
  assert.deepEqual(parseTableCommand(SHEET_PREPARE,{ticket,picks:{prepared:{wizard:["shield"]}}}),{type:SHEET_PREPARE,ticket,picks:{prepared:{wizard:["shield"]}}});
  for(const p of [{ticket:"forged",picks:{}},{ticket,picks:[]},{ticket,picks:{prepared:{bogus:["shield"]}}},{ticket,picks:{prepared:{wizard:["shield","shield"]}}},{ticket,picks:{wizardCantrips:[1]}},{ticket,picks:{wizardCantrips:Array(61).fill("x")}},{ticket,picks:{prepared:{wizard:["<script>"]}}},{ticket,picks:{level:20}},{ticket,picks:{},target:"other"}])
    assert.equal(parseTableCommand(SHEET_PREPARE,p),undefined);
});
function wizardPicks(sheet:Sheet):Picks{
  let picks:Picks={book:["shield","magic-missile","mage-armor","detect-magic","sleep","burning-hands"],"spells-wizard":["shield","magic-missile","mage-armor","sleep"]};
  for(let i=0;i<16;i++){
    const plan=planLevelUp(sheet,picks,"wizard");
    if(!plan.missing.length)return picks;
    const next={...picks};
    for(const c of plan.choices){
      if(!c.min||c.picked.length>=c.min||picks[c.id])continue;
      const values:string[]=[];
      for(const o of c.options)if(!o.locked)for(let n=0;n<(o.times??1)&&values.length<c.min;n++)values.push(o.id);
      next[c.id]=values;
    }
    picks=next;
  }
  assert.fail("Could not fill level-up choices");
}
test("only a post-rest private one-use permission can update prepared spells; resources and other players stay unchanged",async()=>{
  const server=createGameServer();await server.listen(2606,"127.0.0.1");
  const sdk=new Client("ws://127.0.0.1:2606");
  try{
    const gm=await sdk.create(ROOM,{name:"GM"}),p=await sdk.joinById(gm.roomId,{name:"P"}),other=await sdk.joinById(gm.roomId,{name:"O"});
    function watch(room:Room){
      const v={sheet:undefined as Sheet|null|undefined,prep:undefined as PreparationView|undefined,events:[] as PreparationView[],combat:undefined as CombatViewV1|undefined,notices:[] as Notice[]};
      room.onMessage(SHEET_VIEW,(s:Sheet|null)=>v.sheet=s);
      room.onMessage(PREPARATION_VIEW,(s:PreparationView)=>{v.prep=s;v.events.push(s);});
      room.onMessage(COMBAT_VIEW,(s:CombatViewV1)=>v.combat=s);
      room.onMessage(NOTICE,(s:Notice)=>v.notices.push(s));
      return v;
    }
    const mine=watch(p),theirs=watch(other),master=watch(gm);
    const reply=async(room:Room,v:ReturnType<typeof watch>,type:string,payload:unknown)=>{const n=v.notices.length;room.send(type,payload);await until(()=>v.notices.length>n);return v.notices.at(-1)!;};
    const fighter:Sheet={...emptySheet(),classId:"fighter",abilities:{str:14,dex:14,con:14,int:16,wis:14,cha:14}};
    await delay(300);
    assert.equal((await reply(p,mine,SHEET_SAVE,fighter)).ok,true);
    assert.equal((await reply(p,mine,SHEET_LEVELUP,{from:1,classId:"wizard",picks:wizardPicks(mine.sheet!)})).ok,true);
    await until(()=>mine.sheet?.level===2);
    const before=mine.sheet!;
    const choices={prepared:{wizard:["shield","magic-missile","detect-magic","burning-hands"]}};
    assert.equal((await reply(p,mine,SHEET_PREPARE,{ticket,picks:choices})).ok,false);
    gm.send(COMBAT,{op:"short-rest"});await delay(300);
    assert.equal(mine.prep,null);
    gm.send(COMBAT,{op:"rest"});await until(()=>!!mine.prep);
    const currentTicket=()=>mine.prep?.ticket;
    const open=currentTicket()!;
    assert.ok(!theirs.events.some(v=>v?.ticket===open));assert.ok(!master.events.some(v=>v?.ticket===open));
    // A stolen ticket cannot read or alter the other member's sheet.
    assert.equal((await reply(other,theirs,SHEET_PREPARE,{ticket:open,picks:choices})).ok,false);
    assert.equal(currentTicket(),open);
    await delay(750);
    // A spell outside the wizard's own book and level is rejected atomically.
    assert.equal((await reply(p,mine,SHEET_PREPARE,{ticket:open,picks:{prepared:{wizard:["shield","magic-missile","detect-magic","fireball"]}}})).ok,false);
    assert.equal(currentTicket(),open);
    assert.deepEqual(mine.sheet,before);
    await delay(750);
    assert.equal((await reply(p,mine,SHEET_PREPARE,{ticket:open,picks:choices})).ok,true);
    await until(()=>mine.prep===null&&classListOf(mine.sheet!,"wizard","spells").includes("burning-hands"));
    assert.deepEqual(classListOf(mine.sheet!,"wizard","book"),classListOf(before,"wizard","book"));
    assert.deepEqual(mine.sheet!.hero?.classHistory,before.hero?.classHistory);
    assert.deepEqual(mine.sheet!.abilities,before.abilities);
    assert.equal(mine.combat?.fighters.find(f=>f.id===mine.combat?.you)?.slots?.normal[0],2);
    await delay(750);
    assert.equal((await reply(p,mine,SHEET_PREPARE,{ticket:open,picks:{}})).ok,false);
    gm.send(COMBAT,{op:"rest"});await until(()=>!!mine.prep);
    assert.notEqual(currentTicket(),open);
    p.send(SHEET_GET,null);await delay(300);assert.ok(mine.prep);
    assert.equal((await reply(p,mine,SPELL_CAST,{name:"Mísseis Mágicos",level:1,visual:"projectile",color:"#ccbbee",x:0,y:0,spellId:"srd-2024:magic-missile",componentMode:"manual",slot:{pool:"normal",level:1},sourceId:"class:wizard"})).ok,true);
    await until(()=>mine.prep===null);
    gm.send(COMBAT,{op:"rest"});await until(()=>!!mine.prep);
    await delay(200);gm.send(COMBAT,{op:"start"});await until(()=>mine.prep===null&&!!mine.combat?.active);
  }finally{await server.gracefullyShutdown(false);}
});
