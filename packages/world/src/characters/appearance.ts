/** Cosmetic data only: does not define any race, equipment, or combat rule. */
export const SPECIES = ["human", "elf", "dwarf", "orc", "tiefling", "halfling"] as const;
export const HAIR = ["none", "short", "long", "braid"] as const;
export const OUTFITS = ["tunic", "armor", "robe", "leather"] as const;
export const WEAPONS = ["none", "sword", "axe", "staff", "bow"] as const;
export const ACCESSORIES = ["none", "shield", "cape", "hat"] as const;
export const DIRECTIONS = ["south", "west", "east", "north"] as const;
export type Direction = typeof DIRECTIONS[number];
export type Motion = "idle" | "walk";
export type Color = string;
export type ModularAppearance = {
  schemaVersion: 1; kind: "modular"; catalogId: "gnobos-original-v1";
  species: typeof SPECIES[number]; hair: typeof HAIR[number]; outfit: typeof OUTFITS[number];
  weapon: typeof WEAPONS[number]; accessory: typeof ACCESSORIES[number];
  skinColor: Color; hairColor: Color; outfitColor: Color; accentColor: Color;
};
export type Frame = {x: number; y: number};
export type Clip = {fps: number; frames: Frame[]};
export type Clips = Record<Direction, Record<Motion, Clip>>;
export type SpriteAppearance = {
  schemaVersion: 1; kind: "sprite"; image: {dataUrl:string; width:number; height:number};
  frameWidth:number; frameHeight:number; clips:Clips; credits:string;
};
export type Appearance = ModularAppearance | SpriteAppearance;

export const DEFAULT_APPEARANCE: ModularAppearance = {
  schemaVersion:1,kind:"modular",catalogId:"gnobos-original-v1",
  species:"human",hair:"short",outfit:"tunic",weapon:"sword",accessory:"cape",
  skinColor:"#d49a77", hairColor:"#6b3c30", outfitColor:"#4f846a", accentColor:"#dca963"
};
export const MAX_PNG_BYTES=1024*1024;
export const MAX_PNG_SIDE=2048;
export const MAX_JSON_CHARS=1_500_000;
const fail=(message:string):never=>{throw new Error(message);};
function record(v:unknown):Record<string,unknown> {
  if(v===null || typeof v!=="object" || Array.isArray(v)) return fail("Objeto inválido.");
  return v as Record<string,unknown>;
}
function choice<T extends string>(v:unknown,values:readonly T[]):T {
  if(typeof v!=="string" || !(values as readonly string[]).includes(v))return fail("Opção de aparência inválida.");
  return v as T;
}
function integer(v:unknown,min:number,max:number):number {
  if(typeof v!=="number" || !Number.isInteger(v) || v<min || v>max)return fail("Dimensão, FPS ou quadro inválido.");
  return v;
}
function color(v:unknown):string {
  if(typeof v!=="string" || !/^#[0-9a-f]{6}$/i.test(v))return fail("Cor inválida. Use hexadecimal de 6 dígitos.");
  return v.toLowerCase();
}
export function validatePng(bytes:Uint8Array):{width:number;height:number} {
  if(bytes.length<45 || bytes.length>MAX_PNG_BYTES) return fail("PNG deve ter entre 45 bytes e 1 MiB.");
  const sig=[137,80,78,71,13,10,26,10];
  if(!sig.every((v,i)=>bytes[i]===v)) return fail("A imagem deve ser PNG.");
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(view.getUint32(8)!==13 || String.fromCharCode(...bytes.slice(12,16))!=="IHDR")return fail("Cabeçalho PNG inválido.");
  const width=integer(view.getUint32(16),1,MAX_PNG_SIDE);
  const height=integer(view.getUint32(20),1,MAX_PNG_SIDE);
  let cursor=8, idat=false, ended=false;
  while(cursor+12<=bytes.length) {
    const length=view.getUint32(cursor);
    if(length>bytes.length-cursor-12) return fail("PNG truncado.");
    const name=String.fromCharCode(...bytes.slice(cursor+4,cursor+8));
    if(name==="IDAT" && length>0) idat=true;
    cursor+=length+12;
    if(name==="IEND"){
      if(length!==0 || cursor!==bytes.length) return fail("Final PNG inválido.");
      ended=true;break;
    }
  }
  if(!ended || !idat) return fail("PNG incompleto.");
  return {width,height};
}
export function pngFromDataUrl(dataUrl:unknown) {
  if(typeof dataUrl!=="string" || dataUrl.length>MAX_JSON_CHARS || !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(dataUrl))return fail("PNG base64 inválido.");
  let decoded: string;
  try{decoded=atob(dataUrl.slice(22));}catch{return fail("PNG base64 inválido.");}
  return validatePng(Uint8Array.from(decoded,c=>c.charCodeAt(0)));
}
export function validateAppearance(input:unknown):Appearance {
  const v=record(input);
  if(v.schemaVersion!==1)return fail("Versão de aparência não suportada.");
  if(v.kind==="modular"){
    if(v.catalogId!=="gnobos-original-v1")return fail("Catálogo desconhecido.");
    return {
      schemaVersion:1,kind:"modular",catalogId:"gnobos-original-v1",
      species:choice(v.species,SPECIES),hair:choice(v.hair,HAIR),outfit:choice(v.outfit,OUTFITS),
      weapon:choice(v.weapon,WEAPONS),accessory:choice(v.accessory,ACCESSORIES),
      skinColor:color(v.skinColor),hairColor:color(v.hairColor),outfitColor:color(v.outfitColor),accentColor:color(v.accentColor)
    };
  }
  if(v.kind!=="sprite")return fail("Tipo de aparência inválido.");
  const image=record(v.image); const dimensions=pngFromDataUrl(image.dataUrl);
  if(image.width!==dimensions.width || image.height!==dimensions.height)return fail("Dimensões da imagem não conferem.");
  const frameWidth=integer(v.frameWidth,1,dimensions.width),frameHeight=integer(v.frameHeight,1,dimensions.height);
  if(dimensions.width%frameWidth || dimensions.height%frameHeight)return fail("A grade deve dividir a imagem exatamente.");
  const cols=dimensions.width/frameWidth,rows=dimensions.height/frameHeight;
  const source=record(v.clips);
  const clips={} as Clips;
  for(const direction of DIRECTIONS){
    const dir=record(source[direction]);
    clips[direction]={} as Record<Motion,Clip>;
    for(const motion of ["idle","walk"] as const){
      const clip=record(dir[motion]);
      if(!Array.isArray(clip.frames)||clip.frames.length<1||clip.frames.length>32)return fail("Cada animação precisa de 1 a 32 quadros.");
      clips[direction][motion]={fps:integer(clip.fps,1,30),frames:clip.frames.map(f=>{
        const p=record(f);return {x:integer(p.x,0,cols-1),y:integer(p.y,0,rows-1)};
      })};
    }
  }
  if(typeof v.credits!=="string"||v.credits.length>4000)return fail("Créditos inválidos (até 4000 caracteres).");
  return {schemaVersion:1,kind:"sprite",image:{dataUrl:image.dataUrl as string,...dimensions},frameWidth,frameHeight,clips,credits:v.credits};
}
export function readAppearance(json:string):Appearance {
  if(json.length>MAX_JSON_CHARS)return fail("Arquivo de aparência muito grande.");
  return validateAppearance(JSON.parse(json));
}
export function writeAppearance(appearance:Appearance):string{return JSON.stringify(validateAppearance(appearance),null,2);}
export type SpritePreset="static"|"rows"|"lpc";
export function makeSprite(dataUrl:string,preset:SpritePreset,frameWidth?:number,frameHeight?:number,fps=8,credits=""):SpriteAppearance{
  const dimensions=pngFromDataUrl(dataUrl);
  const width=preset==="static"?dimensions.width:preset==="lpc"?64:frameWidth??32;
  const height=preset==="static"?dimensions.height:preset==="lpc"?64:frameHeight??32;
  integer(width,1,dimensions.width);integer(height,1,dimensions.height);
  if(dimensions.width%width||dimensions.height%height)return fail("A grade deve dividir a imagem exatamente.");
  const cols=dimensions.width/width,rows=dimensions.height/height;
  if(preset==="lpc"&&(cols<9||rows<12))return fail("O modelo LPC clássico exige 9 colunas e 12 linhas ou mais, com células de 64 px.");
  if(preset==="rows"&&(rows!==1&&rows!==4))return fail("Use spritesheet com 1 ou 4 linhas (sul, oeste, leste, norte).");
  const clips={} as Clips;
  for(const [index,direction] of DIRECTIONS.entries()){
    const row=preset==="lpc"?({north:8,west:9,south:10,east:11}[direction]):preset==="rows"&&rows===4?index:0;
    const count=preset==="lpc"?9:preset==="static"?1:Math.min(cols,32);
    clips[direction]={idle:{fps:1,frames:[{x:0,y:row}]},walk:{fps,frames:Array.from({length:count},(_,x)=>({x,y:row}))}};
  }
  return validateAppearance({schemaVersion:1,kind:"sprite",image:{dataUrl,...dimensions},frameWidth:width,frameHeight:height,clips,credits}) as SpriteAppearance;
}
export function spriteFrame(appearance:SpriteAppearance,direction:Direction,motion:Motion,timeMs:number){
  const clip=appearance.clips[direction][motion];
  const at=Number.isFinite(timeMs)?Math.max(0,timeMs):0;
  const frame=clip.frames[Math.floor(at*clip.fps/1000)%clip.frames.length]!;
  return {x:frame.x*appearance.frameWidth,y:frame.y*appearance.frameHeight,width:appearance.frameWidth,height:appearance.frameHeight};
}
