import {neighbors} from "../../../packages/world/src/hex.ts";
import type {PublishedSceneV1} from "@gnobos/protocol";
import {effectiveGrid} from "@gnobos/world/maps/scene-controls";
import type {MapSecret} from "./world.ts";
import {demoTerrain,spawnCells} from "@gnobos/world/demo";
import {canWalk,type Cell} from "@gnobos/world/terrain";
import {firstWalkable,validateDocument} from "@gnobos/world/maps/document";
import {validatePublishedPng} from "./png.ts";
export const initialScene:PublishedSceneV1={revision:0,scene:{schemaVersion:1,id:"demo-crypt",title:"Cripta dos viajantes",grid:demoTerrain()},spawn:spawnCells[0]!};

export function prepareScene(value:unknown,revision:number):PublishedSceneV1 {
  const doc=validateDocument(value);
  const spawn=doc.spawn??firstWalkable(effectiveGrid(doc.grid,doc.doors??[]));
  if(!spawn)throw new Error("O mapa precisa de pelo menos uma célula livre.");
  const img=doc.image;
  if(img.kind!=="raster" || img.mime!=="image/png")throw new Error("Envie a imagem normalizada em PNG.");
  const dataUrl=validatePublishedPng(img.dataUrl,img.width,img.height);
  // Only these public fields leave the server; generation metadata and drafts do not.
  return {revision,scene:{schemaVersion:1,id:doc.id,title:doc.title,grid:doc.grid},spawn,
    raster:{width:img.width,height:img.height,cellSize:doc.alignment.cellSize,originX:doc.alignment.originX,originY:doc.alignment.originY,dataUrl}};
}

export function entryCells(scene:PublishedSceneV1,grid=scene.scene.grid):Cell[]{
  // A door closed over the entry must not let the search spill to its other side.
  const start=canWalk(grid,scene.spawn)?scene.spawn:firstWalkable(grid)??scene.spawn;
  const queue=[start], seen=new Set([start.y*grid.width+start.x]);
  for(let i=0;i<queue.length&&queue.length<8;i++){
    const {x,y}=queue[i]!;
    for(const p of neighbors(grid.hex,{x,y})){
      const index=p.y*grid.width+p.x;
      if(canWalk(grid,p)&&!seen.has(index)){seen.add(index);queue.push(p);if(queue.length===8)break;}
    }
  }
  return queue;
}

/** Doors, fog and lights stay on the server. */
export function prepareSecret(value:unknown):MapSecret{
  const doc=validateDocument(value);
  return {vision:(value as {vision?:unknown}).vision===true,doors:[...(doc.doors??[])],...(doc.fog?{fog:doc.fog}:{}),...(doc.lighting?{lighting:doc.lighting}:{})};
}
