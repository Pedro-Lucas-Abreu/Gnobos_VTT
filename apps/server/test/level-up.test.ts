import {test} from "node:test";
import assert from "node:assert/strict";
import {Client,type Room} from "@colyseus/sdk";
import {COMBAT,COMBAT_VIEW,NOTICE,ROOM,SHEET_CREATE,SHEET_GET,SHEET_LEVELUP,SHEET_PARTY,SHEET_SAVE,SHEET_VIEW,emptySheet,parseTableCommand,type CombatViewV1,type Notice,type PartySheet,type Sheet} from "@gnobos/protocol";
import {createGameServer} from "../src/server.ts";

const delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function until(fn:()=>boolean){for(let i=0;i<200;i++){if(fn())return;await delay(25);}assert.fail("State did not converge");}
const fighter:Sheet={...emptySheet(),classId:"fighter",level:4,abilities:{str:16,dex:12,con:14,int:8,wis:10,cha:10},saves:["str","con"],
  attacks:[{name:"Espada longa",ability:"str",proficient:true,bonus:0,damage:"1d8"}]};

test("a level-up request must have the right shape",()=>{
  assert.ok(parseTableCommand(SHEET_LEVELUP,{from:4,picks:{feat:["alert"]}}));
  assert.deepEqual(parseTableCommand(SHEET_LEVELUP,{from:4,picks:{},classId:"druid"}),{type:SHEET_LEVELUP,from:4,picks:{},classId:"druid"});
  assert.equal(parseTableCommand(SHEET_LEVELUP,{from:4,picks:{},classId:"unknown"}),undefined);
  for(const bad of [null,{from:4},{from:4,picks:[]},{from:"4",picks:{}},{from:4,picks:{feat:"alert"}},{from:4,picks:{feat:[1]}},{from:4,picks:{"__proto__x":["a"]}},
    {from:4,picks:{feat:["x".repeat(61)]}},{from:4,picks:{},sheet:{level:20}},{from:4,picks:{feat:Array(61).fill("a")}}])
    assert.equal(parseTableCommand(SHEET_LEVELUP,bad),undefined,JSON.stringify(bad)?.slice(0,60));
});

test("the server builds the next level, moves combat along and keeps it private",async()=>{
  const server=createGameServer();await server.listen(2591,"127.0.0.1");
  const sdk=new Client("ws://127.0.0.1:2591");
  try{
    const gm=await sdk.create(ROOM,{name:"GM"}),p=await sdk.joinById(gm.roomId,{name:"P"}),other=await sdk.joinById(gm.roomId,{name:"O"});
    const watch=(room:Room)=>{
      const seen={sheet:undefined as Sheet|null|undefined,party:[] as PartySheet[],notices:[] as Notice[],combat:undefined as CombatViewV1|undefined,raw:""};
      room.onMessage(SHEET_VIEW,(m:Sheet|null)=>{seen.sheet=m;seen.raw+=JSON.stringify(m);});
      room.onMessage(SHEET_PARTY,(m:PartySheet[])=>{seen.party=m;seen.raw+="PARTY"+JSON.stringify(m);});
      room.onMessage(NOTICE,(m:Notice)=>seen.notices.push(m));
      room.onMessage(COMBAT_VIEW,(m:CombatViewV1)=>{seen.combat=m;});
      return seen;
    };
    const g=watch(gm),mine=watch(p),theirs=watch(other);
    const reply=async(send:()=>void)=>{const n=mine.notices.length;send();await until(()=>mine.notices.length>n);return mine.notices.at(-1)!;};
    await delay(300);
    assert.match((await reply(()=>p.send(SHEET_LEVELUP,{from:1,picks:{}}))).text,/Salve a ficha/);
    assert.equal((await reply(()=>p.send(SHEET_SAVE,{...fighter,hero:{subclass:"champion"}}))).ok,false,"a client cannot write guided choices");
    await delay(350);
    assert.equal((await reply(()=>p.send(SHEET_SAVE,fighter))).ok,true);
    const picks={"subclass-fighter":["champion"],"style-fighter":["defense"]};
    await delay(750);
    assert.match((await reply(()=>p.send(SHEET_LEVELUP,{from:4,picks:{"style-fighter":["defense"]}}))).text,/Subclasse/);
    await delay(750);
    assert.match((await reply(()=>p.send(SHEET_LEVELUP,{from:4,picks:{...picks,feat:["boon-of-fate"]}}))).text,/não pertence/);
    assert.equal(mine.sheet!.level,4);
    await delay(750);
    assert.equal((await reply(()=>p.send(SHEET_LEVELUP,{from:4,picks}))).ok,true);
    await until(()=>mine.sheet?.level===5);
    assert.equal(mine.sheet!.hero!.subclass,"champion");
    // The combat sheet starts from the same numbers and class.
    const me=()=>mine.combat!.fighters.find(f=>f.id===mine.combat!.you)!;
    await until(()=>me()?.build?.level===5);
    assert.equal(me().stats!.hpMax,44);assert.equal(me().hp,44);assert.equal(me().stats!.attack,6);assert.equal(me().stats!.damage,"1d8+3");
    // The same request again does not raise a second level.
    await delay(750);
    assert.match((await reply(()=>p.send(SHEET_LEVELUP,{from:4,picks}))).text,/ficha mudou/);
    assert.equal(mine.sheet!.level,5);
    // Editing by hand keeps what was chosen; changing class/level must use progression.
    const {hero,...plain}=mine.sheet!;
    await reply(()=>p.send(SHEET_SAVE,{...plain,abilities:{...plain.abilities,wis:12}}));
    assert.deepEqual(mine.sheet!.hero,hero);
    // The master sees the group; another player sees nothing of it.
    await until(()=>g.party.some(s=>s.sheet.hero?.subclass==="champion"));
    other.send(SHEET_GET,null);await until(()=>theirs.sheet===null);
    assert.ok(!theirs.raw.includes("champion")&&!theirs.raw.includes("PARTY"));
    // Not in the middle of a fight, and the wounded are not healed by a level.
    gm.send(COMBAT,{op:"hp",id:me().id,delta:-10});await until(()=>me().hp===34);
    await delay(200);gm.send(COMBAT,{op:"start"});await until(()=>mine.combat!.active);
    await delay(750);
    const six={feat:["ability-score-improvement"],"feat-ability-score-improvement-abilities":["str","str"]};
    assert.match((await reply(()=>p.send(SHEET_LEVELUP,{from:5,picks:six}))).text,/Termine o combate/);
    gm.send(COMBAT,{op:"end"});await until(()=>!mine.combat!.active);
    await delay(750);
    assert.equal((await reply(()=>p.send(SHEET_LEVELUP,{from:5,picks:six}))).ok,true);
    await until(()=>me().stats!.hpMax===52);
    assert.equal(me().hp,34);assert.equal(me().stats!.attack,7);assert.equal(me().stats!.damage,"1d8+4");
    await delay(350);
    assert.equal((await reply(()=>p.send(SHEET_SAVE,{...plain,classId:"wizard"}))).ok,false);
    assert.equal(mine.sheet!.hero!.subclass,"champion"); assert.equal(mine.sheet!.level,6);
  }finally{await server.gracefullyShutdown(false);}
});

test("a created character is checked by the server and enters combat with its own numbers",async()=>{
  const server=createGameServer();await server.listen(2592,"127.0.0.1");
  const sdk=new Client("ws://127.0.0.1:2592");
  try{
    const gm=await sdk.create(ROOM,{name:"GM"}),p=await sdk.joinById(gm.roomId,{name:"P"});
    let sheet:Sheet|null|undefined,combat:CombatViewV1|undefined;const notices:Notice[]=[];
    p.onMessage(SHEET_VIEW,(m:Sheet|null)=>{sheet=m;});p.onMessage(COMBAT_VIEW,(m:CombatViewV1)=>{combat=m;});p.onMessage(NOTICE,(m:Notice)=>notices.push(m));
    for(const type of [SHEET_VIEW,SHEET_PARTY,NOTICE,COMBAT_VIEW])gm.onMessage(type,()=>{});
    const reply=async(message:unknown)=>{const n=notices.length;p.send(SHEET_CREATE,message);await until(()=>notices.length>n);await delay(750);return notices.at(-1)!;};
    await delay(300);
    const creation={method:"array",scores:{str:15,dex:14,con:13,int:8,wis:10,cha:12},picks:{
      species:["dwarf"],class:["fighter"],background:["soldier"],"tool-soldier":["dice"],"boost-soldier":["str","str","con"],"skills-fighter":["perception","survival"],
      languages:["dwarvish","giant"],"style-fighter":["defense"],"masteries-fighter":["greatsword","flail","javelin"],"gear-fighter":["pack-0"],"gear-soldier":["pack-0"]}};
    assert.match((await reply({...creation,scores:{...creation.scores,dex:15}})).text,/uma vez/);
    assert.match((await reply({...creation,picks:{...creation.picks,"skills-fighter":["perception"]}})).text,/Falta escolher/);
    assert.equal(sheet??null,null);
    const done=await reply(creation);
    assert.equal(done.ok,true,done.text);
    await until(()=>sheet?.hero?.species==="dwarf");
    const me=()=>combat!.fighters.find(f=>f.id===combat!.you)!;
    await until(()=>me()?.stats?.hpMax===13);
    assert.deepEqual({...me().stats},{hpMax:13,ac:17,attack:5,damage:"2d6+3",initiative:2,speed:6,range:1});
    assert.equal(me().hp,13);assert.equal(me().build?.classId,"fighter");
  }finally{await server.gracefullyShutdown(false);}
});
