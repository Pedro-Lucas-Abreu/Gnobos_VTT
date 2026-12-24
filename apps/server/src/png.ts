import {crc32,inflateSync} from "node:zlib";

const SIGNATURE=Buffer.from([137,80,78,71,13,10,26,10]);
const INVALID="Imagem PNG inválida ou dimensões incompatíveis.";
const bad=():never=>{throw new Error(INVALID);};
/**
 * Accept only the browser's normalized RGB/RGBA, 8-bit, non-interlaced PNG.
 * Validate every chunk and the bounded zlib scanline stream before publication.
 * Keep only IHDR, IDAT, IEND (and valid sRGB), dropping ancillary metadata.
 */
export function validatePublishedPng(dataUrl:string,width:number,height:number):string{
  const png=Buffer.from(dataUrl.slice("data:image/png;base64,".length),"base64");
  if(png.length<45||!png.subarray(0,8).equals(SIGNATURE))return bad();
  let at=8,channels=0,idatState=0,ended=false,chunkCount=0,hasSrgb=false;
  const parts:Buffer[]=[SIGNATURE],compressed:Buffer[]=[];
  while(at<png.length){
    if(++chunkCount>16_384||png.length-at<12)return bad();
    const size=png.readUInt32BE(at),end=at+12+size;
    if(size>png.length-at-12)return bad();
    const type=png.toString("latin1",at+4,at+8),body=png.subarray(at+8,end-4);
    if(!/^[A-Za-z]{2}[A-Z][A-Za-z]$/.test(type)||crc32(png.subarray(at+4,end-4))!==png.readUInt32BE(end-4))return bad();
    if(at===8){
      if(type!=="IHDR"||size!==13||body.readUInt32BE(0)!==width||body.readUInt32BE(4)!==height||
         body[8]!==8||body[10]!==0||body[11]!==0||body[12]!==0)return bad();
      channels=body[9]===2?3:body[9]===6?4:0;
      if(!channels)return bad();
      parts.push(png.subarray(at,end));
    }else if(type==="IDAT"){
      if(!channels||idatState===2)return bad();
      idatState=1;compressed.push(body);parts.push(png.subarray(at,end));
    }else if(type==="IEND"){
      if(!idatState||size!==0||end!==png.length)return bad();
      ended=true;parts.push(png.subarray(at,end));
    }else{
      if(idatState===1)idatState=2;
      // Only truecolor PNG is supported: strip optional metadata, and reject
      // unknown critical chunks or transparent-color keys (use RGBA instead).
      if(type==="IHDR"||type==="tRNS"||type[0]===type[0]?.toUpperCase()&&type!=="PLTE")return bad();
      if(type==="sRGB"&&!hasSrgb&&idatState===0&&size===1&&body[0]!<=3){hasSrgb=true;parts.push(png.subarray(at,end));}
    }
    at=end;if(ended)break;
  }
  if(!ended||!compressed.length)return bad();
  const stride=width*channels+1,expected=stride*height;
  // A malformed stream can expand far beyond its declared size. Node enforces
  // the output limit before we inspect the scanlines.
  try{
    const payload=Buffer.concat(compressed);
    const result=inflateSync(payload,{maxOutputLength:expected,info:true}) as unknown as {buffer:Buffer;engine:{bytesWritten:number}};
    const raw=result.buffer;
    if(result.engine.bytesWritten!==payload.length||raw.length!==expected)return bad();
    for(let row=0;row<height;row++)if(raw[row*stride]!>4)return bad();
  }catch{return bad();}
  return "data:image/png;base64,"+Buffer.concat(parts).toString("base64");
}

/** A large scene is never sent repeatedly at the small-message rate. */
export function sceneCooldown(dataUrl?:string):number{
  return Math.max(500,Math.ceil((dataUrl?.length??0)/(2*1024*1024)*1000));
}
