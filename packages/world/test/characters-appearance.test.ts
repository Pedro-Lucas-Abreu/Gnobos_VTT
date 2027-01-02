import {test} from "node:test";
import assert from "node:assert/strict";
import {deflateSync} from "node:zlib";
import {
 DEFAULT_APPEARANCE,SPECIES,DIRECTIONS,validateAppearance,makeSprite,pngFromDataUrl,writeAppearance,readAppearance,spriteFrame
} from "../src/characters/appearance.ts";
import {composeCharacter,TOKEN_SIZE} from "../src/characters/pixels.ts";
function chunk(name:string,data:Buffer){
  const payload=Buffer.concat([Buffer.from(name),data]);
  let crc=0xffffffff;
  for(const byte of payload){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  const len=Buffer.alloc(4),sum=Buffer.alloc(4);len.writeUInt32BE(data.length);sum.writeUInt32BE((crc^0xffffffff)>>>0);
  return Buffer.concat([len,payload,sum]);
}
function png(width:number,height:number){
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(width);ihdr.writeUInt32BE(height,4);ihdr[8]=8;ihdr[9]=6;
  const encoded=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",ihdr),
    chunk("IDAT",deflateSync(Buffer.alloc(height*(width*4+1)))),chunk("IEND",Buffer.alloc(0))]);
  return "data:image/png;base64,"+encoded.toString("base64");
}
test("modular appearance is reproducible and each layer changes visible geometry",()=>{
 const a=validateAppearance(DEFAULT_APPEARANCE);
 assert.deepEqual(readAppearance(writeAppearance(a)),a);
 const base=composeCharacter(DEFAULT_APPEARANCE,"south","idle",0);
 for(const patch of [{species:"elf"},{hair:"braid"},{outfit:"armor"},{weapon:"staff"},{accessory:"shield"},{skinColor:"#70452f"}] as const){
  assert.notDeepEqual(composeCharacter({...DEFAULT_APPEARANCE,...patch},"south","idle",0),base);
 }
 assert.deepEqual(composeCharacter(DEFAULT_APPEARANCE,"south","idle",0),base);
});
test("all species, directions and animation frames stay inside pixel token",()=>{
 for(const species of SPECIES)for(const direction of DIRECTIONS)for(let t=0;t<700;t+=125){
 const pixels=composeCharacter({...DEFAULT_APPEARANCE,species},direction,"walk",t);
 assert.ok(pixels.length>20);
 for(const r of pixels)assert.ok(r.x>=0&&r.y>=0&&r.width>0&&r.height>0&&r.x+r.width<=TOKEN_SIZE&&r.y+r.height<=TOKEN_SIZE);
 }
 assert.notDeepEqual(composeCharacter(DEFAULT_APPEARANCE,"south","walk",125),composeCharacter(DEFAULT_APPEARANCE,"south","walk",0));
 assert.notDeepEqual(composeCharacter(DEFAULT_APPEARANCE,"south","idle",0),composeCharacter(DEFAULT_APPEARANCE,"north","idle",0));
});
test("validation rejects untrusted catalog, color, options, versions and strips extra fields",()=>{
 for(const patch of [{catalogId:"unknown"},{species:"dragon"},{hairColor:"url(x)"},{schemaVersion:4}]){
  assert.throws(()=>validateAppearance({...DEFAULT_APPEARANCE,...patch}));
 }
 assert.deepEqual(validateAppearance({...DEFAULT_APPEARANCE,hidden:"secret"}),DEFAULT_APPEARANCE);
});
test("PNG static sprites use full image in every direction; credits are preserved",()=>{
 const url=png(24,16),a=makeSprite(url,"static",undefined,undefined,8,"Example author");
 assert.deepEqual(pngFromDataUrl(url),{width:24,height:16});
 assert.deepEqual(spriteFrame(a,"north","walk",1000),{x:0,y:0,width:24,height:16});
 assert.deepEqual(readAppearance(writeAppearance(a)),a);
});
test("rows preset loops across frames and selects direction",()=>{
 const a=makeSprite(png(96,128),"rows",32,32,4);
 assert.deepEqual(spriteFrame(a,"west","walk",250),{x:32,y:32,width:32,height:32});
 assert.deepEqual(spriteFrame(a,"east","walk",750),{x:0,y:64,width:32,height:32});
 assert.deepEqual(spriteFrame(a,"north","idle",999),{x:0,y:96,width:32,height:32});
});
test("LPC template maps classic walking rows and validates grid",()=>{
 const a=makeSprite(png(832,1344),"lpc");
 assert.equal(a.clips.south.walk.frames.length,9);
 assert.equal(a.clips.north.walk.frames[0]!.y,8);
 assert.equal(a.clips.east.walk.frames[0]!.y,11);
 assert.equal(a.clips.south.walk.frames[0]!.y,10);
 assert.throws(()=>makeSprite(png(64,64),"lpc"));
});
test("bad dimensions, bad manifest and malformed PNG rejected",()=>{
 assert.throws(()=>makeSprite(png(96,64),"rows",32,32));
 assert.throws(()=>makeSprite(png(96,128),"rows",31,32));
 assert.throws(()=>makeSprite(png(96,128),"rows",32,32,31));
 assert.throws(()=>makeSprite("data:image/svg+xml;base64,AAAA","static"));
 assert.throws(()=>makeSprite("data:image/png;base64,AAAA","static"));
 const u=png(32,32),a=makeSprite(u,"static");
 assert.throws(()=>validateAppearance({...a,image:{...a.image,width:33}}));
 assert.throws(()=>validateAppearance({...a,clips:{...a.clips,south:{idle:{fps:4,frames:[{x:1,y:0}]},walk:a.clips.south.walk}}}));
 assert.throws(()=>readAppearance(" ".repeat(1_500_001)));
});
