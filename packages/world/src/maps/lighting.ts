import {center,hexLine} from "../hex.ts";
import {blocksSight,inBounds,type Cell,type Grid} from "../terrain.ts";

export const MAX_LIGHTS=32;
export const MAX_LIGHT_RANGE=24;
export const MAX_SIGHT_RANGE=32;
export type LightSource=Readonly<{id:string;cell:Cell;radius:number;color:string;enabled:boolean; flicker?:boolean}>;
export type LightingConfig=Readonly<{schemaVersion:1;ambient:"day"|"dusk"|"dark";remember:boolean;lights:readonly LightSource[]}>;
export const DEFAULT_LIGHTING:LightingConfig={schemaVersion:1,ambient:"dark",remember:true,lights:[]};
export type Observer=Readonly<{cell:Cell;sight:number;darkvision:number;torch:number}>;
export type Illumination={levels:Uint8Array;colors:Uint32Array;flicker?:Uint8Array};
export type VisionField={visible:Uint8Array;illumination:Illumination;brightness:Uint8Array};
const record=(v:unknown):Record<string,unknown>=>{
  if(!v||typeof v!=="object"||Array.isArray(v))throw new Error("Configuração de luz inválida.");
  return v as Record<string,unknown>;
};
function integer(v:unknown,min:number,max:number):number{
  if(typeof v!=="number"||!Number.isSafeInteger(v)||v<min||v>max)throw new Error("Alcance ou posição de luz inválida.");
  return v;
}
export function validateLighting(value:unknown,grid:Pick<Grid,"width"|"height">):LightingConfig{
  const v=record(value);
  if(v.schemaVersion!==1||!(v.ambient==="day"||v.ambient==="dusk"||v.ambient==="dark")||typeof v.remember!=="boolean"||!Array.isArray(v.lights)||v.lights.length>MAX_LIGHTS)throw new Error("Configuração de luz inválida.");
  const ids=new Set<string>();
  const lights=v.lights.map((raw:unknown):LightSource=>{
    const l=record(raw),p=record(l.cell);
    if(typeof l.id!=="string"||!/^[a-zA-Z0-9_-]{1,64}$/.test(l.id)||ids.has(l.id)||typeof l.color!=="string"||!/^#[0-9a-f]{6}$/i.test(l.color)||typeof l.enabled!=="boolean"||(l.flicker!==undefined&&typeof l.flicker!=="boolean"))throw new Error("Fonte de luz inválida.");
    ids.add(l.id);
    return {id:l.id,cell:{x:integer(p.x,0,grid.width-1),y:integer(p.y,0,grid.height-1)},radius:integer(l.radius,1,MAX_LIGHT_RANGE),color:l.color.toLowerCase(),enabled:l.enabled,...(l.flicker===undefined?{}:{flicker:l.flicker})};
  });
  return {schemaVersion:1,ambient:v.ambient,remember:v.remember,lights};
}
const index=(grid:Grid,p:Cell)=>p.y*grid.width+p.x;
/** Supercover grid ray. A wall face can be visible; everything behind it is occluded.
 * At a corner formed by two opaque cells, diagonal light/vision cannot leak through. */
export function lineOfSight(grid:Grid,from:Cell,to:Cell):boolean{
  if(!inBounds(grid,from)||!inBounds(grid,to))return false;
  if(from.x===to.x&&from.y===to.y)return true;
  if(blocksSight(grid,from))return false;
  if(grid.hex){
    // A ray along an edge is stopped only when both cells beside it are opaque.
    const one=hexLine(from,to,1),other=hexLine(from,to,-1);
    return one.slice(1,-1).every((cell,i)=>!blocksSight(grid,cell)||!blocksSight(grid,other[i+1]!));
  }
  let x=from.x,y=from.y;
  const nx=Math.abs(to.x-x),ny=Math.abs(to.y-y),sx=Math.sign(to.x-x),sy=Math.sign(to.y-y);
  let ix=0,iy=0;
  while(ix<nx||iy<ny){
    const lhs=(1+2*ix)*ny,rhs=(1+2*iy)*nx;
    if(lhs===rhs){
      if(blocksSight(grid,{x:x+sx,y})&&blocksSight(grid,{x,y:y+sy}))return false;
      x+=sx;y+=sy;ix++;iy++;
    }else if(lhs<rhs){x+=sx;ix++;}else{y+=sy;iy++;}
    if(x===to.x&&y===to.y)return true;
    if(blocksSight(grid,{x,y}))return false;
  }
  return true;
}
/** The cells of an area that walls do not cut off from its point of origin. */
export function reachedCells<T extends Cell>(grid:Grid,origin:Cell,cells:readonly T[]):T[]{
  return cells.filter(cell=>inBounds(grid,cell)&&!blocksSight(grid,cell)&&lineOfSight(grid,origin,cell));
}
function* within(grid:Grid,origin:Cell,radius:number):Iterable<{cell:Cell;distance:number}>{
  for(let y=Math.max(0,origin.y-radius);y<=Math.min(grid.height-1,origin.y+radius);y++){
    for(let x=Math.max(0,origin.x-radius-1);x<=Math.min(grid.width-1,origin.x+radius+1);x++){
      const a=center(grid.hex,origin),b=center(grid.hex,{x,y}),d=Math.hypot(b.x-a.x,b.y-a.y);
      if(d<=radius+1e-9)yield {cell:{x,y},distance:d};
    }
  }
}
function illuminate(grid:Grid,field:Illumination,source:LightSource){
  if(!source.enabled||!inBounds(grid,source.cell))return;
  for(const {cell,distance} of within(grid,source.cell,source.radius)){
    if(!lineOfSight(grid,source.cell,cell))continue;
    // Bright inner area, fading to dim light at the outer edge.
    const level=Math.round(255*(distance<=source.radius*.55?1:1-.72*(distance/source.radius-.55)/.45));
    const i=index(grid,cell);
    if(level>field.levels[i]!){field.levels[i]=level;field.colors[i]=Number.parseInt(source.color.slice(1),16);if(field.flicker)field.flicker[i]=source.flicker?1:0;}
  }
}
export function computeIllumination(grid:Grid,config:LightingConfig):Illumination{
  const safe=validateLighting(config,grid),n=grid.width*grid.height;
  const field={levels:new Uint8Array(n),colors:new Uint32Array(n),flicker:new Uint8Array(n)};
  field.levels.fill(safe.ambient==="day"?255:safe.ambient==="dusk"?110:0);
  field.colors.fill(0xffffff);
  for(const light of safe.lights)illuminate(grid,field,light);
  return field;
}
/** All authorized light emitters illuminate the world, regardless of vision sharing. */
export function withCarriedLights(grid:Grid,base:Illumination,observers:readonly Observer[]):Illumination{
  const n=grid.width*grid.height;
  if(base.levels.length!==n||base.colors.length!==n||observers.length>16)throw new Error("Campo de luz ou grupo inválido.");
  const field={levels:base.levels.slice(),colors:base.colors.slice(),flicker:base.flicker?.slice()??new Uint8Array(n)};
  for(const observer of observers){
    const radius=integer(observer.torch,0,MAX_LIGHT_RANGE);
    if(radius>0&&inBounds(grid,observer.cell))illuminate(grid,field,{id:"torch",cell:observer.cell,radius,color:"#ffd18a",enabled:true,flicker:true});
  }
  return field;
}
/** Static lighting may be cached by the caller; only the carried source and the observer's view need recomputation. */
export function computeVision(grid:Grid,staticLight:Illumination,observer:Observer):VisionField{
  const n=grid.width*grid.height;
  if(staticLight.levels.length!==n||staticLight.colors.length!==n)throw new Error("Campo de luz incompatível.");
  const range=integer(observer.sight,1,MAX_SIGHT_RANGE),darkvision=integer(observer.darkvision,0,MAX_SIGHT_RANGE),torch=integer(observer.torch,0,MAX_LIGHT_RANGE);
  const visible=new Uint8Array(n),brightness=new Uint8Array(n);
  const illumination=torch>0?{levels:staticLight.levels.slice(),colors:staticLight.colors.slice(),flicker:staticLight.flicker?.slice()??new Uint8Array(n)}:staticLight;
  if(!inBounds(grid,observer.cell))return {visible,illumination,brightness};
  if(torch>0)illuminate(grid,illumination,{id:"torch",cell:observer.cell,radius:torch,color:"#ffd18a",enabled:true,flicker:true});
  for(const {cell,distance} of within(grid,observer.cell,range)){
    if(!lineOfSight(grid,observer.cell,cell))continue;
    const i=index(grid,cell),lit=illumination.levels[i]!;
    const dark=distance<=darkvision&&darkvision>0;
    if(lit>0||dark||distance===0){
      visible[i]=1;brightness[i]=Math.max(lit,dark?95:0,distance===0?70:0);
    }
  }
  return {visible,illumination,brightness};
}
/** One independent mask per observer, never mutate or merge another player's memory implicitly. */
export function rememberVisible(previous:Uint8Array,visible:Uint8Array,remember=true):Uint8Array{
  if(previous.length!==visible.length)throw new Error("Memória incompatível com a grade.");
  return remember?Uint8Array.from(visible,(v,i)=>v||previous[i]?1:0):visible.slice();
}
