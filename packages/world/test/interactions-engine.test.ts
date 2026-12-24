import test from "node:test";
import assert from "node:assert/strict";
import {initialPoiState,interact,projectPoi,overridePoi} from "../src/interactions/engine.ts";
import {puzzleScene} from "../src/interactions/fixture.ts";
import {validatePoiScene} from "../src/interactions/validate.ts";
import type {TrustedActor} from "../src/interactions/model.ts";

const player:TrustedActor={id:"p1",role:"player",position:{x:2,y:2}};
test("public projection only contains visible, allowlisted data, never conditions or notes",()=>{
  const state=initialPoiState(puzzleScene);
  const view=projectPoi(puzzleScene,state,player.id);
  assert.deepEqual(view.points.map(p=>p.id),["puzzle","door"]);
  const serialized=JSON.stringify(view);
  for(const secret of ["gmNotes","condition","actions","lua","chest","chave-prata","gravura"])assert.ok(!serialized.includes(secret),secret);
  assert.deepEqual(Object.keys(view.points[0]!),["id","kind","position","range","label","text","open","used"]);
});
test("puzzle success reveals chest and only one player collects the key, then opens door",()=>{
  const initial=initialPoiState(puzzleScene);
  const wrong=interact(puzzleScene,initial,player,{poiId:"puzzle",expectedRevision:0,answer:"sol"});
  assert.equal(wrong.ok,false);assert.equal(wrong.state,initial);
  const solved=interact(puzzleScene,initial,player,{poiId:"puzzle",expectedRevision:0,answer:"lua"});assert.ok(solved.ok);
  assert.equal(projectPoi(puzzleScene,solved.state,player.id).points.length,3);
  const collect=interact(puzzleScene,solved.state,player,{poiId:"chest",expectedRevision:1});assert.ok(collect.ok);
  const other:TrustedActor={...player,id:"p2"};
  assert.deepEqual(projectPoi(puzzleScene,collect.state,other.id).items,[]);
  assert.deepEqual(projectPoi(puzzleScene,collect.state,player.id).items,["chave-prata"]);
  const race=interact(puzzleScene,collect.state,other,{poiId:"chest",expectedRevision:1});assert.ok(!race.ok);assert.equal(race.reason,"stale");
  const retry=interact(puzzleScene,collect.state,other,{poiId:"chest",expectedRevision:2});assert.ok(!retry.ok);assert.equal(retry.reason,"unavailable");
  const door=interact(puzzleScene,collect.state,{...player,position:{x:4,y:2}},{poiId:"door",expectedRevision:2});assert.ok(door.ok);
  assert.equal(projectPoi(puzzleScene,door.state,player.id).points.find(p=>p.id==="door")?.open,true);
  assert.deepEqual(projectPoi(puzzleScene,door.state,player.id).items,[]);
  assert.equal(initial.revision,0);
});
test("hidden and out-of-reach IDs are unavailable; players cannot override",()=>{
  const state=initialPoiState(puzzleScene);
  for(const poiId of ["door","chest","missing"]) {
    const result=interact(puzzleScene,state,player,{poiId,expectedRevision:0});
    assert.ok(!result.ok);assert.equal(result.reason,"unavailable");assert.equal(result.state,state);
  }
  const denied=overridePoi(puzzleScene,state,player,"chest","reveal",0);assert.ok(!denied.ok);
  const gm=overridePoi(puzzleScene,state,{...player,role:"gm"},"chest","reveal",0);assert.ok(gm.ok);
  assert.ok(projectPoi(puzzleScene,gm.state,player.id).points.some(p=>p.id==="chest"));
});
test("invalid action and reference refused; unknown fields not propagated",()=>{
  const point=puzzleScene.points[0]!;
  for(const actions of [[{type:"eval",script:"anything"}],[{type:"reveal",poiId:"missing"}],[{type:"open",poiId:"puzzle"}]])
    assert.throws(()=>validatePoiScene({...puzzleScene,points:[{...point,actions}]}));
  assert.throws(()=>validatePoiScene({...puzzleScene,points:[point,point]}));
  assert.throws(()=>validatePoiScene({...puzzleScene,points:[{...point,condition:{type:"all",conditions:[]}}]}));
  assert.throws(()=>validatePoiScene({...puzzleScene,points:[{...puzzleScene.points[1],once:false}]}));
  const parsed=validatePoiScene({...puzzleScene,rootSecret:"secret",points:puzzleScene.points.map(p=>({...p,extra:42}))});
  assert.equal(JSON.stringify(parsed).includes("rootSecret"),false);assert.equal(JSON.stringify(parsed).includes("extra"),false);
});
test("failed consume leaves no reward, flag, or revision change",()=>{
  const scene=validatePoiScene({schemaVersion:1,id:"x",points:[{...puzzleScene.points[0],condition:undefined,actions:[
    {type:"setFlag",flagId:"f"},{type:"grantItem",itemId:"reward"},{type:"consumeItem",itemId:"missing"}]}]});
  const initial=initialPoiState(scene);
  const failed=interact(scene,initial,player,{poiId:"puzzle",expectedRevision:0});
  assert.ok(!failed.ok);assert.equal(failed.reason,"action");assert.equal(failed.state,initial);
});
test("AND/OR, flag transitions and bounded condition structure have no implicit event chaining",()=>{
  const point=puzzleScene.points[0]!;
  const scene=validatePoiScene({schemaVersion:1,id:"x",points:[
    {...point,id:"switch",condition:undefined,actions:[{type:"setFlag",flagId:"enabled"},{type:"reveal",poiId:"target"}]},
    {...point,id:"target",visibility:"hidden",condition:{type:"all",conditions:[{type:"flag",flagId:"enabled"},{type:"any",conditions:[{type:"answer",value:"yes"},{type:"hasItem",itemId:"special"}]}]},actions:[{type:"grantItem",itemId:"reward"}]},
  ]});
  const initial=initialPoiState(scene);
  const first=interact(scene,initial,player,{poiId:"switch",expectedRevision:0});assert.ok(first.ok);
  assert.deepEqual(projectPoi(scene,first.state,player.id).items,[]); // reveal does not run target
  assert.ok(!JSON.stringify(projectPoi(scene,first.state,player.id)).includes("enabled"));
  const second=interact(scene,first.state,player,{poiId:"target",expectedRevision:1,answer:"yes"});assert.ok(second.ok);
  assert.deepEqual(projectPoi(scene,second.state,player.id).items,["reward"]);
  let deep:unknown={type:"answer",value:"x"};for(let i=0;i<7;i++)deep={type:"all",conditions:[deep]};
  assert.throws(()=>validatePoiScene({...scene,points:[{...point,condition:deep,actions:[]}]}),/profunda/);
  assert.throws(()=>validatePoiScene({...scene,points:[{...point,actions:[{type:"trigger",poiId:"target"}]}]}),/desconhecida/);
});
