import type {ModularAppearance,Direction,Motion} from "./appearance.ts";
export const TOKEN_SIZE=32;
export type PixelRect={x:number;y:number;width:number;height:number;color:string};
export const FRAME_MS={walk:125,idle:600} as const;
export const FRAME_COUNT={walk:4,idle:2} as const;
/** Index of the visible frame; non-finite or negative times fall back to the first one. */
export function animationFrame(motion:Motion,timeMs:number):number{
  const at=Number.isFinite(timeMs)?Math.max(0,timeMs):0;
  return Math.floor(at/FRAME_MS[motion])%FRAME_COUNT[motion];
}
/** Deterministic original 32x32 modular pixel art, independent of Canvas and Phaser. */
export function composeCharacter(a:ModularAppearance,direction:Direction,motion:Motion,timeMs:number):PixelRect[]{
  const frame=animationFrame(motion,timeMs);
  const swing=motion==="walk"?[0,2,0,-2][frame]!:0;
  const bob=motion==="walk"?frame%2:frame;
  const short=a.species==="dwarf"||a.species==="halfling"?3:0;
  const y=bob+short;
  const out:PixelRect[]=[];
  const ink="#1d2428", metal="#a8bfc2", leather="#634832", gold=a.accentColor;
  const rect=(x:number,yy:number,w:number,h:number,c:string)=>{out.push({x:direction==="east"?32-x-w:x,y:yy,width:w,height:h,color:c});};
  const skin=a.skinColor, hair=a.hairColor, cloth=a.outfitColor;
  const side=direction==="west"||direction==="east",back=direction==="north";
  rect(7,28,18,2,"#172825");rect(9,27,14,1,"#172825");
  if(a.accessory==="cape"){rect(9,15+y,14,10-short,ink);rect(10,16+y,12,9-short,gold);rect(12,20+y,2,5-short,cloth);}
  rect(11,23+y,4,6-short-swing/2,ink);rect(17,23+y,4,6-short+swing/2,ink);
  rect(12,24+y,3,Math.floor(3-short/3),leather);rect(17,24+y,3,Math.floor(3-short/3),leather);
  rect(9,15+y,14,9-short,ink);rect(10,16+y,12,7-short,cloth);
  if(a.outfit==="armor"){rect(10,16+y,12,2,metal);rect(12,18+y,8,4-short,metal);}
  if(a.outfit==="robe"){rect(10,20+y,12,6-short,ink);rect(11,20+y,10,5-short,cloth);rect(15,20+y,2,5-short,gold);}
  if(a.outfit==="leather"){rect(10,17+y,3,5-short,leather);rect(19,17+y,3,5-short,leather);}
  rect(10,21+y,12,2,ink);rect(15,21+y,2,2,gold);
  rect(7,16+y+swing,3,6,ink);rect(8,17+y+swing,2,4,cloth);rect(8,21+y+swing,2,2,skin);
  rect(22,16+y-swing,3,6,ink);rect(22,17+y-swing,2,4,cloth);rect(22,21+y-swing,2,2,skin);
  rect(10,5+y,12,11,ink);rect(11,6+y,10,9,skin);rect(12,14+y,8,2,skin);
  if(a.species==="elf"||a.species==="orc"){rect(8,7+y,3,5,ink);rect(9,8+y,2,3,skin);rect(21,7+y,3,5,ink);rect(21,8+y,2,3,skin);}
  if(a.species==="tiefling"){rect(10,2+y,2,4,gold);rect(9,1+y,2,2,ink);rect(20,2+y,2,4,gold);rect(21,1+y,2,2,ink);}
  if(a.hair!=="none"||back){rect(11,6+y,10,3,hair);rect(11,9+y,2,3,hair);rect(19,9+y,2,3,hair);}
  if(a.hair==="long"||a.hair==="braid"){rect(10,10+y,2,7,hair);rect(20,10+y,2,7,hair);}
  if(a.hair==="braid"){rect(20,15+y,2,4,hair);rect(20,18+y,2,1,gold);}
  if(back){rect(12,9+y,8,6,a.hair==="none"?skin:hair);}
  else if(side){rect(12,10+y,2,2,ink);rect(10,12+y,3,2,skin);}
  else {rect(13,10+y,2,2,ink);rect(18,10+y,2,2,ink);rect(15,13+y,3,1,"#784b42");}
  if(a.species==="orc"&&!back){rect(12,13+y,1,2,"#e5e3cb");rect(19,13+y,1,2,"#e5e3cb");}
  if(a.species==="dwarf"&&!back&&a.hair!=="none"){rect(12,13+y,8,3,hair);rect(14,16+y,4,2,hair);}
  if(a.accessory==="hat"){rect(8,6+y,16,2,ink);rect(11,3+y,10,3,cloth);rect(10,5+y,12,1,gold);}
  if(a.weapon==="sword"){rect(25,10+y-swing,2,10,metal);rect(24,19+y-swing,4,2,gold);rect(25,21+y-swing,2,4,leather);}
  if(a.weapon==="axe"){rect(25,11+y-swing,2,13,leather);rect(24,9+y-swing,5,6,metal);rect(28,10+y-swing,1,4,gold);}
  if(a.weapon==="staff"){rect(25,4+y-swing,2,23,leather);rect(24,3+y-swing,4,4,gold);rect(25,4+y-swing,2,2,cloth);}
  if(a.weapon==="bow"){rect(25,11+y-swing,2,11,leather);rect(27,13+y-swing,1,7,leather);rect(24,12+y-swing,1,9,metal);}
  if(a.accessory==="shield"){rect(5,18+y+swing,7,8,ink);rect(6,19+y+swing,5,6,cloth);rect(8,19+y+swing,1,6,gold);rect(6,21+y+swing,5,1,gold);}
  // Clip tiny extreme frames at the fixed token bounds.
  return out.flatMap(r=>{const x=Math.max(0,r.x),yy=Math.max(0,r.y),w=Math.min(TOKEN_SIZE,r.x+r.width)-x,h=Math.min(TOKEN_SIZE,r.y+r.height)-yy;
    return w>0&&h>0?[{x,y:yy,width:w,height:h,color:r.color}]:[];});
}
