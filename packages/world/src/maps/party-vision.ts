import {inBounds,type Grid,type Cell,type Terrain} from "../terrain.ts";
import {computeVision,rememberVisible,withCarriedLights,type Illumination,type Observer,type VisionField} from "./lighting.ts";
import {applyManualFog,maskHiddenMemory,type Door,type ManualFog} from "./scene-controls.ts";
import type {GridAlignment} from "./document.ts";

export type PartyObserver=Observer&Readonly<{id:string}>;
export type PartyPerspective=Readonly<{field:VisionField;memory:Uint8Array}>;

/** This function operates on server-selected observers in one scene.
 * Carried light is physical; sharing sight and exploration is a separate authorization decision. */
export function computePartyVision(grid:Grid,staticLight:Illumination,observers:readonly PartyObserver[],fog?:ManualFog):ReadonlyMap<string,VisionField>{
 if(observers.length>16||new Set(observers.map(o=>o.id)).size!==observers.length||observers.some(o=>!o.id||!inBounds(grid,o.cell)))throw new Error("Observadores inválidos.");
 const illumination=withCarriedLights(grid,staticLight,observers);
 return new Map(observers.map(o=>[o.id,applyManualFog(computeVision(grid,illumination,{...o,torch:0}),fog)]));
}
export function updatePartyMemory(frames:ReadonlyMap<string,VisionField>,previous:ReadonlyMap<string,Uint8Array>,remember:boolean,fog?:ManualFog):Map<string,Uint8Array>{
 return new Map([...frames].map(([id,frame])=>[id,maskHiddenMemory(rememberVisible(previous.get(id)?.length===frame.visible.length?previous.get(id)!:new Uint8Array(frame.visible.length),frame.visible,remember),fog)]));
}
/** The caller selects authorized IDs; never accept this array from a player.
 * The union is derived for display only and does not write back to individual memories. */
export function partyPerspective(frames:ReadonlyMap<string,VisionField>,memory:ReadonlyMap<string,Uint8Array>,authorized:readonly string[]):PartyPerspective{
 const unique=[...new Set(authorized)];
 if(!unique.length||unique.some(id=>!frames.has(id)))throw new Error("Perspectiva não autorizada.");
 const first=frames.get(unique[0]!)!,n=first.visible.length,visible=new Uint8Array(n),brightness=new Uint8Array(n),known=new Uint8Array(n);
 for(const id of unique){
   const frame=frames.get(id)!,seen=memory.get(id);
   if(frame.illumination!==first.illumination||frame.visible.length!==n||frame.brightness.length!==n||(seen&&seen.length!==n))throw new Error("Perspectivas incompatíveis.");
   for(let i=0;i<n;i++){
     if(frame.visible[i]){visible[i]=1;brightness[i]=Math.max(brightness[i]!,frame.brightness[i]!);}
     if(frame.visible[i]||seen?.[i])known[i]=1;
   }
 }
 return {field:{visible,brightness,illumination:first.illumination},memory:known};
}

export type PublicCell=Readonly<{x:number;y:number;terrain:Terrain;brightness:number;color:number}>;
export type VisibleDoor=Readonly<{id:string;cell:Cell;axis:Door["axis"];open:boolean}>;
/** Current terrain and dynamic doors: only cells visible NOW; no secret fields, no map document.
 * Remembered portions must not reveal changed dynamic terrain or door state. */
export function projectSceneCells(grid:Grid,perspective:PartyPerspective,doors:readonly Door[]):{cells:PublicCell[];doors:VisibleDoor[]}{
 const {field}=perspective,n=grid.width*grid.height;
 if(field.visible.length!==n||field.brightness.length!==n||field.illumination.colors.length!==n)throw new Error("Visão incompatível.");
 const cells:PublicCell[]=[];
 for(let i=0;i<n;i++)if(field.visible[i]===1)cells.push({x:i%grid.width,y:Math.floor(i/grid.width),terrain:grid.cells[i]!,brightness:field.brightness[i]!,color:field.illumination.colors[i]!});
 return {cells,doors:doors.filter(d=>inBounds(grid,d.cell)&&field.visible[d.cell.y*grid.width+d.cell.x]===1).map(d=>({id:d.id,cell:{x:d.cell.x,y:d.cell.y},axis:d.axis,open:d.open}))};
}

export type RasterTile=Readonly<{x:number;y:number;width:number;height:number;rgba:Uint8Array;remembered:boolean}>;
export type DecodedRaster=Readonly<{width:number;height:number;rgba:Uint8Array}>;
/** Yield exact cell crops, no source image, metadata or incomplete margins.
 * Source must be immutable within the server's scene+image revision. Reset all memory
 * when that revision or alignment changes; never use remembered masks on a changed raster.
 * Encode and batch the yielded crops on the server, with per-client quotas. */
export function* projectRasterTiles(source:DecodedRaster,grid:Grid,alignment:GridAlignment,perspective:PartyPerspective):Iterable<RasterTile>{
 const {width,height,rgba}=source,{cellSize:s,originX:ox,originY:oy}=alignment,n=grid.width*grid.height;
 if(![width,height,s,ox,oy].every(Number.isSafeInteger)||width<1||height<1||width>4096||height>4096||s<4||s>512||ox<0||oy<0||ox+grid.width*s>width||oy+grid.height*s>height||rgba.length!==width*height*4||perspective.field.visible.length!==n||perspective.memory.length!==n)throw new Error("Raster ou máscara incompatível.");
 for(let i=0;i<n;i++){
   const visible=perspective.field.visible[i]===1;
   if(!visible&&perspective.memory[i]!==1)continue;
   const x=ox+(i%grid.width)*s,y=oy+Math.floor(i/grid.width)*s,tile=new Uint8Array(s*s*4);
   for(let row=0;row<s;row++){
     const start=((y+row)*width+x)*4;
     tile.set(rgba.subarray(start,start+s*4),row*s*4);
   }
   yield {x,y,width:s,height:s,rgba:tile,remembered:!visible};
 }
}

/** Server-side memory identity: revision must change when immutable raster, geometry,
 * or scene changes. Door toggles and ordinary movement do not change the identity. */
export type SceneMemoryIdentity=Readonly<{sceneId:string;imageRevision:string;alignment:GridAlignment;width:number;height:number}>;
export type SceneExploration=Readonly<{key:string;memory:ReadonlyMap<string,Uint8Array>}>;
function identityKey(identity:SceneMemoryIdentity):string{
 return JSON.stringify([identity.sceneId,identity.imageRevision,identity.alignment.cellSize,identity.alignment.originX,identity.alignment.originY,identity.width,identity.height]);
}
export function updateSceneExploration(identity:SceneMemoryIdentity,frames:ReadonlyMap<string,VisionField>,previous:SceneExploration|undefined,remember:boolean,fog?:ManualFog):SceneExploration{
 const key=identityKey(identity);
 if([...frames.values()].some(f=>f.visible.length!==identity.width*identity.height))throw new Error("Memória de outra cena.");
 return {key,memory:updatePartyMemory(frames,previous?.key===key?previous.memory:new Map(),remember,fog)};
}
