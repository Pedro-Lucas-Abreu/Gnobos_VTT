import {MAX_IMAGE_BYTES,MAX_IMAGE_SIDE,rasterSignature,validMime,type MapImage} from "../../../../../packages/world/src/maps/document.ts";

function readDataUrl(file:File):Promise<string>{
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error("Não foi possível ler a imagem."));reader.readAsDataURL(file);
  });
}
export async function decodeMapImage(source:string):Promise<HTMLImageElement>{
  const image=new Image();image.src=source;
  await image.decode();
  if(image.naturalWidth<8||image.naturalHeight<8||image.naturalWidth>MAX_IMAGE_SIDE||image.naturalHeight>MAX_IMAGE_SIDE)throw new Error("A imagem deve ter entre 8 e 4096 pixels por lado.");
  return image;
}
export async function importRaster(file:File):Promise<{image:MapImage;bitmap:HTMLImageElement}>{
  if(!validMime(file.type)||file.size>MAX_IMAGE_BYTES||file.size<12)throw new Error("Escolha PNG, JPG ou WebP de até 8 MiB.");
  if(!rasterSignature(new Uint8Array(await file.slice(0,12).arrayBuffer()),file.type))throw new Error("O formato real do arquivo não corresponde à imagem.");
  const dataUrl=await readDataUrl(file),bitmap=await decodeMapImage(dataUrl);
  return {image:{kind:"raster",width:bitmap.naturalWidth,height:bitmap.naturalHeight,mime:file.type,dataUrl},bitmap};
}
