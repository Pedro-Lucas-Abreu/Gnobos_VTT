import {createDemoMap,validateDocument,type MapDocumentV1} from "@gnobos/world/maps/document";
import type {PublishedSceneV1} from "@gnobos/protocol";
import {drawMap} from "../features/maps/draw.ts";
import {decodeMapImage} from "../features/maps/image.ts";

export function editPublishedMap(published:PublishedSceneV1):MapDocumentV1{
  const r=published.raster;
  if(!r?.dataUrl)return createDemoMap();
  const {vision:_,...prep}=published.prep??{vision:false};
  return {...prep as Pick<MapDocumentV1,"doors"|"fog"|"lighting">,schemaVersion:1,id:published.scene.id,title:published.scene.title,grid:published.scene.grid,spawn:published.spawn,
    alignment:{cellSize:r.cellSize,originX:r.originX,originY:r.originY},
    image:{kind:"raster",width:r.width,height:r.height,mime:"image/png",dataUrl:r.dataUrl}};
}
export async function preparePublication(doc:MapDocumentV1):Promise<MapDocumentV1>{
  const canvas=document.createElement("canvas");
  const bitmap=doc.image.kind==="raster"?await decodeMapImage(doc.image.dataUrl):null;
  if(bitmap&&(bitmap.naturalWidth!==doc.image.width||bitmap.naturalHeight!==doc.image.height))throw new Error("Dimensões da imagem incompatíveis.");
  // No secret layers, grid paint, entry marker or test token baked into the public image.
  drawMap(canvas,{...doc,doors:undefined},bitmap,false,false,false,null,[],null,true);
  const {generation:_, ...rest}=doc;
  return validateDocument({...rest,image:{kind:"raster",width:canvas.width,height:canvas.height,mime:"image/png",dataUrl:canvas.toDataURL("image/png")}});
}
