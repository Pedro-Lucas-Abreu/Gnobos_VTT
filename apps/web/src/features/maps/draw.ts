import {disk} from "../../../../../packages/world/src/hex.ts";
import {inBounds} from "@gnobos/world/terrain";
import {demoTerrain} from "@gnobos/world/demo";
import {cellCenter,type MapDocumentV1} from "../../../../../packages/world/src/maps/document.ts";
import {tracePath} from "./cell-path.ts";
import {drawLighting,type LightOverlay} from "./lighting-visual.ts";
import type {Cell} from "@gnobos/world/terrain";
const original=demoTerrain();

function demo(ctx:CanvasRenderingContext2D){
  for(let y=0;y<original.height;y++)for(let x=0;x<original.width;x++){
    const wall=original.cells[y*original.width+x]===3, n=(x*19+y*37)%7,X=x*32,Y=y*32;
    ctx.fillStyle=wall?"#34423c":["#464b42","#41473f","#393f39"][n%3]!;ctx.fillRect(X,Y,32,32);
    if(wall){
      ctx.fillStyle="#697061";ctx.fillRect(X+1,Y+1,30,21);ctx.fillStyle="#444e44";ctx.fillRect(X+1,Y+12,30,2);ctx.fillRect(X+15,Y+2,2,10);ctx.fillRect(X+8,Y+14,2,8);ctx.fillRect(X+1,Y+23,30,7);
    }else{
      ctx.fillStyle="#575d4e";ctx.fillRect(X+2,Y+2,28,1);ctx.fillRect(X+1,Y+1,1,30);ctx.fillStyle="#2c3531";ctx.fillRect(X+1,Y+30,30,1);
      if(n===0){ctx.fillRect(X+18,Y+12,6,1);ctx.fillRect(X+23,Y+12,1,5);}
    }
  }
  for(const [x,y] of [[5,6],[20,6],[3,9],[20,9],[8,13],[15,13]]){
    ctx.fillStyle="#d49b52";ctx.fillRect(x!*32+13,y!*32+7,6,11);ctx.fillStyle="#ffe1a0";ctx.fillRect(x!*32+15,y!*32+5,3,7);
  }
}
export function drawMap(canvas:HTMLCanvasElement,doc:MapDocumentV1,bitmap:HTMLImageElement|null,showGrid:boolean,showMovement:boolean,showSight:boolean,avatar:Cell|null,path:readonly Cell[],hover:Cell|null,testing:boolean,brushSize=1,polygon:readonly Cell[]=[],clear=false,opacity=.35,lighting?:LightOverlay,showFog=false,selectedDoor="",companion?:{cell:Cell;id:string}|null){
  const ctx=canvas.getContext("2d");if(!ctx)return;
  const {width,height}=doc.image;
  if(canvas.width!==width)canvas.width=width;if(canvas.height!==height)canvas.height=height;
  ctx.clearRect(0,0,width,height);ctx.imageSmoothingEnabled=false;
  ctx.fillStyle="#28342f";ctx.fillRect(0,0,width,height);
  if(doc.image.kind==="demo")demo(ctx);
  else if(bitmap)ctx.drawImage(bitmap,0,0,width,height);
  const {cellSize:s,originX:ox,originY:oy}=doc.alignment;
  const {grid}=doc;
  if(!testing){
    for(let y=0;y<grid.height;y++)for(let x=0;x<grid.width;x++){
      const mask=grid.cells[y*grid.width+x]!,move=showMovement&&(mask&1)!==0,sight=showSight&&(mask&2)!==0;
      if(!move&&!sight)continue;
      ctx.fillStyle=move&&sight?`rgba(217,134,87,${opacity})`:move?`rgba(224,108,92,${opacity})`:`rgba(114,172,217,${opacity})`;
      ctx.beginPath();tracePath(ctx,doc,{x,y});ctx.fill();
      ctx.strokeStyle=move&&sight?"#e2a16a":move?"#e08878":"#83bade";ctx.globalAlpha=Math.min(1,opacity*1.9);ctx.lineWidth=Math.max(1,s/22);ctx.stroke();ctx.globalAlpha=1;
    }
  }
  if(showGrid&&grid.hex){
    ctx.beginPath();ctx.strokeStyle="rgba(235,231,207,.3)";ctx.lineWidth=1;
    for(let y=0;y<grid.height;y++)for(let x=0;x<grid.width;x++)tracePath(ctx,doc,{x,y});
    ctx.stroke();
  }else if(showGrid){
    ctx.beginPath();ctx.strokeStyle="rgba(235,231,207,.22)";ctx.lineWidth=1;
    for(let x=0;x<=grid.width;x++){ctx.moveTo(ox+x*s+.5,oy);ctx.lineTo(ox+x*s+.5,oy+grid.height*s);}
    for(let y=0;y<=grid.height;y++){ctx.moveTo(ox,oy+y*s+.5);ctx.lineTo(ox+grid.width*s,oy+y*s+.5);}
    ctx.stroke();
  }
  for(const door of doc.doors??[]){
    if(lighting?.player&&!lighting.player.vision.visible[door.cell.y*grid.width+door.cell.x])continue;
    const p=cellCenter(doc,door.cell),w=door.axis==="horizontal"?s*.86:s*.23,h=door.axis==="horizontal"?s*.23:s*.86;
    ctx.fillStyle=door.open?"#596e56":"#a67447";
    ctx.fillRect(p.x-w/2,p.y-h/2,w,h);
    ctx.strokeStyle=door.id===selectedDoor&&!lighting?.player?"#ffdf8e":"#30291e";ctx.lineWidth=Math.max(1,s*.06);ctx.strokeRect(p.x-w/2,p.y-h/2,w,h);
    if(door.open){ctx.fillStyle="#9fcb92";ctx.fillRect(p.x-s*.08,p.y-s*.08,s*.16,s*.16);}
  }
  if(showFog&&doc.fog){doc.fog.cells.forEach((mode,i)=>{if(!mode)return;ctx.fillStyle=mode===1?"rgba(100,65,154,.65)":"rgba(78,180,112,.48)";ctx.beginPath();tracePath(ctx,doc,{x:i%grid.width,y:Math.floor(i/grid.width)});ctx.fill();});}
  if(lighting)drawLighting(ctx,doc,lighting);
  if(path.length&&avatar&&!lighting?.player){
    const start=cellCenter(doc,avatar);ctx.beginPath();ctx.moveTo(start.x,start.y);
    for(const p of path){const at=cellCenter(doc,p);ctx.lineTo(at.x,at.y);}
    ctx.strokeStyle="#f7dc91";ctx.lineWidth=Math.max(2,s/9);ctx.setLineDash([s/5,s/5]);ctx.stroke();ctx.setLineDash([]);
  }
  if(doc.spawn&&!testing){
    const p=cellCenter(doc,doc.spawn);ctx.fillStyle="#bce7a9";ctx.beginPath();ctx.arc(p.x,p.y,s*.16,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#293b2d";ctx.stroke();
  }
  if(companion&&lighting?.player?.vision.visible[companion.cell.y*grid.width+companion.cell.x]){
    const p=cellCenter(doc,companion.cell);
    ctx.fillStyle="#172520";ctx.fillRect(p.x-s*.26,p.y-s*.3,s*.52,s*.61);
    ctx.fillStyle="#deb88c";ctx.fillRect(p.x-s*.18,p.y-s*.28,s*.36,s*.25);
    ctx.fillStyle="#9e9ed9";ctx.fillRect(p.x-s*.24,p.y,s*.48,s*.25);
  }
  if(avatar&&testing){
    const p=cellCenter(doc,avatar);ctx.fillStyle="#172520";ctx.fillRect(p.x-s*.26,p.y-s*.3,s*.52,s*.61);
    ctx.fillStyle="#dcb884";ctx.fillRect(p.x-s*.18,p.y-s*.28,s*.36,s*.25);
    ctx.fillStyle="#8ec7a1";ctx.fillRect(p.x-s*.24,p.y,s*.48,s*.25);
    ctx.strokeStyle="#fae2a3";ctx.lineWidth=Math.max(1,s*.05);ctx.strokeRect(p.x-s*.43,p.y-s*.43,s*.86,s*.86);
  }
  if(hover&&!testing&&!lighting?.player&&grid.hex){
    ctx.strokeStyle=clear?"#bce7a9":"#ffe3a3";ctx.lineWidth=Math.max(1,s*.07);ctx.beginPath();
    for(const c of disk(true,hover,(brushSize-1)/2))if(inBounds(grid,c))tracePath(ctx,doc,c);
    ctx.stroke();
  }else if(hover&&!testing&&!lighting?.player){
    const radius=(brushSize-1)/2,x1=Math.max(0,hover.x-radius),y1=Math.max(0,hover.y-radius),x2=Math.min(grid.width-1,hover.x+radius),y2=Math.min(grid.height-1,hover.y+radius);
    ctx.strokeStyle=clear?"#bce7a9":"#ffe3a3";ctx.lineWidth=Math.max(1,s*.07);
    ctx.strokeRect(ox+x1*s+1,oy+y1*s+1,(x2-x1+1)*s-2,(y2-y1+1)*s-2);
  }
  if(polygon.length&&!testing){
    const first=cellCenter(doc,polygon[0]!);
    ctx.beginPath();ctx.moveTo(first.x,first.y);
    for(const vertex of polygon.slice(1)){const p=cellCenter(doc,vertex);ctx.lineTo(p.x,p.y);}
    if(hover){const p=cellCenter(doc,hover);ctx.lineTo(p.x,p.y);}
    ctx.strokeStyle=clear?"#bce7a9":"#ffe3a3";ctx.lineWidth=Math.max(2,s*.09);ctx.stroke();
    if(polygon.length>=3){
      ctx.beginPath();ctx.moveTo(first.x,first.y);for(const vertex of polygon.slice(1)){const p=cellCenter(doc,vertex);ctx.lineTo(p.x,p.y);}ctx.closePath();
      ctx.fillStyle=clear?"rgba(130,210,135,.23)":"rgba(230,150,90,.25)";ctx.fill();
      ctx.setLineDash([s*.2,s*.16]);ctx.stroke();ctx.setLineDash([]);
    }
    for(const [i,vertex] of polygon.entries()){const p=cellCenter(doc,vertex);ctx.fillStyle=i===0?"#fff1b4":"#ddebd5";ctx.beginPath();ctx.arc(p.x,p.y,s*(i===0?.19:.12),0,Math.PI*2);ctx.fill();}
  }
}
