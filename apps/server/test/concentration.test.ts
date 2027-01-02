import { test } from "node:test";
import assert from "node:assert/strict";
import { Client } from "@colyseus/sdk";
import { DICE_RESULT, NOTICE, ROOM, SHEET_LEVELUP, SHEET_ROLL, SHEET_SAVE, SHEET_VIEW, emptySheet, resolveCheck, type Notice, type Picks, type Sheet } from "@gnobos/protocol";
import type { RollRecord } from "../../../packages/rules/src/dice/roller.ts";
import { planLevelUp } from "../../../packages/rules/src/progression/level-up.ts";
import { sheetCheckAdvantage } from "../../../packages/rules/src/progression/checks.ts";
import { hasWarCaster } from "../../../packages/rules/src/progression/feat-mechanics.ts";
import { createGameServer } from "../src/server.ts";

const wizard:Sheet={...emptySheet(),classId:"wizard",level:3,abilities:{str:10,dex:14,con:14,int:15,wis:12,cha:10},saves:["int","wis","con"]};
const delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function until(fn:()=>boolean){for(let n=0;n<200;n++){if(fn())return;await delay(25);}assert.fail("State did not converge");}
function choices(sheet:Sheet):Picks{
  const picks:Record<string,string[]>={feat:["hb-f-war-caster"]};
  for(let n=0;n<40;n++){
    const plan=planLevelUp(sheet,picks,"wizard");
    const next=plan.choices.find(c=>c.picked.length<c.min);
    if(!next){assert.deepEqual(plan.refused,[]);return picks;}
    const avail=next.options.filter(o=>!o.locked&&next.picked.filter(id=>id===o.id).length<(o.times??1));
    const selected=next.id.includes("war-caster")?avail.find(o=>o.id==="int")??avail[0]:avail[0];
    assert.ok(selected,next.id);
    picks[next.id]=[...next.picked,selected.id];
  }
  assert.fail("Required choices did not converge");
}

test("concentration uses Constitution and applies exhaustion; ordinary saves are distinct",()=>{
  assert.deepEqual(resolveCheck(wizard,{kind:"concentration",key:"con"},2),{expression:"1d20+2",label:"Concentração",purpose:"save"});
  assert.equal(resolveCheck(wizard,{kind:"concentration",key:"wis"}),undefined);
  assert.equal(sheetCheckAdvantage(wizard,"concentration","normal"),"normal");
  assert.throws(()=>sheetCheckAdvantage(wizard,"concentration","fake"),/Modo/);
});

test("a server-validated War Caster gains advantage only on concentration, canceled by disadvantage",async()=>{
  const server=createGameServer();await server.listen(2607,"127.0.0.1");
  const sdk=new Client("ws://127.0.0.1:2607");
  try{
    const gm=await sdk.create(ROOM,{name:"GM"}),p=await sdk.joinById(gm.roomId,{name:"P"});
    let sheet:Sheet|null|undefined;const notices:Notice[]=[],results:{id:string;record?:RollRecord;error?:string}[]=[];
    p.onMessage(SHEET_VIEW,(m:Sheet|null)=>sheet=m);
    p.onMessage(NOTICE,(m:Notice)=>notices.push(m));
    p.onMessage(DICE_RESULT,(m)=>results.push(m));
    const reply=async(type:string,body:unknown)=>{const n=notices.length;p.send(type,body);await until(()=>notices.length>n);return notices.at(-1)!;};
    const roll=async(id:string,kind:string,advantage:string)=>{p.send(SHEET_ROLL,{id,kind,key:"con",advantage,visibility:"public"});await until(()=>results.some(r=>r.id===id));const r=results.find(r=>r.id===id)!;assert.ok(r.record,r.error);await delay(550);return r.record!.result;};
    await delay(300);
    assert.equal((await reply(SHEET_SAVE,wizard)).ok,true);
    assert.equal((await roll("before","concentration","normal")).dice[0]!.values.length,1);
    const picks=choices(sheet!);
    const advanced=await reply(SHEET_LEVELUP,{from:3,classId:"wizard",picks});
    assert.equal(advanced.ok,true,advanced.text);await until(()=>sheet?.level===4);
    assert.ok(hasWarCaster(sheet!));
    assert.equal(sheet!.abilities.int,16);
    const concentration=await roll("concentration","concentration","normal");
    assert.equal(concentration.canonical,"2d20kh1+4");
    assert.equal(concentration.dice[0]!.values.length,2);
    assert.equal((await roll("ordinary","save","normal")).canonical,"1d20+4");
    assert.equal((await roll("cancel","concentration","disadvantage")).canonical,"1d20+4");
    assert.equal((await roll("stack","concentration","advantage")).canonical,"2d20kh1+4");
  }finally{await server.gracefullyShutdown(false);}
});
