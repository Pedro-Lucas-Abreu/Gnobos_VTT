import {crc32,deflateSync,inflateSync} from "node:zlib";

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

export type Pixels={width:number;height:number;rgba:Uint8Array};
/** Only for data that already passed validatePublishedPng. */
export function decodePng(dataUrl:string):Pixels{
  const png=Buffer.from(dataUrl.slice("data:image/png;base64,".length),"base64");
  const width=png.readUInt32BE(16),height=png.readUInt32BE(20),channels=png[25]===2?3:4;
  const idat:Buffer[]=[];
  for(let at=8;at<png.length;){
    const size=png.readUInt32BE(at);
    if(png.toString("latin1",at+4,at+8)==="IDAT")idat.push(png.subarray(at+8,at+8+size));
    at+=12+size;
  }
  const stride=width*channels,raw=inflateSync(Buffer.concat(idat),{maxOutputLength:(stride+1)*height});
  const lines=new Uint8Array(stride*height);
  for(let y=0;y<height;y++){
    const filter=raw[y*(stride+1)],from=y*(stride+1)+1,to=y*stride;
    for(let x=0;x<stride;x++){
      const a=x>=channels?lines[to+x-channels]!:0,b=y?lines[to+x-stride]!:0,c=y&&x>=channels?lines[to+x-stride-channels]!:0;
      let add=0;
      if(filter===1)add=a;else if(filter===2)add=b;else if(filter===3)add=(a+b)>>1;
      else if(filter===4){const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);add=pa<=pb&&pa<=pc?a:pb<=pc?b:c;}
      lines[to+x]=raw[from+x]!+add;
    }
  }
  const rgba=new Uint8Array(width*height*4).fill(255);
  for(let i=0;i<width*height;i++)for(let c=0;c<channels;c++)rgba[i*4+c]=lines[i*channels+c]!;
  return {width,height,rgba};
}
export function encodePng({width,height,rgba}:Pixels):string{
  const chunk=(type:string,body:Buffer)=>{
    const out=Buffer.alloc(body.length+12);
    out.writeUInt32BE(body.length,0);out.write(type,4,"latin1");body.copy(out,8);
    out.writeUInt32BE(crc32(out.subarray(4,8+body.length)),8+body.length);
    return out;
  };
  const head=Buffer.alloc(13);head.writeUInt32BE(width,0);head.writeUInt32BE(height,4);head[8]=8;head[9]=6;
  const raw=Buffer.alloc((width*4+1)*height);
  for(let y=0;y<height;y++)raw.set(rgba.subarray(y*width*4,(y+1)*width*4),y*(width*4+1)+1);
  return "data:image/png;base64,"+Buffer.concat([SIGNATURE,chunk("IHDR",head),chunk("IDAT",deflateSync(raw,{level:1})),chunk("IEND",Buffer.alloc(0))]).toString("base64");
}
