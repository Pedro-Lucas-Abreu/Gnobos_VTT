import {cellAt,center,HEX_RADIUS,HEX_ROW} from "../hex.ts";
import { canWalk, makeGrid, type Cell, type Grid, type Terrain } from "../terrain.ts";
import {validateLighting,type LightingConfig} from "./lighting.ts";
import {effectiveGrid,validateDoors,validateFog,type Door,type ManualFog} from "./scene-controls.ts";
import { demoTerrain } from "../demo.ts";
import { GENERATOR_TILE, validateGenerationSpec, type GenerationSpec } from "./generator.ts";

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_IMAGE_SIDE = 4096;
export const MAX_EDITOR_CELLS = 65_536;
export const MAX_DOCUMENT_CHARS = 12 * 1024 * 1024;
export type RasterMime = "image/png" | "image/jpeg" | "image/webp";
export type MapImage =
  | Readonly<{kind:"demo";width:number;height:number}>
  | Readonly<{kind:"raster";width:number;height:number;mime:RasterMime;dataUrl:string}>;
export type GridAlignment = Readonly<{cellSize:number;originX:number;originY:number}>;
export type MapDocumentV1 = Readonly<{
  schemaVersion:1; id:string; title:string; image:MapImage;
  alignment:GridAlignment; grid:Grid; spawn:Cell|null;
  generation?:GenerationSpec;
  lighting?:LightingConfig;
  doors?:readonly Door[];
  fog?:ManualFog;
}>;

function object(value:unknown):Record<string,unknown> {
  if (!value || typeof value!=="object" || Array.isArray(value)) throw new Error("Documento de mapa inválido.");
  return value as Record<string,unknown>;
}
function int(value:unknown,min:number,max:number):number {
  if(typeof value!=="number"||!Number.isSafeInteger(value)||value<min||value>max) throw new Error("Dimensões ou alinhamento inválidos.");
  return value;
}
function text(value:unknown,max:number):string {
  if(typeof value!=="string"||!value.trim()||value.length>max)throw new Error("Nome ou identificador do mapa inválido.");
  return value;
}
export function validMime(value:unknown):value is RasterMime {
  return value==="image/png"||value==="image/jpeg"||value==="image/webp";
}
export function rasterSignature(bytes:Uint8Array,mime:RasterMime):boolean {
  if(mime==="image/png")return [137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b);
  if(mime==="image/jpeg")return bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  return bytes.length>=12&&String.fromCharCode(...bytes.slice(0,4))==="RIFF"&&String.fromCharCode(...bytes.slice(8,12))==="WEBP";
}
function parseImage(value:unknown):MapImage {
  const img=object(value);
  const width=int(img.width,8,MAX_IMAGE_SIDE),height=int(img.height,8,MAX_IMAGE_SIDE);
  if(img.kind==="demo"&&width===832&&height===544)return {kind:"demo",width,height};
  if(img.kind!=="raster"||!validMime(img.mime)||typeof img.dataUrl!=="string")throw new Error("Imagem de mapa inválida.");
  const prefix=`data:${img.mime};base64,`;
  if(!img.dataUrl.startsWith(prefix)||img.dataUrl.length>prefix.length+Math.ceil(MAX_IMAGE_BYTES/3)*4)throw new Error("Imagem inválida ou maior que 8 MiB.");
  const encoded=img.dataUrl.slice(prefix.length);
  if(!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)||encoded.length%4!==0)throw new Error("Dados de imagem inválidos.");
  const padding=encoded.endsWith("==")?2:encoded.endsWith("=")?1:0;
  if(encoded.length/4*3-padding>MAX_IMAGE_BYTES)throw new Error("Imagem maior que 8 MiB.");
  try {
    if(!rasterSignature(Uint8Array.from(atob(encoded.slice(0,16)),c=>c.charCodeAt(0)),img.mime))throw new Error();
  } catch {throw new Error("Formato real da imagem inválido.");}
  return {kind:"raster",width,height,mime:img.mime,dataUrl:img.dataUrl};
}

export function dimensions(image:Pick<MapImage,"width"|"height">,alignment:GridAlignment,hex?:boolean) {
  const widthPx=int(image.width,8,MAX_IMAGE_SIDE),heightPx=int(image.height,8,MAX_IMAGE_SIDE);
  const cellSize=int(alignment.cellSize,4,512);
  const originX=int(alignment.originX,0,widthPx-1),originY=int(alignment.originY,0,heightPx-1);
  const width=Math.floor((widthPx-originX)/cellSize-(hex?.5:0));
  const height=hex?Math.floor(((heightPx-originY)/cellSize-2*HEX_RADIUS)/HEX_ROW)+1:Math.floor((heightPx-originY)/cellSize);
  if(width<1||height<1||width*height>MAX_EDITOR_CELLS)throw new Error("A grade deve ter entre 1 e 65.536 células completas.");
  return {width,height};
}
export function pixelToCell(doc:MapDocumentV1,x:number,y:number):Cell|undefined {
  if(!Number.isFinite(x)||!Number.isFinite(y))return;
  const {originX,originY,cellSize}=doc.alignment;
  const cell=cellAt(doc.grid.hex,(x-originX)/cellSize,(y-originY)/cellSize);
  if(cell.x>=0&&cell.y>=0&&cell.x<doc.grid.width&&cell.y<doc.grid.height)return cell;
}
export function cellCenter(doc:MapDocumentV1,cell:Cell) {
  const {originX,originY,cellSize}=doc.alignment;
  const at=center(doc.grid.hex,cell);
  return {x:originX+at.x*cellSize,y:originY+at.y*cellSize};
}
export function firstWalkable(grid:Grid):Cell|null {
  const i=grid.cells.findIndex(c=>(c&1)===0);
  return i<0?null:{x:i%grid.width,y:Math.floor(i/grid.width)};
}
export function replaceGrid(doc:MapDocumentV1,grid:Grid):MapDocumentV1 {
  if(grid===doc.grid)return doc;
  const effective=effectiveGrid(grid,doc.doors??[]);
  return {...doc,grid,spawn:doc.spawn&&canWalk(effective,doc.spawn)?doc.spawn:firstWalkable(effective)};
}
export function realign(doc:MapDocumentV1,alignment:GridAlignment,hex:boolean=!!doc.grid.hex):MapDocumentV1 {
  const {width,height}=dimensions(doc.image,alignment,hex);
  if(hex===!!doc.grid.hex&&doc.alignment.cellSize===alignment.cellSize&&doc.alignment.originX===alignment.originX&&doc.alignment.originY===alignment.originY)return doc;
  const grid:Grid=hex?{...makeGrid(width,height),hex:true}:makeGrid(width,height);
  const {doors:_doors,fog:_fog,...rest}=doc;
  return {...rest,alignment:{...alignment},grid,spawn:firstWalkable(grid),...(doc.lighting?{lighting:{...doc.lighting,lights:[]}}:{})};
}
export function createDemoMap():MapDocumentV1 {
  return {schemaVersion:1,id:"demo-crypt",title:"Cripta dos viajantes",image:{kind:"demo",width:832,height:544},alignment:{cellSize:32,originX:0,originY:0},grid:demoTerrain(),spawn:{x:3,y:14}};
}
export function createRasterMap(id:string,title:string,image:MapImage):MapDocumentV1 {
  const safe=parseImage(image);
  if(safe.kind!=="raster")throw new Error("Selecione uma imagem.");
  const alignment={cellSize:Math.min(32,safe.width,safe.height),originX:0,originY:0};
  const {width,height}=dimensions(safe,alignment),grid=makeGrid(width,height);
  return {schemaVersion:1,id:text(id,128),title:text(title,120),image:safe,alignment,grid,spawn:firstWalkable(grid)};
}
export function validateDocument(value:unknown):MapDocumentV1 {
  const doc=object(value);
  if(doc.schemaVersion!==1)throw new Error("Versão de documento não suportada.");
  const image=parseImage(doc.image), a=object(doc.alignment);
  const alignment={cellSize:int(a.cellSize,4,512),originX:int(a.originX,0,image.width-1),originY:int(a.originY,0,image.height-1)};
  const grid=object(doc.grid),hex=grid.hex===true;
  const {width,height}=dimensions(image,alignment,hex);
  if(grid.width!==width||grid.height!==height||!Array.isArray(grid.cells)||grid.cells.length!==width*height||
      !Array.from(grid.cells).every(c=>c===0||c===1||c===2||c===3))throw new Error("Máscara de colisão incompatível com a grade.");
  const safeGrid:Grid={width,height,cells:[...grid.cells] as Terrain[],...(hex?{hex:true as const}:{})};
  const doors=doc.doors===undefined?undefined:validateDoors(doc.doors,safeGrid);
  const fog=doc.fog===undefined?undefined:validateFog(doc.fog,safeGrid);
  let spawn:Cell|null=null;
  if(doc.spawn!==null){
    const point=object(doc.spawn);
    spawn={x:int(point.x,0,width-1),y:int(point.y,0,height-1)};
    if(!canWalk(effectiveGrid(safeGrid,doors??[]),spawn))throw new Error("Ponto de entrada bloqueado.");
  }
  const generation=doc.generation===undefined?undefined:validateGenerationSpec(doc.generation);
  if(generation&&(image.kind!=="raster"||generation.width*GENERATOR_TILE!==image.width||generation.height*GENERATOR_TILE!==image.height))throw new Error("As dimensões da geração não correspondem à imagem.");
  const lighting=doc.lighting===undefined?undefined:validateLighting(doc.lighting,safeGrid);
  return {schemaVersion:1,id:text(doc.id,128),title:text(doc.title,120),image,alignment,grid:safeGrid,spawn,...(generation?{generation}:{}),...(lighting?{lighting}:{}),...(doors?{doors}:{}),...(fog?{fog}:{})};
}
export function serializeMap(doc:MapDocumentV1):string {return JSON.stringify(validateDocument(doc));}
export function restoreMap(json:string):MapDocumentV1 {
  if(json.length>MAX_DOCUMENT_CHARS)throw new Error("Arquivo de mapa maior que 12 MiB.");
  return validateDocument(JSON.parse(json));
}
