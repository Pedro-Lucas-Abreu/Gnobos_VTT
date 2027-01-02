import { useEffect, useRef } from "react";
import * as Phaser from "phaser";
import { spriteFrame } from "@gnobos/world/characters/appearance";
import type { FogImage } from "./core/map-memory.ts";
import {areaCells,distanceText,spellCells,squares} from "@gnobos/protocol";
import {areaOn} from "./core/area.ts";
import type { ActiveEffect,ActiveImpact,ActiveMark, LoadedSprite } from "./core/use-features.ts";
import { drawStrike, strikeContact, strikeLunge } from "./core/strike-animation.ts";
import type { PublicPoi } from "@gnobos/world/interactions/model";
import { decodeAppearanceId } from "@gnobos/world/characters/ref";
import { createCompositionCache } from "@gnobos/world/characters/cache";
import type { ModularAppearance, Direction as Facing } from "@gnobos/world/characters/appearance";
import { TILE } from "@gnobos/world/demo";
import { drawSpell, SPELL_MS } from "./core/spell-fx.ts";
import { cellAt, center, corners, gridSize, middle } from "../../../packages/world/src/hex.ts";
import { canWalk, type Cell } from "@gnobos/world/terrain";
import type { Avatar, SceneViewV1, TableView, PublishedSceneV1 } from "@gnobos/protocol";

// Adapters replace visual drawing only; input, routing and labels remain in CORE.
export type BoardRenderers = {
  terrain?: (graphics:Phaser.GameObjects.Graphics,scene:SceneViewV1)=>void;
  avatar?: (graphics:Phaser.GameObjects.Graphics,avatar:Avatar,x:number,y:number,bob:number)=>void;
  overlay?: (graphics:Phaser.GameObjects.Graphics,view:TableView,scene:SceneViewV1)=>void;
};
function drawDefaultTerrain(g:Phaser.GameObjects.Graphics,scene:SceneViewV1){
        const grid = scene.grid;
        const rect = (x:number,y:number,w:number,h:number,c:number) => g.fillStyle(c).fillRect(x,y,w,h);
        if(grid.hex){
          for(let y=0;y<grid.height;y++) for(let x=0;x<grid.width;x++){
            const cell=shape(true,{x,y});
            g.fillStyle(canWalk(grid,{x,y})?[0x3b3f4f,0x343746,0x373a49][(x*19+y*37)%3]!:0x252731).fillPoints(cell,true);
            g.lineStyle(1,0x51556b,.6).strokePoints(cell,true);
          }
          return;
        }
        for (let y=0;y<grid.height;y++) for(let x=0;x<grid.width;x++){
          const X=x*TILE,Y=y*TILE, n=(x*19+y*37)%7;
          const open=canWalk(grid,{x,y});
          rect(X,Y,TILE,TILE,open?[0x3b3f4f,0x343746,0x373a49][n%3]!:0x252731);
          if(open){
            rect(X+2,Y+2,28,1,0x434658);
            rect(X+1,Y+1,1,30,0x3e4152);
            rect(X+1,Y+30,30,1,0x2a2c37);
            if(n===0){rect(X+18,Y+12,6,1,0x2a2c37);rect(X+23,Y+12,1,5,0x2a2c37);}
            if(n===3)rect(X+7,Y+23,3,2,0x474a5d);
          } else {
            rect(X+1,Y+1,30,22,0x4a4e61);rect(X+1,Y+1,30,2,0x5a5f78);
            rect(X+1,Y+12,30,2,0x313441);rect(X+16,Y+3,2,9,0x373a4a);
            rect(X+8,Y+14,2,8,0x373a4a);rect(X+1,Y+23,30,7,0x313442);
            rect(X+1,Y+29,30,2,0x191b25);
          }
        }
        // Floor markings and light sconces are original pixel-art decoration.
        for (const [x,y] of scene.id==="demo-crypt" ? [[5,6],[20,6],[3,9],[20,9],[8,13],[15,13]] : []) {
          const X=x!*TILE+16,Y=y!*TILE+15;
          rect(X-5,Y+6,10,4,0x20222a);rect(X-3,Y,6,9,0xa8733d);
          rect(X-3,Y-4,6,8,0xe7a950);rect(X-1,Y-6,3,7,0xffda7b);
        }
}
function drawDefaultAvatar(g:Phaser.GameObjects.Graphics,a:Avatar,x:number,y:number,bob:number){
          const tint=Number.parseInt(a.color.slice(1),16);
          const r=(dx:number,dy:number,w:number,h:number,c:number,alpha=1)=>g.fillStyle(c,alpha).fillRect(x+dx,y+dy-bob,w,h);

          r(-8,-12,16,22,0x1e1f27);
          r(-6,-11,12,10,0x483629);
          r(-5,-8,10,7,0xe1b48a);
          r(-7,-2,14,11,tint);
          r(-3,0,6,8,0x655442);
          r(-4,8,3,5,0x252731);r(2,8,3,5,0x252731);
          r(-7,1,3,7,0xc59673);r(4,1,3,7,0xc59673);
          if(a.direction!=="up"){r(-3,-6,2,2,0x2d2f3b);r(2,-6,2,2,0x2d2f3b);}
          if(!a.connected)r(-10,-14,20,28,0x13141a,0.65);
}


/** The middle of a cell in board pixels. */
const mid=(hex:boolean|undefined,cell:Cell)=>{const at=center(hex,cell);return {x:at.x*TILE,y:at.y*TILE};};
const shape=(hex:boolean|undefined,cell:Cell)=>corners(hex,cell).map(p=>new Phaser.Math.Vector2(p.x*TILE,p.y*TILE));

const FACING:Record<Avatar["direction"],Facing>={up:"north",down:"south",left:"west",right:"east",upleft:"west",upright:"east",downleft:"west",downright:"east"};
const compositions=createCompositionCache();
const decoded=new Map<string,ModularAppearance|null>();
function appearanceOf(id:string|undefined):ModularAppearance|null{
  if(!id||id.startsWith("sprite:"))return null;
  let found=decoded.get(id);
  if(found===undefined){
    try{found=decodeAppearanceId(id);}catch{found=null;}
    if(decoded.size>=64)decoded.clear();
    decoded.set(id,found);
  }
  return found;
}
function drawCharacter(g:Phaser.GameObjects.Graphics,look:ModularAppearance,a:Avatar,x:number,y:number,walking:boolean,time:number){
  for(const r of compositions.frame(look,FACING[a.direction],walking?"walk":"idle",time)){
    g.fillStyle(Number.parseInt(r.color.slice(1),16),a.connected?1:0.4).fillRect(x-16+r.x,y-18+r.y,r.width,r.height);
  }
}

export type MapPoint=Pick<PublicPoi,"id"|"kind"|"position"|"open"|"used">&{hidden?:boolean};
const POI_COLORS:Record<PublicPoi["kind"],number>={chest:0xc9974f,door:0x9a6b45,npc:0x838bb3,sign:0xd8d0b0,puzzle:0xb59ad9};
function drawPoint(g:Phaser.GameObjects.Graphics,p:MapPoint,hex?:boolean){
  const at=mid(hex,p.position),X=at.x-16,Y=at.y-16,alpha=p.hidden?0.35:1;
  g.fillStyle(0x171920,alpha*.8).fillRect(X+5,Y+5,22,22);
  g.fillStyle(POI_COLORS[p.kind],alpha);
  if(p.kind==="door")g.fillRect(X+(p.open?7:10),Y+6,p.open?4:12,20);
  else if(p.kind==="chest"){g.fillRect(X+8,Y+12,16,11);g.fillRect(X+9,Y+9,14,2);}
  else if(p.kind==="sign"){g.fillRect(X+9,Y+9,14,8);g.fillRect(X+15,Y+17,2,8);}
  else if(p.kind==="npc"){g.fillCircle(X+16,Y+12,4);g.fillRect(X+10,Y+17,12,8);}
  else g.fillTriangle(X+16,Y+7,X+24,Y+23,X+8,Y+23);
  g.lineStyle(1,p.used?0x606680:0xf4d48a,alpha).strokeRect(X+5,Y+5,22,22);
}
const PING_MS=3000,MARK_MS=15000;
function drawMark(g:Phaser.GameObjects.Graphics,m:ActiveMark,now:number,hex?:boolean){
  const {x:x0,y:y0}=mid(hex,m.from),{x,y}=mid(hex,m.to);
  if(m.kind==="ping"){const t=((now-m.at)%900)/900;g.lineStyle(3,0xffd166,1-t).strokeCircle(x0,y0,6+t*30);g.fillStyle(0xffd166,1).fillCircle(x0,y0,4);return;}
  for(const c of areaCells(m,hex))g.fillStyle(0xffa53c,.3).fillPoints(shape(hex,c),true);
  g.lineStyle(2,0xfff3c8,.95).lineBetween(x0,y0,x,y);g.fillStyle(0xfff3c8,1).fillCircle(x0,y0,4).fillCircle(x,y,4);
}
const EFFECT_MS=1200,IMPACT_DELAY=350,SHAKE_MS=450;
const impactDelay = (impact: ActiveImpact) => impact.strike ? strikeContact(impact.strike.style) : IMPACT_DELAY;
/** Only a multi-target spell carries a sequence. Give each visible segment an
 * individual path; the timestamps stagger presentation, never the game result. */
function drawMultiEffect(g:Phaser.GameObjects.Graphics,e:ActiveEffect,t:number,hex?:boolean,reduced=false){
  const a=mid(hex,e.from),b=mid(hex,e),dx=b.x-a.x,dy=b.y-a.y;
  const length=Math.hypot(dx,dy)||1,ux=dx/length,uy=dy/length;
  const ordinal=e.sequence??0;
  if(e.visual==="beam"){
    const fade=Math.max(0,1-t*1.25),travel=reduced?1:Math.min(1,t*9+.08);
    if(fade<=0)return;
    const count=Math.max(3,Math.min(20,Math.ceil(length/15)));
    const points:Phaser.Math.Vector2[]=[new Phaser.Math.Vector2(a.x,a.y)];
    // Deterministic zig-zag: the beam doesn't flicker randomly on each frame.
    for(let i=1;i<count;i++){
      const f=i/count;if(f>=travel)break;
      const wave=Math.sin((i+1)*4.29+ordinal*2.7)*Math.min(8,length*.12);
      points.push(new Phaser.Math.Vector2(a.x+dx*f-uy*wave,a.y+dy*f+ux*wave));
    }
    points.push(new Phaser.Math.Vector2(a.x+dx*travel,a.y+dy*travel));
    g.lineStyle(10,0x3d90ff,fade*.19).strokePoints(points,false);
    g.lineStyle(4,0x8acfff,fade*.9).strokePoints(points,false);
    g.lineStyle(1.3,0xeaf9ff,fade).strokePoints(points,false);
    if(travel>=1){g.fillStyle(0xd2f2ff,fade*.72).fillCircle(b.x,b.y,4);g.lineStyle(1.5,0x81c7ff,fade*.7).strokeCircle(b.x,b.y,5+t*20);}
  }else{
    const travel=reduced?1:Math.min(1,t*2.9);
    const sweep=Math.sin(travel*Math.PI)*Math.min(13,length*.17)*((ordinal%3)-1);
    const x=a.x+dx*travel-uy*sweep,y=a.y+dy*travel+ux*sweep;
    const fade=Math.max(0,1-t*.85);
    if(travel<1){
      const tail=Math.min(20,length*travel);
      g.lineStyle(8,0xf25728,fade*.22).lineBetween(x-ux*tail,y-uy*tail,x,y);
      g.lineStyle(4,0xff9b43,fade*.95).lineBetween(x-ux*tail*.7,y-uy*tail*.7,x,y);
      g.fillStyle(0xffe4a0,fade).fillCircle(x,y,4);
      for(let i=1;i<=3;i++){const back=tail*i/4,glimmer=Math.sin(i*3.5+ordinal)*4;
        g.fillStyle(0xffa543,fade*(1-i*.19)).fillCircle(x-ux*back-uy*glimmer,y-uy*back+ux*glimmer,Math.max(1,3-i*.5));}
    }else if(t<.66){
      const pulse=1-(t-.34)/.32;
      g.fillStyle(0xff812e,pulse*.42).fillCircle(b.x,b.y,7+t*10);
      g.lineStyle(1.6,0xffcc72,pulse).strokeCircle(b.x,b.y,7+t*12);
    }
  }
}
function drawEffect(g:Phaser.GameObjects.Graphics,e:ActiveEffect,now:number,hex?:boolean,reduced=false){
  const t=(now-e.at)/EFFECT_MS;
  if(t<0||t>=1||e.visual==="none")return;
  if(e.sequence!==undefined&&(e.visual==="beam"||e.visual==="projectile")){drawMultiEffect(g,e,t,hex,reduced);return;}
  const color=Number.parseInt(e.color.slice(1),16),alpha=1-t*.7;
  if(e.cells?.length){
    // Propagate through the visible footprint. Do not reconstruct cells lost to fog.
    const origin=mid(hex,e.directional ? e.from : e);
    const distance=(cell:Cell)=>{
      const pos=mid(hex,cell);
      return Math.hypot(pos.x-origin.x,pos.y-origin.y);
    };
    const radius=e.cells.reduce((r,cell)=>Math.max(r,distance(cell)),TILE);
    const front=radius*Math.min(1,t*2.7);
    for(const cell of e.cells){
      const d=distance(cell);
      if(d>front)continue;
      const pulse=Math.max(0,1-Math.abs(d-radius*t*2.7)/TILE);
      const border=shape(hex,cell);
      g.fillStyle(color,(0.33+pulse*.38)*alpha).fillPoints(border,true);
      g.lineStyle(1,color,alpha*.65).strokePoints(border,true);
    }
    if(t<.4)g.lineStyle(2,color,1-t*2.5).strokeCircle(origin.x,origin.y,6+t*30);
    return;
  }
  const {x:x0,y:y0}=mid(hex,e.from),{x,y}=mid(hex,e);
  if(e.visual==="projectile"){const f=Math.min(1,t*1.6);g.fillStyle(color,alpha).fillCircle(x0+(x-x0)*f,y0+(y-y0)*f,6);}
  else if(e.visual==="beam")g.lineStyle(5,color,alpha).lineBetween(x0,y0,x,y);
  else if(e.visual==="circle")g.lineStyle(3,color,alpha).strokeCircle(x,y,8+t*26);
  else{g.fillStyle(color,alpha*.6).fillCircle(x,y,6+t*34);g.lineStyle(2,color,alpha).strokeCircle(x,y,10+t*40);}
}

export function Board({ fog, points=[], effects=[], impacts=[], marks=[], sprites, portraits, art, sizes, scene, raster, renderers, view, ownId, target, onDestination, aimPreview, aimSelections=[] }: { aimSelections?:readonly {cell:Cell;ordinal:number}[];aimPreview?:(cell:Cell)=>readonly Cell[]; points?:readonly MapPoint[];effects?:readonly ActiveEffect[];impacts?:readonly ActiveImpact[];marks?:readonly ActiveMark[];sprites?:ReadonlyMap<string,LoadedSprite>;art?:ReadonlyMap<string,string>;sizes?:ReadonlyMap<string,number>;portraits?:ReadonlyMap<string,{hash:string;image:HTMLImageElement}>;scene:SceneViewV1;raster?:PublishedSceneV1["raster"];fog?:FogImage;renderers?:BoardRenderers;view: TableView; ownId:string; target:Cell|null; onDestination:(cell:Cell)=>void }) {
  const scale=raster?TILE/raster.cellSize:1;
  const left=raster?-raster.originX*scale:0,top=raster?-raster.originY*scale:0;
  const hex=scene.grid.hex,size=gridSize(hex,scene.grid.width,scene.grid.height);
  const W=raster?raster.width*scale:size.width*TILE,H=raster?raster.height*scale:size.height*TILE;
  const node = useRef<HTMLDivElement>(null);
  const current = useRef({ view, ownId, target, onDestination, aimPreview, aimSelections, renderers, points, effects, impacts, marks, sprites, portraits, art, sizes, fog });
  const fogDrawn = useRef(-1);
  current.current = { view, ownId, target, onDestination, aimPreview, aimSelections, renderers, points, effects, impacts, marks, sprites, portraits, art, sizes, fog };
  useEffect(() => {
    if (!node.current) return;
    const host = node.current;
    let disposed=false;
    class Dungeon extends Phaser.Scene {
      asked=new Set<string>();
      hover:Cell|null=null;
      preview:(cell:Cell)=>readonly Cell[]=()=>[];
      previewCell:Cell|null=null;
      previewCells:readonly Cell[]=[];
      terrain!: Phaser.GameObjects.Graphics;
      actors!: Phaser.GameObjects.Graphics;
      overlay!: Phaser.GameObjects.Graphics;
      magic!: Phaser.GameObjects.Graphics;
      markers!: Phaser.GameObjects.Graphics;
      images = new Map<string, Phaser.GameObjects.Image>();
      labels = new Map<string, Phaser.GameObjects.Text>();
      positions = new Map<string, {x:number;y:number}>();
      walkingUntil = new Map<string, number>();
      shaking: ActiveImpact[] = [];
      motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
      shown = new Set<number>();
      markLabels = new Map<string, Phaser.GameObjects.Text>();
      aimLabels = new Map<string, Phaser.GameObjects.Text>();
      create() {
        this.terrain = this.add.graphics();
        this.markers = this.add.graphics();
        this.actors = this.add.graphics();
        this.overlay = this.add.graphics().setDepth(1);
        this.magic = this.add.graphics().setDepth(1.5).setBlendMode(Phaser.BlendModes.ADD);
        const covered=current.current.fog;
        if(covered){
          this.textures.addCanvas("fog-map",covered.canvas);
          this.add.image(left,top,"fog-map").setOrigin(0).setScale(scale).setDepth(-1);
          fogDrawn.current=-1;
        }else if(raster?.dataUrl){
          const image=new Image();
          image.onload=()=>{if(!disposed&&this.sys.isActive()){
            this.textures.addImage("published-map",image);
            this.add.image(left,top,"published-map").setOrigin(0).setScale(scale).setDepth(-1);
          }};
          image.onerror=()=>{if(!disposed&&this.sys.isActive())this.add.text(12,12,"Não foi possível exibir a imagem.",{color:"#fff"});};
          image.src=raster.dataUrl;
        }else (current.current.renderers?.terrain??drawDefaultTerrain)(this.terrain,scene);
        if(hex&&(covered||raster?.dataUrl)){
          const lines=this.add.graphics().setDepth(-.5).lineStyle(1,0xf2ead2,.22);
          for(let y=0;y<scene.grid.height;y++)for(let x=0;x<scene.grid.width;x++)lines.strokePoints(shape(true,{x,y}),true);
        }
        const fit = () => {
          const cam=this.cameras.main;
          cam.setZoom(Math.min(host.clientWidth/(W+36),host.clientHeight/(H+36)));
          cam.centerOn(left+W/2,top+H/2);
        };
        this.scale.on("resize", fit);
        fit();
        this.input.on("pointerdown", (p:Phaser.Input.Pointer) => {
          if(!p.leftButtonDown()) return;
          const world=this.cameras.main.getWorldPoint(p.x,p.y);
          current.current.onDestination(cellAt(hex,world.x/TILE,world.y/TILE));
        });
        this.input.on("pointermove", (p:Phaser.Input.Pointer) => {
          const world=this.cameras.main.getWorldPoint(p.x,p.y);
          this.hover=cellAt(hex,world.x/TILE,world.y/TILE);
        });
        this.input.on("gameout", () => { this.hover=null; });
        this.input.on("wheel", (_p:unknown,_objects:unknown,_dx:number,dy:number) => {
          const cam=this.cameras.main;
          const min=Math.min(host.clientWidth/(W+36),host.clientHeight/(H+36));
          cam.setZoom(Phaser.Math.Clamp(cam.zoom*(dy>0?0.9:1.1),min,Math.max(min,1.8)));
        });
      }
      update(time:number, delta:number) {
        const {view, ownId, target, impacts}=current.current;
        const now=performance.now();
        const reducedMotion=this.motionPreference.matches;
        const covered=current.current.fog;
        if(covered&&covered.version!==fogDrawn.current&&this.textures.exists("fog-map")){
          (this.textures.get("fog-map") as Phaser.Textures.CanvasTexture).refresh();
          fogDrawn.current=covered.version;
        }
        const g=this.actors;
        g.clear();
        this.markers.clear();
        const preview=current.current.aimPreview;
        if(preview&&this.hover){
          if(preview!==this.preview||this.hover.x!==this.previewCell?.x||this.hover.y!==this.previewCell?.y){
            this.preview=preview;this.previewCell=this.hover;this.previewCells=preview(this.hover);
          }
          for(const cell of this.previewCells) this.markers.fillStyle(0xffad61,.35).fillPoints(shape(hex,cell),true);
        }
        for(const p of current.current.points)drawPoint(this.markers,p,hex);
        if(target){
          const at=mid(hex,target);
          g.lineStyle(2,0xd5b66f,0.9).strokeRect(at.x-12,at.y-12,24,24);
          g.fillStyle(0xe0bd78,0.22).fillRect(at.x-12,at.y-12,24,24);
        }
        for(const [id,a] of Object.entries(view.players)){
          // Big creatures are drawn over the middle of all the cells they cover.
          const n=current.current.sizes?.get(id)??1,anchor=center(hex,a),over=middle(hex,a,n),corner=mid(hex,a);
          const X=corner.x+(over.x-anchor.x)*TILE,Y=corner.y+(over.y-anchor.y)*TILE;
          let pos=this.positions.get(id);
          if(!pos){pos={x:X,y:Y};this.positions.set(id,pos);}
          const moving=Math.abs(pos.x-X)+Math.abs(pos.y-Y)>1;
          const f=Math.min(1,delta/75);
          pos.x+=(X-pos.x)*f;pos.y+=(Y-pos.y)*f;
          // Whoever stands where damage landed trembles for a moment.
          const since=this.shaking.map(i=>i.x===a.x&&i.y===a.y?now-i.at-impactDelay(i):-1).find(t=>t>=0&&t<SHAKE_MS);
          const shake=since===undefined||reducedMotion ? 0 : Math.sin(since/18)*5*(1-since/SHAKE_MS);
          let lungeX=0,lungeY=0;
          if(!reducedMotion){
            let attack:ActiveImpact|undefined;
            for(let i=impacts.length-1;i>=0;i--){
              const candidate=impacts[i]!;
              if(now-candidate.at>=500)break;
              if(candidate.strike?.from.x===a.x&&candidate.strike.from.y===a.y){
                attack=candidate;
                break;
              }
            }
            if(attack?.strike){
              const end=mid(hex,attack), angle=Math.atan2(end.y-Y,end.x-X);
              const amount=strikeLunge(now-attack.at,attack.strike.style);
              lungeX=Math.cos(angle)*amount;
              lungeY=Math.sin(angle)*amount;
            }
          }
          const x=Math.round(pos.x+shake+lungeX),y=Math.round(pos.y+lungeY);
          const bob=moving?Math.floor(time/90)%2:0;
          g.fillStyle(0x181a22,0.65).fillEllipse(x,y+10*n,22*n,9*n);
          if(id===ownId)g.lineStyle(2,0xf4d48a).strokeRect(x-14,y-14,28,28);
          // Held briefly so the walk cycle doesn't flicker between grid steps.
          if(moving)this.walkingUntil.set(id,time+200);
          const look=current.current.renderers?.avatar?null:appearanceOf(a.appearanceId);
          const custom=current.current.sprites?.get(a.appearanceId??"");
          const portrait=current.current.portraits?.get(id);
          // A picture chosen by hand wins over the bestiary's.
          const tile=portrait?undefined:this.monster(current.current.art?.get(id));
          if(portrait)this.drawPortrait(id,portrait,a,x,y,n);
          else if(tile)this.drawMonster(id,tile,a,x,y,n);
          else if(custom)this.drawSprite(id,custom,a,x,y,time<(this.walkingUntil.get(id)??0),time);
          else{this.images.get(id)?.destroy();this.images.delete(id);}
          if(portrait){g.lineStyle(2,Number.parseInt(a.color.slice(1),16),1).strokeCircle(x,y,15*n);}
          else if(custom||tile){/* drawn as an image */}
          else if(look)drawCharacter(g,look,a,x,y,time<(this.walkingUntil.get(id)??0),time);
          else (current.current.renderers?.avatar??drawDefaultAvatar)(g,a,x,y,bob);
          let label=this.labels.get(id);
          if(!label){label=this.add.text(x,y-19,a.name,{fontFamily:"monospace",fontSize:"9px",color:"#eee5cc",backgroundColor:"#21232c",padding:{x:2,y:1}}).setOrigin(.5,1).setDepth(2);this.labels.set(id,label);}
          label.setPosition(x,portrait||tile?y-2-16*n:custom?y-34:look?y-18:y-15);label.setAlpha(a.connected?1:.5);
        }
        this.spreadLabels();
        this.showImpacts();
        this.overlay.clear();
        current.current.renderers?.overlay?.(this.overlay,view,scene);
        this.magic.clear();
        // Aimed at a token, a spell goes to where it is drawn, which for a big one is its middle.
        const spot=(cell:Cell)=>{const found=Object.entries(view.players).find(([,a])=>a.x===cell.x&&a.y===cell.y);return (found&&this.positions.get(found[0]))||mid(hex,cell);};
        for(const e of current.current.effects){
          // Staggered multi-target rays and reduced motion keep the plain drawing.
          if(reducedMotion||e.sequence!==undefined&&(e.visual==="beam"||e.visual==="projectile"))drawEffect(this.overlay,e,now,hex,reducedMotion);
          else drawSpell(this.magic,e,spot(e.from),spot(e),(now-e.at)/SPELL_MS,e.key,e.cells?.length?{shape:e.shape??(e.directional?"cone":"sphere"),cells:e.cells.map(c=>mid(hex,c)),walled:true}:undefined);
        }
        for(const impact of impacts){
          const strike=impact.strike;
          if(strike)drawStrike(this.overlay,impact,strike.style,mid(hex,strike.from),mid(hex,impact),now-impact.at,reducedMotion);
        }
        this.showMarks(now);
        const picked=new Map<string,{cell:Cell;ordinals:number[]}>();
        for(const s of current.current.aimSelections){const key=s.cell.x+","+s.cell.y,entry=picked.get(key)??{cell:s.cell,ordinals:[]};entry.ordinals.push(s.ordinal);picked.set(key,entry);}
        for(const [key,entry] of picked){
          const at=mid(hex,entry.cell);
          this.overlay.lineStyle(2,0xffd18e,.95).strokePoints(shape(hex,entry.cell),true);
          let label=this.aimLabels.get(key);
          if(!label){label=this.add.text(0,0,"",{fontFamily:"monospace",fontSize:"11px",fontStyle:"bold",color:"#17181e",backgroundColor:"#f5bc72",padding:{x:3,y:2}}).setOrigin(.5,0).setDepth(5);this.aimLabels.set(key,label);}
          label.setText(entry.ordinals.join("·")).setPosition(at.x,at.y+12);
        }
        for(const [key,label] of this.aimLabels)if(!picked.has(key)){label.destroy();this.aimLabels.delete(key);}
        for(const [id,label] of this.labels)if(!view.players[id]){label.destroy();this.labels.delete(id);this.positions.delete(id);this.walkingUntil.delete(id);this.images.get(id)?.destroy();this.images.delete(id);}
      }
      drawSprite(id:string,{sprite,image}:LoadedSprite,a:Avatar,x:number,y:number,walking:boolean,time:number){
        const key=a.appearanceId!;
        if(!this.textures.exists(key))this.textures.addImage(key,image);
        const f=spriteFrame(sprite,FACING[a.direction],walking?"walk":"idle",time);
        const texture=this.textures.get(key),name=`${f.x},${f.y}`;
        if(!texture.has(name))texture.add(name,0,f.x,f.y,f.width,f.height);
        let node=this.images.get(id);
        if(!node){node=this.add.image(x,y,key,name).setOrigin(.5,1).setDepth(.5);this.images.set(id,node);}
        // LPC cells leave a wide margin around the figure, so they are drawn larger.
        const scale=(f.width===64&&f.height===64?60:48)/Math.max(f.width,f.height);
        node.setTexture(key,name).setScale(scale).setPosition(x,y+15).setAlpha(a.connected?1:.4);
      }
      /** The texture of a bestiary tile, once it has arrived; a monster without one has no file. */
      monster(id:string|undefined){
        if(!id)return;
        const key=`monster-${id}`;
        if(this.textures.exists(key))return key;
        if(!this.asked.has(key)){
          this.asked.add(key);
          const image=new Image();
          image.onload=()=>{if(this.sys.isActive()&&!this.textures.exists(key))this.textures.addImage(key,image);};
          image.src=`/monsters/${id}.png`;
        }
      }
      drawMonster(id:string,key:string,a:Avatar,x:number,y:number,n=1){
        let node=this.images.get(id);
        if(!node){node=this.add.image(x,y,key).setDepth(.5);this.images.set(id,node);}
        node.setTexture(key).setOrigin(.5,.5).setDisplaySize(32*n,32*n).setPosition(x,y-1).setAlpha(a.connected?1:.4);
      }
      // The chosen picture, cut to a circle.
      drawPortrait(id:string,{hash,image}:{hash:string;image:HTMLImageElement},a:Avatar,x:number,y:number,n=1){
        const key=`token-${hash}`;
        if(!this.textures.exists(key)){
          const canvas=document.createElement("canvas");canvas.width=canvas.height=96;
          const c=canvas.getContext("2d")!,side=Math.min(image.width,image.height);
          c.beginPath();c.arc(48,48,48,0,Math.PI*2);c.clip();
          c.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,96,96);
          this.textures.addCanvas(key,canvas);
        }
        let node=this.images.get(id);
        if(!node){node=this.add.image(x,y,key).setDepth(.5);this.images.set(id,node);}
        node.setTexture(key).setOrigin(.5,.5).setDisplaySize(30*n,30*n).setPosition(x,y).setAlpha(a.connected?1:.4);
      }
      showMarks(now:number){
        const live=current.current.marks.filter(m=>now-m.at<(m.kind==="ping"?PING_MS:MARK_MS));
        for(const m of live){
          drawMark(this.overlay,m,now,hex);
          let label=this.markLabels.get(m.by);
          if(!label){label=this.add.text(0,0,"",{fontFamily:"monospace",fontSize:"10px",color:"#fff3c8",backgroundColor:"#0f1014cc",padding:{x:3,y:2}}).setOrigin(.5,1).setDepth(4);this.markLabels.set(m.by,label);}
          const end=m.kind==="ping"?m.from:m.to;
          label.setText(m.kind==="ping"?m.name:`${m.name}: ${distanceText(squares(m.from,m.to,hex))}`).setPosition(mid(hex,end).x,mid(hex,end).y-16);
        }
        for(const [by,label] of this.markLabels)if(!live.some(m=>m.by===by)){label.destroy();this.markLabels.delete(by);}
      }
      // Numbers rise over the target, after a spell has had time to arrive.
      showImpacts(){
        const now=performance.now();
        this.shaking=current.current.impacts.filter(i=>i.kind==="damage"&&i.amount>0&&now-i.at<impactDelay(i)+SHAKE_MS);
        for(const i of current.current.impacts){
          const delay=impactDelay(i);
          if(this.shown.has(i.key)||now-i.at>delay+1000)continue;
          this.shown.add(i.key);
          const text=i.kind==="miss"?"errou":(i.kind==="heal"?"+":"−")+i.amount+(i.critical?"!":"");
          const color={damage:"#ff6b5e",heal:"#8ee6a0",miss:"#d9d5c5"}[i.kind];
          const struck=Object.entries(current.current.view.players).find(([,a])=>a.x===i.x&&a.y===i.y);
          const at=(struck&&this.positions.get(struck[0]))||mid(hex,i);
          const node=this.add.text(at.x,at.y-8,text,{fontFamily:"monospace",fontSize:i.critical?"22px":"16px",fontStyle:"bold",color,stroke:"#0f1014",strokeThickness:4})
            .setOrigin(.5,1).setDepth(3).setVisible(false);
          this.tweens.add({targets:node,y:node.y-30,alpha:0,delay:Math.max(0,delay-(now-i.at)),duration:1100,ease:"Quad.easeIn",
            onStart:()=>node.setVisible(true),onComplete:()=>node.destroy()});
        }
      }
      // Neighbouring names would cover each other: lift the later ones until they are free.
      spreadLabels(){
        const placed:Phaser.Geom.Rectangle[]=[];
        for(const label of [...this.labels.values()].sort((a,b)=>b.y-a.y||a.x-b.x)){
          let box=label.getBounds();
          for(let i=0;i<8;i++){
            const hit=placed.find(o=>box.x<o.right&&box.right>o.x&&box.y<o.bottom&&box.bottom>o.y);
            if(!hit)break;
            label.y=hit.y-1;box=label.getBounds();
          }
          placed.push(box);
        }
      }
    }
    const game = new Phaser.Game({type:Phaser.AUTO,parent:host,backgroundColor:"#17181e",pixelArt:true,antialias:false,scale:{mode:Phaser.Scale.RESIZE,width:host.clientWidth,height:host.clientHeight},scene:Dungeon,audio:{noAudio:true}});
    return ()=>{disposed=true;/* Phaser removes it only on its next frame; a new board must not sit beside the old one. */game.canvas?.remove();game.destroy(true);};
  },[scene,raster,renderers?.terrain,W,H,left,top,scale]);
  return <div className="board" ref={node} data-testid="board" aria-label={aimPreview?"Mapa da masmorra, toque para selecionar alvos":"Mapa da masmorra, clique numa célula para andar"}/>;
}
