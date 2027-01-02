import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readdirSync,readFileSync,mkdirSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {Client} from "@colyseus/sdk";
import {ROOM,APPEARANCE_SET,POI_SAVE,POI_GET,POI_VIEW,POI_GM,DICE_ROLL,DICE_GET,DICE_HISTORY,type TableView} from "@gnobos/protocol";
import {DEFAULT_APPEARANCE} from "@gnobos/world/characters/appearance";
import {toAppearanceRef} from "@gnobos/world/characters/ref";
import {createGameServer} from "../src/server.ts";
import {parseBackup} from "../src/backup.ts";
import {mayExecute} from "../src/access.ts";
import {parseTableCommand} from "@gnobos/protocol";

const delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function until(fn:()=>boolean){for(let i=0;i<200;i++){if(fn())return;await delay(25);}assert.fail("No convergence");}
type State={toJSON():TableView};
const gmToken="g".repeat(48),playerToken="p".repeat(48);

test("a saved table resumes after a server restart, with roles and secrets intact; the built client is served",async()=>{
  const root=mkdtempSync(join(tmpdir(),"gnobos-"));
  const dataDir=join(root,"data"),clientDir=join(root,"dist");
  mkdirSync(clientDir);writeFileSync(join(clientDir,"index.html"),"<title>mesa</title>");writeFileSync(join(root,"private.txt"),"nope");
  const url="ws://127.0.0.1:2580",http="http://127.0.0.1:2580";
  let server=createGameServer({dataDir,clientDir});await server.listen(2580,"127.0.0.1");
  try{
    assert.match(await (await fetch(`${http}/?sala=x`)).text(),/mesa/);
    for(const path of ["/..%2fprivate.txt","/%2e%2e/private.txt"])
      assert.doesNotMatch(await (await fetch(http+path)).text(),/nope/);

    let sdk=new Client(url);
    const gm=await sdk.create<State>(ROOM,{name:"Mestra",token:gmToken});
    const p=await sdk.joinById<State>(gm.roomId,{name:"Pia",token:playerToken});
    const code=gm.roomId;
    const avatar=(room:typeof gm,id:string)=>room.state?.toJSON()?.players?.[id];
    await until(()=>!!avatar(gm,p.sessionId));
    const ref=toAppearanceRef({...DEFAULT_APPEARANCE,species:"dwarf"});
    p.send(APPEARANCE_SET,ref);
    p.send("move",{direction:"right"});
    await until(()=>avatar(gm,p.sessionId)?.appearanceId===ref.appearanceId&&avatar(gm,p.sessionId)!.moves===1);
    const position={x:avatar(gm,p.sessionId)!.x,y:avatar(gm,p.sessionId)!.y};
    gm.send(POI_SAVE,{schemaVersion:1,id:"mesa",points:[{id:"trap",kind:"sign",position:{x:1,y:1},range:1,visibility:"hidden",label:"SEGREDO",publicText:"",gmNotes:"SEGREDO-NOTA",actions:[],once:false}]});
    p.send(DICE_ROLL,{id:"r",expression:"d6",advantage:"normal",purpose:"free",visibility:"public"});
    await delay(2000);
    const files=readdirSync(dataDir);assert.deepEqual(files,[`${code}.json`]);
    const saved=readFileSync(join(dataDir,files[0]!),"utf8");
    assert.ok(!saved.includes(gmToken)&&!saved.includes(playerToken),"tokens are stored only as hashes");

    await server.gracefullyShutdown(false);
    server=createGameServer({dataDir,clientDir});await server.listen(2580,"127.0.0.1");
    sdk=new Client(url);
    // A stranger cannot wake the table or take it over.
    await assert.rejects(sdk.create(ROOM,{campaign:code,token:"x".repeat(48)}));
    await assert.rejects(sdk.create(ROOM,{campaign:"../../etc",token:gmToken}));
    // The player wakes it first and must not become the master.
    const back=await sdk.create<State>(ROOM,{campaign:code,token:playerToken});
    assert.equal(back.roomId,code);
    await until(()=>!!avatar(back,back.sessionId));
    const me=avatar(back,back.sessionId)!;
    assert.deepEqual([me.role,me.name,me.appearanceId,me.x,me.y],["player","Pia",ref.appearanceId,position.x,position.y]);
    await assert.rejects(sdk.create(ROOM,{campaign:code,token:gmToken}),"a live table is not opened twice");
    const got:Record<string,any>={};
    for(const type of [POI_VIEW,POI_GM,DICE_HISTORY])back.onMessage(type,(m:unknown)=>{got[type]=m;});
    back.send(POI_GET,null);back.send(DICE_GET,null);
    await until(()=>!!got[POI_VIEW]&&got[DICE_HISTORY]?.length===1);
    assert.equal(got[DICE_HISTORY][0].actorName,"Pia");
    assert.equal(got[POI_GM],undefined);
    assert.ok(!JSON.stringify(got[POI_VIEW]).includes("SEGREDO"));
    const master=await sdk.joinById<State>(code,{token:gmToken});
    let secret:any;master.onMessage(POI_GM,(m:unknown)=>{secret=m;});
    await until(()=>avatar(master,master.sessionId)?.role==="gm");
    assert.equal(avatar(master,master.sessionId)!.name,"Mestra");
    await delay(250);master.send(POI_GET,null);
    await until(()=>secret?.scene.points[0]?.gmNotes==="SEGREDO-NOTA");
    // A copy of the player's token in a second tab is only a guest.
    const guest=await sdk.joinById<State>(code,{name:"Aba",token:playerToken});
    await until(()=>avatar(guest,guest.sessionId)?.role==="player");
    assert.notEqual(avatar(guest,guest.sessionId)!.appearanceId,ref.appearanceId);
    await guest.leave();await master.leave();await back.leave();
  }finally{await server.gracefullyShutdown(false);rmSync(root,{recursive:true,force:true});}
});

test("a dropped seat returns to its owner, and new tables need the server password",async()=>{
  const server=createGameServer({createPassword:"segredo"});await server.listen(2582,"127.0.0.1");
  try{
    const sdk=new Client("ws://127.0.0.1:2582");
    await assert.rejects(sdk.create(ROOM,{token:gmToken}));
    await assert.rejects(sdk.create(ROOM,{token:gmToken,password:"errada",createPassword:""}));
    const gm=await sdk.create<State>(ROOM,{name:"Mestra",token:gmToken,password:"segredo"});
    const p=await sdk.joinById<State>(gm.roomId,{name:"Pia",token:playerToken});
    const code=gm.roomId,old=gm.sessionId;
    const view=()=>p.state?.toJSON()?.players??{};
    await until(()=>!!view()[old]);
    // Like closing the page: the connection goes without a goodbye.
    gm.reconnection.enabled=false;
    void gm.leave(false);
    await until(()=>view()[old]?.connected===false);
    const again=await sdk.joinById<State>(code,{token:gmToken});
    await until(()=>view()[again.sessionId]?.role==="gm"&&!view()[old]);
    assert.equal(view()[again.sessionId]!.name,"Mestra");
    assert.equal(Object.keys(view()).length,2);
    await again.leave();await p.leave();
  }finally{await server.gracefullyShutdown(false);}
});

test("backup commands are for the master only and uploaded files are checked", () => {
  for (const [type, payload] of [["backup:get", null], ["backup:put", { index: 0, total: 1, part: "x", key: "" }]] as const) {
    const command = parseTableCommand(type, payload)!;
    assert.equal(mayExecute(command, "player", "gm", true), false);
    assert.equal(mayExecute(command, "gm", "gm", true), true);
  }
  assert.equal(parseTableCommand("backup:put", { index: 1, total: 1, part: "x", key: "" }), undefined);
  assert.equal(parseTableCommand("backup:put", { index: 0, total: 1000, part: "x", key: "" }), undefined);
  for (const text of ["", "{}", "null", JSON.stringify({ kind: "gnobos-backup", version: 1, campaign: { version: 1, code: "../etc" }, audio: [] })]) assert.equal(parseBackup(text), undefined);
});
