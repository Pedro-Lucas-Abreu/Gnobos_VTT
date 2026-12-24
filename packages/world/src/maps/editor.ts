import { fillRegion, inBounds, paint, paintRect, OPEN, type Cell, type Terrain } from "../terrain.ts";
import { findPath } from "../navigation.ts";
import { replaceGrid, type MapDocumentV1 } from "./document.ts";

export type Tool = "brush" | "rectangle" | "fill" | "erase" | "test" | "spawn";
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
export function editCells(doc:MapDocumentV1,tool:Exclude<Tool,"test"|"spawn">,layer:Layer,a:Cell,b:Cell=a,clear=false):MapDocumentV1 {
  if(!inBounds(doc.grid,a)||!inBounds(doc.grid,b))return doc;
  const value:Terrain=tool==="erase"||clear?OPEN:layer;
  const grid=tool==="rectangle"?paintRect(doc.grid,a,b,value,layer)
    :tool==="fill"?fillRegion(doc.grid,b,value,layer)
    :paint(doc.grid,lineCells(a,b),value,layer);
  return replaceGrid(doc,grid);
}
export function testPath(doc:MapDocumentV1,from:Cell,to:Cell):Cell[]|undefined{return findPath(doc.grid,from,to);}
