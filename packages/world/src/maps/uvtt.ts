import {makeGrid,type Terrain} from "../terrain.ts";
import {MAX_DOCUMENT_CHARS,MAX_IMAGE_BYTES,MAX_IMAGE_SIDE,MAX_EDITOR_CELLS,firstWalkable,rasterSignature,validateDocument,type MapDocumentV1,type RasterMime} from "./document.ts";

type Point={x:number;y:number};
type Segment={a:Point;b:Point};
const EPS=1e-7,MAX_SEGMENTS=12_000,MAX_CROSSINGS=1_000_000;
const error=(message:string):never=>{throw new Error(message);};
function record(value:unknown):Record<string,unknown>{
  if(!value||typeof value!=="object"||Array.isArray(value))return error("Estrutura Universal VTT inválida.");
  return value as Record<string,unknown>;
}
function number(value:unknown,min:number,max:number):number{
  if(typeof value!=="number"||!Number.isFinite(value)||value<min||value>max)return error("Coordenadas ou resolução Universal VTT inválidas.");
  return value;
}
function point(value:unknown):Point{
  const p=record(value);return {x:number(p.x,-100000,100000),y:number(p.y,-100000,100000)};
}
function list(value:unknown):unknown[]{
  if(value===undefined)return [];
  if(!Array.isArray(value)||value.length>MAX_SEGMENTS)return error("Geometria Universal VTT inválida ou extensa demais.");
  return value;
}
function image(value:unknown){
  if(typeof value!=="string"||value.length>Math.ceil(MAX_IMAGE_BYTES/3)*4||value.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))return error("Imagem Universal VTT inválida ou maior que 8 MiB.");
  let bytes:Uint8Array;
  try{bytes=Uint8Array.from(atob(value.slice(0,16)),c=>c.charCodeAt(0));}catch{return error("Imagem Universal VTT inválida.");}
  const mime:RasterMime|undefined=rasterSignature(bytes,"image/png")?"image/png":rasterSignature(bytes,"image/webp")?"image/webp":undefined;
  if(!mime)return error("Universal VTT precisa de uma imagem PNG ou WebP incorporada.");
  return {mime,dataUrl:`data:${mime};base64,${value}`};
}
// Liang-Barsky clipping; UVTT may have wall segments extending beyond the image.
function clipped({a,b}:Segment,width:number,height:number):Segment|null{
  const dx=b.x-a.x,dy=b.y-a.y;let start=0,end=1;
  for(const [p,q] of [[-dx,a.x],[dx,width-a.x],[-dy,a.y],[dy,height-a.y]] as const){
    if(Math.abs(p)<EPS){if(q<0)return null;continue;}
    const r=q/p;if(p<0)start=Math.max(start,r);else end=Math.min(end,r);
    if(start>end)return null;
  }
  return {a:{x:a.x+dx*start,y:a.y+dy*start},b:{x:a.x+dx*end,y:a.y+dy*end}};
}
// Split at grid crossings, then mark the cell at each interior midpoint. Segments
// exactly on interior grid lines occupy the positive side, never both sides.
function mark(segment:Segment,width:number,height:number,cells:Terrain[],budget:{used:number;edge:boolean}){
  const line=clipped(segment,width,height);if(!line)return;
  const {a,b}=line,dx=b.x-a.x,dy=b.y-a.y;
  if(Math.hypot(dx,dy)<EPS)return;
  const straightX=Math.abs(dx)<EPS&&Math.abs(a.x-Math.round(a.x))<EPS;
  const straightY=Math.abs(dy)<EPS&&Math.abs(a.y-Math.round(a.y))<EPS;
  // Outside edges are already impassable; don't consume an entire interior row.
  if(straightX&&(Math.abs(a.x)<EPS||Math.abs(a.x-width)<EPS)||straightY&&(Math.abs(a.y)<EPS||Math.abs(a.y-height)<EPS))return;
  if(straightX||straightY)budget.edge=true;
  const cuts=[0,1];
  function axis(from:number,to:number,delta:number){
    if(Math.abs(delta)<EPS)return;
    for(let n=Math.floor(Math.min(from,to))+1;n<Math.max(from,to)-EPS;n++){
      if(++budget.used>MAX_CROSSINGS)error("Mapa Universal VTT complexo demais.");
      const t=(n-from)/delta;if(t>EPS&&t<1-EPS)cuts.push(t);
    }
  }
  axis(a.x,b.x,dx);axis(a.y,b.y,dy);cuts.sort((m,n)=>m-n);
  for(let i=1;i<cuts.length;i++){
    if(cuts[i]!-cuts[i-1]!<EPS)continue;
    const t=(cuts[i]!+cuts[i-1]!)/2;
    const x=Math.floor(a.x+dx*t+EPS),y=Math.floor(a.y+dy*t+EPS);
    if(x>=0&&y>=0&&x<width&&y<height)cells[y*width+x]=3;
  }
}
export type UvttImport={document:MapDocumentV1;report:{segments:number;closedPortals:number;openPortals:number;edgeApproximation:boolean;ignoredLights:boolean}};
export function importUvtt(json:string,id:string,title:string):UvttImport{
  if(json.length>MAX_DOCUMENT_CHARS)return error("Arquivo Universal VTT maior que 12 MiB.");
  let raw:unknown;try{raw=JSON.parse(json);}catch{return error("JSON Universal VTT inválido.");}
  const source=record(raw);
  number(source.format,0.2,1);
  const res=record(source.resolution),origin=point(res.map_origin),size=point(res.map_size),cellSize=number(res.pixels_per_grid,4,512);
  if(!Number.isInteger(cellSize)||size.x<=0||size.y<=0)return error("Resolução Universal VTT não suportada.");
  const imageWidth=Math.round(size.x*cellSize),imageHeight=Math.round(size.y*cellSize);
  if(imageWidth<8||imageHeight<8||imageWidth>MAX_IMAGE_SIDE||imageHeight>MAX_IMAGE_SIDE)return error("Dimensões Universal VTT fora do limite.");
  const width=Math.floor(imageWidth/cellSize),height=Math.floor(imageHeight/cellSize);
  if(width<1||height<1||width*height>MAX_EDITOR_CELLS)return error("Grade Universal VTT fora do limite.");
  const grid=makeGrid(width,height),cells=[...grid.cells],budget={used:0,edge:false};
  let segments=0,closedPortals=0,openPortals=0;
  function mapped(p:unknown){const q=point(p);return {x:q.x-origin.x,y:q.y-origin.y};}
  function segment(a:Point,b:Point,paint=true){
    if(++segments>MAX_SEGMENTS)return error("Mapa Universal VTT possui segmentos demais.");
    if(paint)mark({a,b},width,height,cells,budget);
  }
  for(const group of [...list(source.line_of_sight),...list(source.objects_line_of_sight)]){
    const points=list(group);
    if(points.length<2)return error("Parede Universal VTT precisa de dois pontos.");
    let prev=mapped(points[0]);
    for(let i=1;i<points.length;i++){const next=mapped(points[i]);segment(prev,next);prev=next;}
  }
  for(const v of list(source.portals)){
    const portal=record(v),bounds=list(portal.bounds);
    if(bounds.length!==2||typeof portal.closed!=="boolean")return error("Portal Universal VTT inválido.");
    segment(mapped(bounds[0]),mapped(bounds[1]),portal.closed);
    if(portal.closed)closedPortals++;else openPortals++;
  }
  const raster=image(source.image);
  const finalGrid={width,height,cells};
  const document=validateDocument({schemaVersion:1,id,title,image:{kind:"raster",width:imageWidth,height:imageHeight,...raster},
    alignment:{cellSize,originX:0,originY:0},grid:finalGrid,spawn:firstWalkable(finalGrid)});
  return {document,report:{segments,closedPortals,openPortals,edgeApproximation:budget.edge,ignoredLights:Array.isArray(source.lights)&&source.lights.length>0}};
}
