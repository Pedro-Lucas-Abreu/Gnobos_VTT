import {test} from "node:test";
import assert from "node:assert/strict";
import {deflateSync,crc32} from "node:zlib";
import {Client} from "@colyseus/sdk";
import {
  ROOM,SPRITE_SET,SPRITE_GET,SPRITE_DATA,SPRITE_RESULT,SPELL_CAST,SPELL_EFFECT,POI_GET,POI_SAVE,POI_INTERACT,POI_OVERRIDE,POI_VIEW,POI_GM,NOTICE,type TableView,
} from "@gnobos/protocol";
import {makeSprite} from "@gnobos/world/characters/appearance";
import {createGameServer} from "../src/server.ts";

const delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function until(fn:()=>boolean){for(let i=0;i<200;i++){if(fn())return;await delay(25);}assert.fail("State did not converge");}
function png(width:number,height:number){
  const chunk=(type:string,body:Buffer)=>{const head=Buffer.alloc(8);head.writeUInt32BE(body.length);head.write(type,4);const sum=Buffer.alloc(4);sum.writeUInt32BE(crc32(Buffer.concat([head.subarray(4),body])));return Buffer.concat([head,body,sum]);};
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(width);ihdr.writeUInt32BE(height,4);ihdr[8]=8;ihdr[9]=6;
  const data=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",ihdr),chunk("IDAT",deflateSync(Buffer.alloc((width*4+1)*height))),chunk("IEND",Buffer.alloc(0))]);
  return "data:image/png;base64,"+data.toString("base64");
}

test("table features: sprites, spells and points of interest stay authoritative and private",async()=>{
  const server=createGameServer();await server.listen(2578,"127.0.0.1");
  const sdk=new Client("ws://127.0.0.1:2578");
  type State={toJSON():TableView};
  try{
    const gm=await sdk.create<State>(ROOM,{name:"GM"});
    const p=await sdk.joinById<State>(gm.roomId,{name:"P"});
    const got:Record<string,any[]>={};const all:string[]=[];
    for(const [who,room] of [["gm",gm],["p",p]] as const)for(const type of [SPRITE_DATA,SPRITE_RESULT,SPELL_EFFECT,POI_VIEW,POI_GM,NOTICE]){
      got[who+type]=[];room.onMessage(type,(m:unknown)=>{got[who+type]!.push(m);if(who==="p")all.push(JSON.stringify(m));});
    }
    const last=(key:string)=>got[key]!.at(-1);
    const avatar=(id:string)=>gm.state?.toJSON()?.players?.[id];
    await until(()=>!!avatar(p.sessionId));

    // Sprites: invalid payloads change nothing; a valid one is shared by hash.
    p.send(SPRITE_SET,{kind:"sprite"});
    await until(()=>last("p"+SPRITE_RESULT)?.ok===false);
    assert.equal(avatar(p.sessionId)!.appearanceId,"");
    await delay(3100);
    p.send(SPRITE_SET,makeSprite(png(8,8),"static"));
    await until(()=>/^sprite:[0-9a-f]{32}$/.test(avatar(p.sessionId)!.appearanceId??""));
    gm.send(SPRITE_GET,{id:avatar(p.sessionId)!.appearanceId});
    await until(()=>last("gm"+SPRITE_DATA)?.sprite.image.width===8);

    // Spells: caster comes from the session, forged fields and off-map targets are rejected.
    const spell={name:"Luz",level:0,visual:"circle",color:"#ffffff",x:2,y:2};
    p.send(SPELL_CAST,{...spell,caster:"GM"});p.send(SPELL_CAST,{...spell,x:999});
    await delay(200);assert.equal(got["gm"+SPELL_EFFECT]!.length,0);
    await delay(1000);p.send(SPELL_CAST,spell);
    await until(()=>last("gm"+SPELL_EFFECT)?.caster==="P");

    // Points of interest.
    const me=avatar(p.sessionId)!;
    const scene={schemaVersion:1,id:"mesa",points:[
      {id:"pedestal",kind:"puzzle",position:{x:me.x,y:me.y},range:1,visibility:"public",label:"Pedestal",publicText:"Quem brilha?",gmNotes:"SEGREDO-NOTA",
        condition:{type:"answer",value:"SEGREDO-LUA"},actions:[{type:"reveal",poiId:"bau"},{type:"message",text:"Abriu."}],once:true},
      {id:"bau",kind:"chest",position:{x:0,y:0},range:20,visibility:"hidden",label:"SEGREDO-BAU",publicText:"",gmNotes:"",actions:[],once:false},
    ]};
    p.send(POI_SAVE,scene);p.send(POI_OVERRIDE,{poiId:"bau",operation:"reveal",expectedRevision:0});
    p.send(POI_GET,null);
    await until(()=>got["p"+POI_VIEW]!.length>0);
    assert.equal(last("p"+POI_VIEW).points.length,0);
    gm.send(POI_SAVE,scene);
    await until(()=>last("p"+POI_VIEW)?.points.length===1);
    assert.equal(got["p"+POI_GM]!.length,0);
    assert.ok(!all.join("").includes("SEGREDO"),"hidden data must not reach the player");
    const revision=last("p"+POI_VIEW).revision;
    p.send(POI_INTERACT,{poiId:"pedestal",expectedRevision:revision,answer:"errado"});
    await until(()=>last("p"+NOTICE)?.text==="Nada acontece.");
    await delay(800);
    p.send(POI_INTERACT,{poiId:"pedestal",expectedRevision:revision,answer:"SEGREDO-LUA"});
    await until(()=>last("p"+POI_VIEW)?.points.length===2);
    await until(()=>last("p"+NOTICE)?.text==="Abriu.");
    assert.ok(!all.join("").includes("SEGREDO-NOTA"));
    // A used reward survives an edit, and returns to its source when its holder leaves.
    const box={schemaVersion:1,id:"mesa",points:[{id:"caixa",kind:"chest",position:{x:me.x,y:me.y},range:1,visibility:"public",
      label:"Caixa",publicText:"",gmNotes:"",actions:[{type:"grantItem",itemId:"chave"}],once:true}]};
    await delay(100);gm.send(POI_SAVE,box);
    await until(()=>last("p"+POI_VIEW)?.points[0]?.id==="caixa");
    await delay(800);
    p.send(POI_INTERACT,{poiId:"caixa",expectedRevision:last("p"+POI_VIEW).revision});
    await until(()=>last("p"+POI_VIEW).items.includes("chave"));
    await delay(100);gm.send(POI_SAVE,{...box,points:[{...box.points[0],label:"Caixa velha"}]});
    await until(()=>last("gm"+POI_VIEW)?.points[0]?.label==="Caixa velha");
    assert.equal(last("gm"+POI_VIEW).points[0].used,true);
    await p.leave();
    await until(()=>last("gm"+POI_VIEW)?.points[0]?.used===false);
    await gm.leave();
  }finally{await server.gracefullyShutdown(false);}
});
