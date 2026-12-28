/** Any picture the browser can read, redrawn as a small JPEG (which also drops camera metadata). */
export async function shrink(file:File,steps:readonly (readonly [number,number])[],max:number){
  const bitmap=await createImageBitmap(file);
  for(const [side,quality] of steps){
    const scale=Math.min(1,side/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const g=canvas.getContext("2d")!;g.fillStyle="#fff";g.fillRect(0,0,canvas.width,canvas.height);g.drawImage(bitmap,0,0,canvas.width,canvas.height);
    const url=canvas.toDataURL("image/jpeg",quality);
    if(url.length<=max)return url;
  }
  throw new Error("A foto é grande demais.");
}
