import { createRasterMap, validateDocument, type MapDocumentV1 } from "../../../../../packages/world/src/maps/document.ts";
import { GENERATOR_TILE as TILE, seedHash, type DungeonResult, type Palette } from "../../../../../packages/world/src/maps/generator.ts";

// Original, deterministic tile art. Palette changes color only, never collision.
const PALETTES:Record<Palette,{floors:string[];floorEdge:string;floorShade:string;wall:string;wallTop:string;wallJoint:string;wallShadow:string;detail:string}> = {
  stone:{floors:["#3d4845","#424d47","#46514b"],floorEdge:"#576057",floorShade:"#2e3b38",wall:"#68716a",wallTop:"#859087",wallJoint:"#414e47",wallShadow:"#273833",detail:"#b6bf9e"},
  moss:{floors:["#3a4c38","#40523a","#46583f"],floorEdge:"#5c714a",floorShade:"#2c3b2b",wall:"#566748",wallTop:"#7b8b60",wallJoint:"#3a4d34",wallShadow:"#25392a",detail:"#9ab86d"},
  sand:{floors:["#8d7455","#957c5b","#a08462"],floorEdge:"#b09776",floorShade:"#6f5a43",wall:"#a78b62",wallTop:"#c6aa82",wallJoint:"#806546",wallShadow:"#5f4a34",detail:"#dfc18e"},
};

export function drawGeneratedMap(canvas:HTMLCanvasElement,result:DungeonResult){
  const {grid,spec}=result,p=PALETTES[spec.palette],seed=seedHash(spec.seed);
  canvas.width=grid.width*TILE;canvas.height=grid.height*TILE;
  const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Não foi possível desenhar o mapa.");
  ctx.imageSmoothingEnabled=false;
  const rect=(x:number,y:number,w:number,h:number,color:string)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
  const wallAt=(x:number,y:number)=>x<0||y<0||x>=grid.width||y>=grid.height||grid.cells[y*grid.width+x]===3;
  for(let y=0;y<grid.height;y++)for(let x=0;x<grid.width;x++){
    const X=x*TILE,Y=y*TILE,variant=((Math.imul(x+1,73856093)^Math.imul(y+1,19349663)^seed)>>>0)%13;
    if(wallAt(x,y)){
      rect(X,Y,TILE,TILE,p.wallShadow);
      rect(X+1,Y+1,30,22,p.wall);rect(X+1,Y+1,30,2,p.wallTop);
      rect(X+1,Y+11,30,2,p.wallJoint);rect(X+(variant%2?12:19),Y+3,2,8,p.wallJoint);rect(X+(variant%2?23:10),Y+13,2,9,p.wallJoint);
      rect(X+1,Y+23,30,7,p.wallJoint);rect(X+1,Y+29,30,2,p.wallShadow);
      if(!wallAt(x,y+1)&&variant===0){rect(X+12,Y+19,8,8,"#513e2a");rect(X+14,Y+14,4,9,"#bb773e");rect(X+13,Y+9,6,8,"#e4a74e");rect(X+15,Y+7,3,7,"#f8d98a");}
    }else{
      rect(X,Y,TILE,TILE,p.floors[variant%3]!);rect(X+1,Y+1,30,1,p.floorEdge);rect(X+1,Y+1,1,29,p.floorEdge);rect(X+1,Y+30,30,1,p.floorShade);
      if(variant<3){rect(X+7,Y+8,5,1,p.floorShade);rect(X+11,Y+9,1,6,p.floorShade);}
      if(variant===6){rect(X+21,Y+22,3,1,p.detail);rect(X+24,Y+23,2,1,p.floorShade);}
      if(wallAt(x,y-1)&&spec.mode==="dungeon"){rect(X+1,Y+1,30,3,p.floorShade);}
    }
  }
}
export function generatedDocument(result:DungeonResult):MapDocumentV1 {
  const canvas=document.createElement("canvas");drawGeneratedMap(canvas,result);
  const image={kind:"raster" as const,width:canvas.width,height:canvas.height,mime:"image/png" as const,dataUrl:canvas.toDataURL("image/png")};
  const title=result.spec.mode==="dungeon"?`Masmorra — ${result.spec.seed}`:"Mapa vazio";
  return validateDocument({...createRasterMap(crypto.randomUUID(),title,image),grid:result.grid,spawn:result.spawn,generation:result.spec});
}
