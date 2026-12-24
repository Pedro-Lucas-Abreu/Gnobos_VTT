import { OPEN, WALL, type Cell, type Grid, type Terrain } from "../terrain.ts";

export const GENERATOR_VERSION = 1 as const;
export const GENERATOR_TILE = 32;
export type Palette = "stone" | "moss" | "sand";
export type GenerationSpec = Readonly<{
  algorithmVersion: 1;
  mode: "dungeon" | "blank";
  seed: string;
  width: number;
  height: number;
  roomCount: number;
  corridorWidth: 1 | 2 | 3;
  palette: Palette;
}>;
type Rect = Readonly<{x:number;y:number;width:number;height:number}>;
export type GeneratedRoom = Rect & Readonly<{id:string;center:Cell}>;
export type DungeonResult = Readonly<{
  spec:GenerationSpec; grid:Grid; spawn:Cell;
  rooms:readonly GeneratedRoom[];
  connections:readonly Readonly<{from:string;to:string}>[];
}>;

function integer(value:unknown,min:number,max:number):number {
  if(typeof value!=="number"||!Number.isSafeInteger(value)||value<min||value>max)throw new Error("Configuração do gerador fora dos limites.");
  return value;
}
export function validateGenerationSpec(value:unknown):GenerationSpec {
  if(!value||typeof value!=="object"||Array.isArray(value))throw new Error("Configuração do gerador inválida.");
  const s=value as Record<string,unknown>;
  if(s.algorithmVersion!==GENERATOR_VERSION||
      (s.mode!=="dungeon"&&s.mode!=="blank")||
      typeof s.seed!=="string"||s.seed.length<1||s.seed.length>64||!s.seed.trim()||
      (s.palette!=="stone"&&s.palette!=="moss"&&s.palette!=="sand"))throw new Error("Configuração ou versão do gerador inválida.");
  if(s.mode==="blank"&&s.roomCount!==0)throw new Error("Um mapa vazio não possui salas.");
  return {algorithmVersion:1,mode:s.mode,seed:s.seed,width:integer(s.width,12,96),height:integer(s.height,12,80),
    roomCount:s.mode==="blank"?0:integer(s.roomCount,2,24),corridorWidth:integer(s.corridorWidth,1,3) as 1|2|3,palette:s.palette};
}

// FNV-1a over JS code units; Mulberry32. Algorithm and version are intentionally fixed.
export function seedHash(seed:string):number {
  let h=2166136261;
  for(let i=0;i<seed.length;i++){h^=seed.charCodeAt(i);h=Math.imul(h,16777619);}
  return h>>>0;
}
function randomSource(seed:string){
  let state=seedHash(seed);
  return ()=>{
    state=(state+0x6D2B79F5)>>>0;
    let t=state;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}
const MIN_PARTITION=6;
const center=(r:Rect):Cell=>({x:r.x+Math.floor(r.width/2),y:r.y+Math.floor(r.height/2)});
const distance=(a:Cell,b:Cell)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);

/** Binary space partitioning plus a minimum spanning tree of orthogonal room connections.
 * Results are pure and deterministic; actual room count may be lower on a small grid.
 */
export function generateDungeon(value:GenerationSpec):DungeonResult {
  const spec=validateGenerationSpec(value);
  const {width,height,roomCount,corridorWidth}=spec;
  const rng=randomSource(spec.seed);
  const rand=(min:number,max:number)=>min+Math.floor(rng()*(max-min+1));
  if(spec.mode==="blank"){
    return {spec,grid:{width,height,cells:Array<Terrain>(width*height).fill(OPEN)},spawn:{x:Math.floor(width/2),y:Math.floor(height/2)},rooms:[],connections:[]};
  }
  const cells=Array<Terrain>(width*height).fill(WALL);
  const bounds:Rect[]=[{x:1,y:1,width:width-2,height:height-2}];
  const splittable=(r:Rect)=>r.width>=2*MIN_PARTITION||r.height>=2*MIN_PARTITION;
  while(bounds.length<roomCount){
    const candidate=bounds.map((r,i)=>({r,i})).filter(({r})=>splittable(r)).sort((a,b)=>b.r.width*b.r.height-a.r.width*a.r.height||a.i-b.i)[0];
    if(!candidate)break;
    const {r,i}=candidate;
    const canX=r.width>=MIN_PARTITION*2,canY=r.height>=MIN_PARTITION*2;
    const vertical=canX&&(!canY||r.width>r.height*1.35||(r.width>=r.height*.75&&rng()<.5));
    const size=vertical?r.width:r.height;
    const minimum=Math.max(MIN_PARTITION,Math.floor(size*.35)),maximum=Math.min(size-MIN_PARTITION,Math.ceil(size*.65));
    const split=rand(minimum,maximum);
    const halves:Rect[]=vertical?
      [{...r,width:split},{...r,x:r.x+split,width:r.width-split}]:
      [{...r,height:split},{...r,y:r.y+split,height:r.height-split}];
    bounds.splice(i,1,...halves);
  }
  if(bounds.length<2)throw new Error("A área é muito pequena para duas salas. Aumente o tamanho.");
  const carve=(x:number,y:number)=>{if(x>0&&y>0&&x<width-1&&y<height-1)cells[y*width+x]=OPEN;};
  const rooms:GeneratedRoom[]=bounds.map((part,i)=>{
    const rw=rand(3,Math.min(12,part.width-2)),rh=rand(3,Math.min(10,part.height-2));
    const r={x:part.x+rand(1,part.width-rw-1),y:part.y+rand(1,part.height-rh-1),width:rw,height:rh};
    for(let y=r.y;y<r.y+rh;y++)for(let x=r.x;x<r.x+rw;x++)carve(x,y);
    return {...r,id:`r${i+1}`,center:center(r)};
  });
  const before=Math.floor((corridorWidth-1)/2),after=corridorWidth-1-before;
  function segment(a:Cell,b:Cell){
    if(a.x!==b.x&&a.y!==b.y)throw new Error("Corridor must be orthogonal");
    for(let y=Math.min(a.y,b.y);y<=Math.max(a.y,b.y);y++)for(let x=Math.min(a.x,b.x);x<=Math.max(a.x,b.x);x++){
      for(let dy=-before;dy<=after;dy++)for(let dx=-before;dx<=after;dx++)carve(x+dx,y+dy);
    }
  }
  const connected=new Set([0]),connections:{from:string;to:string}[]=[];
  while(connected.size<rooms.length){
    let best:{a:number;b:number;cost:number}|undefined;
    for(const a of connected)for(let b=0;b<rooms.length;b++)if(!connected.has(b)){
      const cost=distance(rooms[a]!.center,rooms[b]!.center);
      if(!best||cost<best.cost)best={a,b,cost};
    }
    if(!best)throw new Error("Disconnected room graph");
    const from=rooms[best.a]!,to=rooms[best.b]!;
    const bend=rng()<.5?{x:to.center.x,y:from.center.y}:{x:from.center.x,y:to.center.y};
    segment(from.center,bend);segment(bend,to.center);
    connected.add(best.b);connections.push({from:from.id,to:to.id});
  }
  return {spec,grid:{width,height,cells},spawn:rooms[0]!.center,rooms,connections};
}
