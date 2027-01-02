import {corners,tileRect} from "../../../../packages/world/src/hex.ts";
import type {DoorViewV1,MapViewV1,PublishedSceneV1} from "@gnobos/protocol";

type Grid=PublishedSceneV1["scene"]["grid"];
export type FogImage={canvas:HTMLCanvasElement;version:number};

/** Keeps what the server has shown this session about the live map. */
export class MapMemory {
  private queue:Promise<void>=Promise.resolve();
  private revision=-1;
  private fog=false;
  private terrain=new Map<number,number>();
  private visible=new Set<number>();
  private doorMap=new Map<string,DoorViewV1>();
  /** Master only: manual fog as the server currently holds it. */
  manualFog:MapViewV1["manualFog"];
  private tiles:HTMLCanvasElement|undefined;
  private image:HTMLCanvasElement|undefined;
  private imageRevision=-1;
  private version=0;
  private scene:()=>PublishedSceneV1;
  private changed:()=>void;

  constructor(scene:()=>PublishedSceneV1,changed:()=>void){this.scene=scene;this.changed=changed;}

  /** Updates are applied in arrival order, because images decode asynchronously. */
  receive(view:MapViewV1){
    this.queue=this.queue.then(()=>this.apply(view)).catch(error=>console.error("Could not apply the map view",error));
  }
  private async apply(view:MapViewV1){
    const scene=this.scene();
    if(view.revision!==scene.revision)return;
    const images=await Promise.all(view.atlases.map(async atlas=>({...atlas,bitmap:await createImageBitmap(await (await fetch(atlas.dataUrl)).blob())})));
    // A newer map may have arrived while the images were decoding.
    if(this.scene().revision!==view.revision)return;
    if(view.reset||view.revision!==this.revision){this.terrain.clear();this.doorMap.clear();this.tiles=undefined;}
    this.revision=view.revision;this.fog=view.fog;this.manualFog=view.manualFog;
    this.visible=new Set(view.visible);
    const width=scene.scene.grid.width;
    for(const i of view.forget){
      this.terrain.delete(i);
      for(const [id,door] of this.doorMap)if(door.y*width+door.x===i)this.doorMap.delete(id);
    }
    for(const [i,t] of view.cells)this.terrain.set(i,t);
    if(!view.fog)this.doorMap.clear();
    for(const door of view.doors)this.doorMap.set(door.id,door);
    if(view.fog&&scene.raster){
      const {cellSize:s,originX,originY}=scene.raster;
      this.tiles??=this.blank(scene);
      const ctx=this.tiles.getContext("2d")!;
      for(const {bitmap,columns,indices} of images){
        indices.forEach((cell,n)=>{
          const box=tileRect(scene.scene.grid.hex,s,originX,originY,{x:cell%width,y:Math.floor(cell/width)});
          ctx.drawImage(bitmap,(n%columns)*s,Math.floor(n/columns)*box.height,s,box.height,box.left,box.top,s,box.height);
        });
        bitmap.close();
      }
      this.compose(scene);
    }
    this.version++;this.changed();
  }
  private blank(scene:PublishedSceneV1){
    const canvas=document.createElement("canvas");canvas.width=scene.raster!.width;canvas.height=scene.raster!.height;return canvas;
  }
  private compose(scene:PublishedSceneV1){
    const {cellSize:s,originX,originY}=scene.raster!,width=scene.scene.grid.width;
    const ctx=this.canvasFor(scene)!.getContext("2d")!;
    ctx.fillStyle="#0b100f";ctx.fillRect(0,0,scene.raster!.width,scene.raster!.height);
    const {hex}=scene.scene.grid;
    for(const i of this.terrain.keys()){
      const cell={x:i%width,y:Math.floor(i/width)},box=tileRect(hex,s,originX,originY,cell);
      ctx.save();
      if(hex){
        ctx.beginPath();
        for(const p of corners(true,cell))ctx.lineTo(originX+p.x*s,originY+p.y*s);
        ctx.closePath();ctx.clip();
      }
      if(this.tiles)ctx.drawImage(this.tiles,box.left,box.top,box.width,box.height,box.left,box.top,box.width,box.height);
      if(!this.visible.has(i)){ctx.fillStyle="rgba(5,8,7,.55)";ctx.fillRect(box.left,box.top,box.width,box.height);}
      ctx.restore();
    }
  }
  private canvasFor(scene:PublishedSceneV1){
    if(!scene.fog||!scene.raster)return;
    if(this.imageRevision!==scene.revision){
      this.imageRevision=scene.revision;this.image=this.blank(scene);
      const ctx=this.image.getContext("2d")!;ctx.fillStyle="#0b100f";ctx.fillRect(0,0,this.image.width,this.image.height);
    }
    return this.image;
  }
  fogImage(scene:PublishedSceneV1):FogImage|undefined{
    const canvas=this.canvasFor(scene);
    return canvas&&{canvas,version:this.version};
  }
  doors(scene:PublishedSceneV1):DoorViewV1[]{return scene.revision===this.revision?[...this.doorMap.values()]:[];}
  /** The grid used to plan routes. Under fog, unknown cells count as walls. */
  grid(scene:PublishedSceneV1):Grid{
    const base=scene.scene.grid,current=scene.revision===this.revision;
    if(scene.fog){
      const cells=base.cells.map(()=>3 as Grid["cells"][number]);
      if(current&&this.fog)for(const [i,t] of this.terrain)cells[i]=t as Grid["cells"][number];
      return {...base,cells};
    }
    if(!current||!this.doorMap.size)return base;
    const cells=[...base.cells];
    for(const door of this.doorMap.values())cells[door.y*base.width+door.x]=door.open?0:3;
    return {...base,cells};
  }
}
