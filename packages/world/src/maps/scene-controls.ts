import {steps} from "../hex.ts";
import {inBounds, type Cell, type Grid, type Terrain} from "../terrain.ts";
import type {VisionField} from "./lighting.ts";

export const MAX_DOORS=256;
export type Door=Readonly<{id:string;cell:Cell;open:boolean;axis:"horizontal"|"vertical"}>;
export type FogMode=0|1|2; // automatic, hidden, revealed
export type ManualFog=Readonly<{schemaVersion:1;cells:readonly FogMode[]}>;
export const sameCell=(a:Cell,b:Cell)=>a.x===b.x&&a.y===b.y;

export function validateDoors(raw:unknown,grid:Grid):Door[]{
 if(!Array.isArray(raw)||raw.length>MAX_DOORS)throw new Error("Lista de portas inválida.");
 const ids=new Set<string>(),cells=new Set<number>();
 return raw.map(d=>{
  if(!d||typeof d!=="object"||typeof d.id!=="string"||!/^[a-zA-Z0-9_-]{1,64}$/.test(d.id)||ids.has(d.id)||!d.cell||!inBounds(grid,d.cell)||typeof d.open!=="boolean"||(d.axis!=="horizontal"&&d.axis!=="vertical"))throw new Error("Porta inválida.");
  const i=d.cell.y*grid.width+d.cell.x;if(cells.has(i))throw new Error("Duas portas na mesma célula.");
  ids.add(d.id);cells.add(i);return {id:d.id,cell:{x:d.cell.x,y:d.cell.y},open:d.open,axis:d.axis};
 });
}
/** Door cells override both terrain bits; removing a door restores the painted terrain. */
export function effectiveGrid(grid:Grid,doors:readonly Door[]):Grid{
 if(!doors.length)return grid;
 const cells=[...grid.cells];for(const d of doors)cells[d.cell.y*grid.width+d.cell.x]=(d.open?0:3) as Terrain;
 return {...grid,cells};
}
export function validateFog(raw:unknown,grid:Grid):ManualFog{
 const f=raw as ManualFog;
 if(!f||f.schemaVersion!==1||!Array.isArray(f.cells)||f.cells.length!==grid.cells.length||!Array.from(f.cells).every(c=>c===0||c===1||c===2))throw new Error("Máscara de neblina inválida.");
 return {schemaVersion:1,cells:[...f.cells]};
}
export function paintFog(grid:Grid,previous:ManualFog|undefined,points:Iterable<Cell>,mode:FogMode):ManualFog{
 const cells=previous?[...previous.cells]:Array<FogMode>(grid.cells.length).fill(0);
 for(const p of points)if(inBounds(grid,p))cells[p.y*grid.width+p.x]=mode;
 return {schemaVersion:1,cells};
}
/** Manual hidden wins over discovered memory. Reveal explicitly overrides LOS and darkness. */
export function applyManualFog(frame:VisionField,fog?:ManualFog):VisionField{
 if(!fog)return frame;
 const visible=frame.visible.slice(),brightness=frame.brightness.slice();
 fog.cells.forEach((mode,i)=>{if(mode===1){visible[i]=0;brightness[i]=0;}else if(mode===2){visible[i]=1;brightness[i]=255;}});
 return {...frame,visible,brightness};
}
export function maskHiddenMemory(memory:Uint8Array,fog?:ManualFog):Uint8Array{
 if(!fog)return memory;
 return Uint8Array.from(memory,(v,i)=>fog.cells[i]===1?0:v);
}
export function canToggleDoor(door:Door,observer:Cell,visible:Uint8Array,grid:Grid):boolean{
 return steps(grid.hex,observer,door.cell)===1&&visible[door.cell.y*grid.width+door.cell.x]===1;
}
