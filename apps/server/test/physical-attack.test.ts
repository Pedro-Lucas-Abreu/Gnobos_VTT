import { test } from "node:test";
import assert from "node:assert/strict";
import { emptySheet, type CombatImpact } from "@gnobos/protocol";
import { makeGrid } from "@gnobos/world/terrain";
import { Combat } from "../src/combat.ts";
import { playerImpact } from "../src/impact.ts";
import { strikeContact, strikeLunge } from "../../web/src/core/strike-animation.ts";

const gm={id:"gm",gm:true,paused:false};
const stats={hpMax:300,ac:15,attack:4,damage:"1d6",initiative:20,speed:6,range:1};

test("physical attacks select a style from the weapon, damage type and reach",()=>{
  for(const row of [
    {damageType:"slashing",range:1,style:"slash",distance:1},
    {damageType:"piercing",range:2,style:"thrust",distance:2},
    {damageType:"bludgeoning",range:1,style:"blunt",distance:1},
    {damageType:"piercing",range:4,style:"projectile",distance:3},
    {damageType:"piercing",range:1,style:"projectile",distance:1,bow:true},
  ] as const){
    const impacts:CombatImpact[]=[];
    const heroes=[{id:"ana",name:"Ana",x:3,y:4}];
    const combat=new Combat({
      heroes:()=>heroes,grid:()=>makeGrid(18,12),seen:()=>true,impact:i=>impacts.push(i),
      ...("bow" in row ? {sheetOf:()=>({...emptySheet(),attacks:[
        {name:"Arco longo",ability:"dex" as const,damage:"1d8",bonus:0,proficient:true},
      ]})} : {}),
    });
    combat.apply(gm,{op:"stats",id:"ana",stats:{...stats,range:row.range,damageType:row.damageType}});
    combat.apply(gm,{op:"npc:add",name:"Alvo",x:3+row.distance,y:4,stats:{...stats,initiative:-20}});
    const foe=combat.viewFor(gm.id,true).fighters.find(f=>f.kind==="npc")!;
    assert.equal(combat.apply(gm,{op:"attack",target:foe.id}),"Aguarde o seu turno.");
    assert.equal(impacts.length,0);
    combat.apply(gm,{op:"start"});
    assert.equal(combat.apply(gm,{op:"attack",target:foe.id}),undefined);
    assert.equal(impacts.length,1);
    assert.deepEqual(impacts[0]?.strike,{from:{x:3,y:4},style:row.style});
    assert.equal(impacts[0]?.x,3+row.distance);
    assert.equal(combat.viewFor(gm.id,true).resources?.action,0);
  }
});

test("a player receives no origin or weapon style from fog, or impact on a hidden target",()=>{
  const impact:CombatImpact={x:7,y:4,kind:"damage",amount:8,critical:false,strike:{from:{x:3,y:4},style:"projectile"}};
  assert.deepEqual(playerImpact(impact,cell=>cell.x===7),{x:7,y:4,kind:"damage",amount:8,critical:false});
  assert.equal(playerImpact(impact,cell=>cell.x===3),undefined);
  assert.equal(playerImpact(impact,()=>true),impact);
});

test("melee and projectiles converge on the impact time, then return the token to its cell",()=>{
  for(const style of ["slash","blunt","thrust","projectile"] as const){
    const contact=strikeContact(style);
    assert.equal(strikeLunge(-1,style),0);
    assert.ok(strikeLunge(40,style)<0);
    assert.ok(strikeLunge(contact,style)>strikeLunge(contact+80,style));
    assert.equal(strikeLunge(contact+160,style),0);
  }
});
