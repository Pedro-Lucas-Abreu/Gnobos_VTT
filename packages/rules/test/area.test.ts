import {parseTableCommand} from "../../protocol/src/index.ts";
import {test} from "node:test";
import assert from "node:assert/strict";
import {spellArea,spellCells,spellHit,upcastDice,parseCombatOp} from "../../protocol/src/index.ts";
import {makeGrid} from "../../world/src/terrain.ts";
import {reachedCells} from "../../world/src/maps/lighting.ts";

test("areas are read from the SRD wording and from Portuguese",()=>{
  assert.deepEqual(spellArea("20-foot-radius Sphere",false),{shape:"sphere",size:4});
  assert.deepEqual(spellArea("60-foot Cone",true),{shape:"cone",size:12});
  assert.deepEqual(spellArea("a 100-foot-long, 5-foot-wide Line blasts out",true),{shape:"line",size:20});
  assert.deepEqual(spellArea("15-foot Cube",true),{shape:"wave",size:3});
  assert.deepEqual(spellArea("15-foot Emanation",true),{shape:"emanation",size:3});
  assert.deepEqual(spellArea("Um cone de 4,5 m de chamas.",true),{shape:"cone",size:3});
  assert.deepEqual(spellArea("Explode numa esfera com 6 metros.",false),{shape:"sphere",size:4});
  assert.equal(spellArea("A bolt of fire hits one creature.",false),undefined);
});

test("each shape covers the expected squares",()=>{
  const from={x:10,y:10},east={x:14,y:10},keys=(c:{x:number;y:number}[])=>new Set(c.map(p=>`${p.x},${p.y}`));
  const line=keys(spellCells({shape:"line",size:6},from,east));
  assert.equal(line.size,6);assert.ok(line.has("16,10")&&!line.has("10,10"));
  const cone=keys(spellCells({shape:"cone",size:3},from,east));
  assert.ok(cone.has("13,11")&&cone.has("13,9")&&!cone.has("9,10"));
  const wave=spellCells({shape:"wave",size:3},from,{x:10,y:2});
  assert.equal(wave.length,9);assert.ok(wave.every(c=>c.y<10&&Math.abs(c.x-10)<=1));
  assert.ok(!keys(spellCells({shape:"emanation",size:2},from,from)).has("10,10"));
  assert.ok(keys(spellCells({shape:"sphere",size:2},from,east)).has("14,12"));
  assert.ok(spellCells({shape:"cone",size:3},from,from,true).length,"aiming at oneself still gives a direction");
});

test("walls cut the area off",()=>{
  const open=makeGrid(12,5);
  // A wall down column 5.
  const walled={...open,cells:open.cells.map((t,i)=>i%12===5?3 as const:t)};
  const ball=spellCells({shape:"sphere",size:4},{x:1,y:2},{x:3,y:2});
  const left=reachedCells(walled,{x:3,y:2},ball);
  assert.ok(reachedCells(open,{x:3,y:2},ball).some(c=>c.x===7));
  assert.ok(left.length&&left.every(c=>c.x<5));
});

test("reads what a spell does to those caught",()=>{
  assert.deepEqual(spellHit({kind:"save",ability:"dexterity",damage:"8d6 Fire"},"or half as much damage on a successful one"),{dice:"8d6",type:"fire",save:"dex",half:true});
  assert.deepEqual(spellHit({kind:"save",ability:"constitution",damage:"2d6 + 2 fogo"},"sem nada"),{dice:"2d6+2",type:"fire",save:"con",half:false});
  assert.equal(spellHit({kind:"utility",damage:""},""),undefined);
});

test("the blast command is parsed strictly",()=>{
  const blast={op:"blast",name:"Bola de Fogo",dice:"8d6",type:"fire",save:"dex",dc:15,half:true,targets:[{id:"a",outcome:"roll"}]};
  assert.ok(parseCombatOp(blast));
  assert.equal(parseCombatOp({...blast,dice:"999d6"}),undefined);
  assert.equal(parseCombatOp({...blast,targets:[{id:"a",outcome:"roll"},{id:"a",outcome:"fail"}]}),undefined);
  assert.equal(parseCombatOp({...blast,targets:[]}),undefined);
});

test("a higher slot adds the dice the text promises",()=>{
  assert.equal(upcastDice("8d6","The damage increases by 1d6 for each spell slot level above 3.",3,5),"10d6");
  assert.equal(upcastDice("2d8+3","O dano aumenta em 1d8 por nível de espaço acima do 1º.",1,3),"4d8+3");
  assert.equal(upcastDice("3d8","The damage increases by 1d8 for every two slot levels above 2.",2,5),"4d8");
  assert.equal(upcastDice("8d6","One additional bolt for each spell slot level above 6.",6,8),"8d6");
  assert.equal(upcastDice("8d6","The damage increases by 1d10 for each slot level above 3.",3,5),"8d6");
});

test("the area of a cast is validated",()=>{
  const cast={name:"Bola de Fogo",level:3,visual:"burst",color:"#ff8c3b",x:1,y:1};
  assert.ok(parseTableCommand("spell:cast",{...cast,area:{shape:"sphere",size:4}}));
  assert.equal(parseTableCommand("spell:cast",{...cast,area:{shape:"sphere",size:400}}),undefined);
  assert.equal(parseTableCommand("spell:cast",{...cast,area:{shape:"blob",size:1}}),undefined);
});
