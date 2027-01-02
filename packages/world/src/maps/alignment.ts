import {dimensions,type GridAlignment,type MapImage} from "./document.ts";
type Point={x:number;y:number};
/** Anchor a grid intersection, then select its immediately adjacent intersection on either axis. */
export function alignmentFromAnchors(image:Pick<MapImage,"width"|"height">,anchor:Point,next:Point):GridAlignment{
  for(const p of [anchor,next])if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.y<0||p.x>=image.width||p.y>=image.height)throw new Error("Selecione dois pontos dentro da imagem.");
  const dx=Math.abs(next.x-anchor.x),dy=Math.abs(next.y-anchor.y);
  const cellSize=Math.round(Math.max(dx,dy));
  if(cellSize<4||cellSize>512||Math.min(dx,dy)>Math.max(2,cellSize*.2))throw new Error("Escolha o cruzamento vizinho na mesma linha ou coluna (4–512 px).");
  const originX=Math.round(anchor.x)%cellSize,originY=Math.round(anchor.y)%cellSize;
  const alignment={cellSize,originX,originY};dimensions(image,alignment);return alignment;
}
