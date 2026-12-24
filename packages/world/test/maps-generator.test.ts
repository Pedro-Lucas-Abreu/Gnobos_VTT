import {test} from "node:test";
import assert from "node:assert/strict";
import {canWalk,blocksSight,type Cell} from "../src/terrain.ts";
import {findPath} from "../src/navigation.ts";
import {generateDungeon,validateGenerationSpec,type GenerationSpec} from "../src/maps/generator.ts";
import {createRasterMap,restoreMap,serializeMap,validateDocument} from "../src/maps/document.ts";
const spec:GenerationSpec={algorithmVersion:1,mode:"dungeon",seed:"cripta-do-vale",width:44,height:32,roomCount:10,corridorWidth:2,palette:"stone"};
test("generator is reproducible, seed changes layout, and different palettes preserve collision mask",()=>{
  const a=generateDungeon(spec),b=generateDungeon(spec),c=generateDungeon({...spec,seed:"outra-semente"});
  assert.deepEqual(a,b);assert.notDeepEqual(a.grid.cells,c.grid.cells);
  assert.deepEqual(a.grid,generateDungeon({...spec,palette:"moss"}).grid);
  assert.equal(a.connections.length,a.rooms.length-1);
});
test("dungeons have connected walkable cells and a closed perimeter across 45 configurations",()=>{
  for(let seed=0;seed<15;seed++)for(const corridorWidth of [1,2,3] as const){
    const result=generateDungeon({...spec,seed:`case-${seed}`,width:30+seed%5,height:22+seed%4,roomCount:12,corridorWidth});
    const {grid,spawn,rooms}=result;
    assert.ok(rooms.length>=2);assert.ok(rooms.length<=12);assert.ok(canWalk(grid,spawn));
    const seen=new Set([spawn.y*grid.width+spawn.x]),queue:Cell[]=[spawn];
    for(let i=0;i<queue.length;i++){
      const {x,y}=queue[i]!;
      for(const p of [{x:x+1,y},{x:x-1,y},{x,y:y+1},{x,y:y-1}]){
        const key=p.y*grid.width+p.x;if(!canWalk(grid,p)||seen.has(key))continue;
        queue.push(p);seen.add(key);
      }
    }
    assert.equal(seen.size,grid.cells.filter(n=>n===0).length);
    assert.ok(grid.cells.every(n=>n===0||n===3));
    for(let x=0;x<grid.width;x++){assert.equal(blocksSight(grid,{x,y:0}),true);assert.equal(canWalk(grid,{x,y:grid.height-1}),false);}
    for(let y=0;y<grid.height;y++){assert.equal(canWalk(grid,{x:0,y}),false);assert.equal(blocksSight(grid,{x:grid.width-1,y}),true);}
    for(const room of rooms)assert.ok(findPath(grid,spawn,room.center)!==undefined);
  }
});
test("blank preset is open and generation input is bounded",()=>{
  const blank=generateDungeon({...spec,mode:"blank",roomCount:0});
  assert.equal(blank.rooms.length,0);assert.equal(blank.grid.cells.every(n=>n===0),true);assert.equal(canWalk(blank.grid,blank.spawn),true);
  for(const bad of [{...spec,width:10000},{...spec,roomCount:999},{...spec,corridorWidth:0},{...spec,algorithmVersion:2},{...spec,seed:""},{...spec,mode:"blank"},{...spec,palette:"invalid"}])assert.throws(()=>validateGenerationSpec(bad));
  assert.throws(()=>generateDungeon({...spec,width:12,height:12}));
});
test("generation metadata survives document export; incompatible geometry and version are rejected",()=>{
  const result=generateDungeon(spec);
  // Signature-only fixture; the browser separately decodes actual raster bytes.
  const image={kind:"raster" as const,width:result.grid.width*32,height:result.grid.height*32,mime:"image/png" as const,dataUrl:"data:image/png;base64,iVBORw0KGgo="};
  const doc={...createRasterMap("generated","Masmorra",image),grid:result.grid,spawn:result.spawn,generation:spec};
  assert.deepEqual(restoreMap(serializeMap(doc)),doc);
  assert.throws(()=>validateDocument({...doc,generation:{...spec,width:30}}));
  assert.throws(()=>validateDocument({...doc,generation:{...spec,algorithmVersion:3}}));
});
