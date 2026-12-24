import type {PublishedSceneV1} from "@gnobos/protocol";
import {demoTerrain,spawnCells} from "@gnobos/world/demo";
import {canWalk,type Cell} from "@gnobos/world/terrain";
import {firstWalkable,validateDocument} from "@gnobos/world/maps/document";
import {validatePublishedPng} from "./png.ts";
export const initialScene:PublishedSceneV1={revision:0,scene:{schemaVersion:1,id:"demo-crypt",title:"Cripta dos viajantes",grid:demoTerrain()},spawn:spawnCells[0]!};

export function prepareScene(value:unknown,revision:number):PublishedSceneV1 {
  const doc=validateDocument(value);
  const spawn=doc.spawn??firstWalkable(doc.grid);
  if(!spawn)throw new Error("O mapa precisa de pelo menos uma célula livre.");
  const img=doc.image;
  if(img.kind!=="raster" || img.mime!=="image/png")throw new Error("Envie a imagem normalizada em PNG.");
  const dataUrl=validatePublishedPng(img.dataUrl,img.width,img.height);
  // Only these public fields leave the server; generation metadata and drafts do not.
  return {revision,scene:{schemaVersion:1,id:doc.id,title:doc.title,grid:doc.grid},spawn,
    raster:{width:img.width,height:img.height,cellSize:doc.alignment.cellSize,originX:doc.alignment.originX,originY:doc.alignment.originY,dataUrl}};
}

export function entryCells(scene:PublishedSceneV1):Cell[]{
  const grid=scene.scene.grid, queue=[scene.spawn], seen=new Set([scene.spawn.y*grid.width+scene.spawn.x]);
  for(let i=0;i<queue.length&&queue.length<8;i++){
    const {x,y}=queue[i]!;
    for(const p of [{x:x+1,y},{x:x-1,y},{x,y:y+1},{x,y:y-1}]){
      const index=p.y*grid.width+p.x;
      if(canWalk(grid,p)&&!seen.has(index)){seen.add(index);queue.push(p);if(queue.length===8)break;}
    }
  }
  return queue;
}
