import {disk,hexLine} from "../hex.ts";
import { fillRegion, inBounds, paint, paintRect, OPEN, type Cell, type Terrain } from "../terrain.ts";
import {effectiveGrid} from "./scene-controls.ts";
import { findPath } from "../navigation.ts";
import { replaceGrid, type MapDocumentV1 } from "./document.ts";

export type Tool = "brush" | "rectangle" | "fill" | "erase" | "test" | "spawn" | "polygon" | "pan" | "light" | "door" | "fog";
export type Layer = 1 | 2 | 3;
export type History = Readonly<{ past:readonly MapDocumentV1[]; present:MapDocumentV1; future:readonly MapDocumentV1[] }>;
const LIMIT=40;
export function history(doc:MapDocumentV1):History{return {past:[],present:doc,future:[]};}
export function commit(state:History,next:MapDocumentV1):History {
  if(next===state.present)return state;
  return {past:[...state.past,state.present].slice(-LIMIT),present:next,future:[]};
}
export function undo(state:History):History {
  const previous=state.past.at(-1);
  return previous?{past:state.past.slice(0,-1),present:previous,future:[state.present,...state.future]}:state;
}
export function redo(state:History):History {
  const next=state.future[0];
  return next?{past:[...state.past,state.present].slice(-LIMIT),present:next,future:state.future.slice(1)}:state;
}
// Bresenham interpolation ensures a fast pointer drag leaves no gaps.
export function lineCells(a:Cell,b:Cell):Cell[] {
  if (![a.x,a.y,b.x,b.y].every(Number.isSafeInteger)||Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))>65_536)throw new RangeError("Invalid stroke");
  let x=a.x,y=a.y;const dx=Math.abs(b.x-x),dy=-Math.abs(b.y-y),sx=x<b.x?1:-1,sy=y<b.y?1:-1;
  let error=dx+dy;const cells:Cell[]=[];
  while(true){cells.push({x,y});if(x===b.x&&y===b.y)break;const e=2*error;if(e>=dy){error+=dy;x+=sx;}if(e<=dx){error+=dx;y+=sy;}}
  return cells;
}
export const BRUSH_SIZES=[1,3,5,7] as const;
export type BrushSize=typeof BRUSH_SIZES[number];
/** Square (or hexagonal) brush, interpolated along the entire stroke; clipped by paint(). */
export function* strokeCells(a:Cell,b:Cell,size:BrushSize,hex?:boolean):Iterable<Cell>{
  if(!BRUSH_SIZES.includes(size))throw new RangeError("Invalid brush size");
  const radius=(size-1)/2;
  if(hex){for(const p of hexLine(a,b))yield* disk(true,p,radius);return;}
  for(const p of lineCells(a,b))for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++)yield {x:p.x+dx,y:p.y+dy};
}
export function editCells(doc:MapDocumentV1,tool:Exclude<Tool,"test"|"spawn"|"polygon"|"pan"|"light"|"door"|"fog">,layer:Layer,a:Cell,b:Cell=a,clear=false,size:BrushSize=1):MapDocumentV1 {
  if(!inBounds(doc.grid,a)||!inBounds(doc.grid,b))return doc;
  const value:Terrain=tool==="erase"||clear?OPEN:layer;
  const grid=tool==="rectangle"?paintRect(doc.grid,a,b,value,layer)
    :tool==="fill"?fillRegion(doc.grid,b,value,layer)
    :paint(doc.grid,strokeCells(a,b,size,doc.grid.hex),value,layer);
  return replaceGrid(doc,grid);
}
/** Change only selected layer bits, including on cells that also have other flags. */
export function editWholeLayer(doc:MapDocumentV1,layer:Layer,mode:"block"|"clear"|"invert"):MapDocumentV1{
  const cells=doc.grid.cells.map(value=>(mode==="invert"?value^layer:(value&~layer)|(mode==="block"?layer:0)) as Terrain);
  return cells.every((cell,i)=>cell===doc.grid.cells[i])?doc:replaceGrid(doc,{...doc.grid,cells});
}
export const MAX_POLYGON_POINTS=64;
const same=(a:Cell,b:Cell)=>a.x===b.x&&a.y===b.y;
const cross=(a:Cell,b:Cell,c:Cell)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
function onSegment(a:Cell,b:Cell,p:Cell){return cross(a,b,p)===0&&p.x>=Math.min(a.x,b.x)&&p.x<=Math.max(a.x,b.x)&&p.y>=Math.min(a.y,b.y)&&p.y<=Math.max(a.y,b.y);}
function intersects(a:Cell,b:Cell,c:Cell,d:Cell){
  const abC=cross(a,b,c),abD=cross(a,b,d),cdA=cross(c,d,a),cdB=cross(c,d,b);
  return onSegment(a,b,c)||onSegment(a,b,d)||onSegment(c,d,a)||onSegment(c,d,b)||(abC*abD<0&&cdA*cdB<0);
}
/** Vertices are cell centers. Include the boundary, then scan-convert the interior.
 * Reject self-crossing and degenerate polygons rather than silently picking a fill rule. */
export function editPolygon(doc:MapDocumentV1,layer:Layer,vertices:readonly Cell[],clear=false):MapDocumentV1{
  const hex=!!doc.grid.hex;
  const points=hex?vertices.map(p=>({x:2*p.x+(p.y&1),y:p.y})):vertices;
  const cells=polygonArea(vertices.length,vertices.every(p=>inBounds(doc.grid,p)),points);
  const real=hex?[...cells].filter(p=>((p.x^p.y)&1)===0).map(p=>({x:(p.x-(p.y&1))/2,y:p.y})):cells;
  // The outline itself is drawn with hex runs so it has no gaps.
  const edge=hex?vertices.flatMap((p,i)=>hexLine(p,vertices[(i+1)%vertices.length]!)):[];
  return replaceGrid(doc,paint(doc.grid,[...real,...edge],clear?OPEN:layer,layer));
}
function polygonArea(count:number,inside:boolean,vertices:readonly Cell[]):Iterable<Cell>{
  if(count<3||count>MAX_POLYGON_POINTS||!inside)throw new Error("Selecione de 3 a 64 vértices válidos.");
  if(vertices.some((p,i)=>vertices.slice(i+1).some(q=>same(p,q))))throw new Error("O polígono tem vértices repetidos.");
  const n=vertices.length;
  let area=0;
  for(let i=0;i<n;i++){
    const a=vertices[i]!,b=vertices[(i+1)%n]!,next=vertices[(i+2)%n]!;
    area+=a.x*b.y-a.y*b.x;
    // Adjacent edges may share an endpoint but must not double back over each other.
    if(cross(a,b,next)===0&&((b.x-a.x)*(next.x-b.x)+(b.y-a.y)*(next.y-b.y))<0)throw new Error("Evite linhas sobrepostas.");
    for(let j=i+2;j<n;j++){
      if(i===0&&j===n-1)continue;
      if(intersects(a,b,vertices[j]!,vertices[(j+1)%n]!))throw new Error("O contorno não pode cruzar a si mesmo.");
    }
  }
  if(area===0)throw new Error("O polígono precisa delimitar uma área.");
  const minX=Math.min(...vertices.map(p=>p.x)),maxX=Math.max(...vertices.map(p=>p.x)),minY=Math.min(...vertices.map(p=>p.y)),maxY=Math.max(...vertices.map(p=>p.y));
  function* polygonCells():Iterable<Cell>{
    // Bresenham ensures diagonals have a continuous grid boundary.
    for(let i=0;i<n;i++)yield* lineCells(vertices[i]!,vertices[(i+1)%n]!);
    for(let y=minY;y<=maxY;y++){
      const intersections:number[]=[];
      for(let i=0;i<n;i++){
        const a=vertices[i]!,b=vertices[(i+1)%n]!;
        if((a.y>y)!==(b.y>y))intersections.push(a.x+(y-a.y)*(b.x-a.x)/(b.y-a.y));
      }
      intersections.sort((a,b)=>a-b);
      for(let i=0;i+1<intersections.length;i+=2){
        for(let x=Math.max(minX,Math.ceil(intersections[i]!));x<=Math.min(maxX,Math.floor(intersections[i+1]!));x++)yield {x,y};
      }
    }
  }
  return polygonCells();
}
export function testPath(doc:MapDocumentV1,from:Cell,to:Cell):Cell[]|undefined{return findPath(effectiveGrid(doc.grid,doc.doors??[]),from,to);}
