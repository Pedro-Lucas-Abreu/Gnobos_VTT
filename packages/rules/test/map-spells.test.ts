import {test} from "node:test";
import assert from "node:assert/strict";
import {makeGrid,paint,WALL} from "../../world/src/terrain.ts";
import {parseStats} from "../../protocol/src/index.ts";
import {loadMonsters2024,dragonBreath} from "../src/monsters2024.ts";
import {catalogSpells} from "../src/spell-catalog-2024.ts";
import {spellRecordKey} from "../src/spells.ts";
import {clearSpellAim,mapSpellRule,mapSpellCells,spellAction,spellDamageDice,spellReach} from "../src/combat/map-spells.ts";
import {rollExpression} from "../src/dice/roller.ts";

test("all reviewed rules resolve to real 2024 catalog records, correct saves and valid dice",()=>{
  const spells=catalogSpells.filter(s=>mapSpellRule(spellRecordKey(s)));
  assert.equal(spells.length,23);
  for (const spell of spells) {
    const rule=mapSpellRule(spellRecordKey(spell))!;
    assert.equal(spellAction(spell.castingTime),"action",spell.id);
    assert.equal(spell.resolution.ability?.slice(0,3),rule.save,spell.id);
    assert.ok(spellReach(spell.range)!>=0,spell.id);
    if(rule.damage)assert.ok(rollExpression(rule.damage.dice).total>0);
    if(rule.condition && spell.concentration)assert.ok(rule.condition.turns>0);
  }
  const acid=mapSpellRule("acid-splash")!;
  assert.deepEqual([1,5,11,17].map(level=>spellDamageDice(acid,0,level)),["1d6","2d6","3d6","4d6"]);
  assert.equal(spellDamageDice(mapSpellRule("fireball")!,3,17),"8d6");
});

test("the monster library preserves all stat blocks, immunities, cones and lines",async()=>{
  const monsters=await loadMonsters2024();
  for (const monster of monsters) assert.ok(parseStats(monster.stats),monster.id);
  const find=(id:string)=>monsters.find(m=>m.id===id)!;
  assert.equal(find("mage").stats.spellDc,14);
  assert.equal(find("mage").stats.creatureType,"humanoid");
  assert.ok(find("skeleton").stats.conditionImmune?.includes("poisoned"));
  assert.equal(monsters.filter(dragonBreath).length,41);
  assert.deepEqual(dragonBreath(find("adult-red-dragon"))?.rule.area,{kind:"cone",feet:60});
  assert.deepEqual(dragonBreath(find("ancient-copper-dragon"))?.rule.area,{kind:"line",feet:90,width:10});
  assert.equal(dragonBreath(find("dragon-turtle"))?.name,"Sopro de Vapor");
  assert.equal(dragonBreath(find("mage")),undefined);
});

test("range, wall cover and the limits of sphere, cube and line agree with the preview",()=>{
  const grid=makeGrid(30,30), from={x:4,y:10}, aim={x:10,y:10};
  assert.equal(clearSpellAim(grid,from,aim,undefined,5),false);
  assert.equal(clearSpellAim(grid,from,aim,undefined,6),true);
  assert.equal(clearSpellAim(paint(grid,[{x:7,y:10}],WALL),from,aim,undefined,6),false);
  assert.equal(mapSpellCells(grid,from,aim,{kind:"cube",feet:30}).length,36);
  const sphere=mapSpellCells(grid,from,aim,{kind:"sphere",feet:20});
  assert.ok(sphere.some(c=>c.x===10&&c.y===14));
  assert.ok(!sphere.some(c=>c.x===14&&c.y===14));
  const line=mapSpellCells(grid,from,aim,{kind:"line",feet:100,width:5});
  assert.equal(line.length,20);
  assert.ok(line.every(c=>c.y===10&&c.x>4&&c.x<=24));
});
