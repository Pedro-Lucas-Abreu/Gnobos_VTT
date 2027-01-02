import {cellCenter,type MapDocumentV1} from "../../../../../packages/world/src/maps/document.ts";
import type {Illumination,VisionField} from "../../../../../packages/world/src/maps/lighting.ts";
import {tracePath} from "./cell-path.ts";
export type LightOverlay={field:Illumination;player?:{vision:VisionField;explored:Uint8Array};selected?:string;phase?:number};
export function drawLighting(ctx:CanvasRenderingContext2D,doc:MapDocumentV1,overlay:LightOverlay){
 const {cellSize:s,originX:ox,originY:oy}=doc.alignment,{grid}=doc;
 const {field,player}=overlay;
 if(player){
   // Incomplete edge cells cannot reveal raster beyond the playable grid.
   ctx.fillStyle="#0b100e";
   if(grid.hex){
     ctx.beginPath();ctx.rect(0,0,doc.image.width,doc.image.height);
     for(let y=0;y<grid.height;y++)for(let x=0;x<grid.width;x++)tracePath(ctx,doc,{x,y});
     ctx.fill("evenodd");
   }else{
   ctx.fillRect(0,0,doc.image.width,oy);ctx.fillRect(0,oy,ox,doc.image.height-oy);
   ctx.fillRect(ox+grid.width*s,oy,doc.image.width-ox-grid.width*s,doc.image.height-oy);
   ctx.fillRect(ox,oy+grid.height*s,grid.width*s,doc.image.height-oy-grid.height*s);
   }
 }
 for(let y=0;y<grid.height;y++)for(let x=0;x<grid.width;x++){
   const i=y*grid.width+x;
   const paintCell=()=>{ctx.beginPath();tracePath(ctx,doc,{x,y});ctx.fill();};
   if(player&&!player.vision.visible[i]){
     ctx.fillStyle=player.explored[i]?"rgba(6,12,10,.82)":"#0b100e";paintCell();continue;
   }
   const raw=(player?player.vision.brightness[i]:field.levels[i])??0;
   // Cosmetic, bounded animation: visibility and fog never depend on the phase.
   const pulse=field.flicker?.[i]&&overlay.phase!==undefined ? .94+.06*Math.sin(overlay.phase*.91+x*.21+y*.17):1;
   const level=raw*pulse;
   const alpha=(1-level/255)*(player?.vision?0.86:0.70);
   if(alpha>.01){ctx.fillStyle=`rgba(6,13,10,${alpha})`;paintCell();}
   const tint=field.colors[i]??0xffffff,actual=field.levels[i]??0;
   if(actual>0&&tint!==0xffffff){
     const r=(tint>>16)&255,g=(tint>>8)&255,b=tint&255;
     ctx.fillStyle=`rgba(${r},${g},${b},${Math.min(.24,actual/255*.24*pulse)})`;paintCell();
   }
 }
 if(!player){
   for(const light of doc.lighting?.lights??[]){
     const p=cellCenter(doc,light.cell),color=light.enabled?light.color:"#68746b",active=overlay.selected===light.id;
     ctx.strokeStyle=active?"#fff2bf":color;ctx.lineWidth=Math.max(1,s*.08);
     ctx.beginPath();ctx.arc(p.x,p.y,s*.27,0,Math.PI*2);ctx.stroke();
     ctx.fillStyle=color;ctx.fillRect(p.x-s*.1,p.y-s*.1,s*.2,s*.2);
     if(active){ctx.setLineDash([s*.18,s*.14]);ctx.strokeStyle=color;ctx.lineWidth=Math.max(1,s*.045);ctx.beginPath();ctx.arc(p.x,p.y,light.radius*s,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);}
   }
 }
}
