import {readAppearance,writeAppearance,type Appearance,type SpriteAppearance} from "@gnobos/world/characters/appearance";
// One saved look per browser. Storage may be blocked, so every access is guarded.
const KEY="gnobos:appearance:v1";
export function loadSavedAppearance():Appearance|null{
  try{const raw=localStorage.getItem(KEY);return raw?readAppearance(raw):null;}catch{return null;}
}
export function saveAppearance(appearance:Appearance):boolean{
  try{localStorage.setItem(KEY,writeAppearance(appearance));return true;}catch{return false;}
}
/** The server only accepts 8-bit RGB/RGBA non-interlaced PNG, so re-encode through a canvas. */
export async function normalizeSprite(sprite:SpriteAppearance):Promise<SpriteAppearance>{
  const image=new Image();image.src=sprite.image.dataUrl;await image.decode();
  const canvas=document.createElement("canvas");canvas.width=sprite.image.width;canvas.height=sprite.image.height;
  canvas.getContext("2d")!.drawImage(image,0,0);
  return {...sprite,image:{...sprite.image,dataUrl:canvas.toDataURL("image/png")}};
}
