import {corners} from "../../../../../packages/world/src/hex.ts";
import type {MapDocumentV1} from "../../../../../packages/world/src/maps/document.ts";
import type {Cell} from "@gnobos/world/terrain";

/** Adds one cell's outline, square or hexagonal, to the current path. */
export function tracePath(ctx:CanvasRenderingContext2D,doc:MapDocumentV1,cell:Cell){
  const {cellSize:s,originX,originY}=doc.alignment;
  corners(doc.grid.hex,cell).forEach((p,i)=>ctx[i?"lineTo":"moveTo"](originX+p.x*s,originY+p.y*s));
  ctx.closePath();
}
