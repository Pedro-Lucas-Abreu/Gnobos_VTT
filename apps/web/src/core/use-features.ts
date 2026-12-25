import {useEffect,useRef,useState} from "react";
import type {Room} from "@colyseus/sdk";
import {
  NOTICE,POI_GET,POI_GM,POI_VIEW,SPELL_EFFECT,SPRITE_DATA,SPRITE_GET,SPRITE_ID,
  type Notice,type SpellEffect,type TableView,
} from "@gnobos/protocol";
import {validateAppearance,type SpriteAppearance} from "@gnobos/world/characters/appearance";
import type {PoiScene,PoiState,PublicView} from "@gnobos/world/interactions/model";

export type ActiveEffect=SpellEffect&{key:number;at:number};
export type LoadedSprite={sprite:SpriteAppearance;image:HTMLImageElement};
const NO_POI:PublicView={revision:0,points:[],items:[]};

export function useTableFeatures(room:Room|null,online:boolean,view:TableView){
  const [pois,setPois]=useState<PublicView>(NO_POI);
  const [gmPoi,setGmPoi]=useState<{scene:PoiScene;state:PoiState}|null>(null);
  const [notice,setNotice]=useState<Notice|null>(null);
  const [effects,setEffects]=useState<ActiveEffect[]>([]);
  const sprites=useRef(new Map<string,LoadedSprite>());
  const counter=useRef(0);
  useEffect(()=>{
    setPois(NO_POI);setGmPoi(null);setNotice(null);setEffects([]);sprites.current.clear();
    if(!room)return;
    const off=[
      room.onMessage(POI_VIEW,(next:PublicView)=>setPois(next)),
      room.onMessage(POI_GM,(next:{scene:PoiScene;state:PoiState})=>setGmPoi(next)),
      room.onMessage(NOTICE,(next:Notice)=>setNotice(next)),
      room.onMessage(SPELL_EFFECT,(next:SpellEffect)=>setEffects(list=>[...list.slice(-7),{...next,key:++counter.current,at:performance.now()}])),
      room.onMessage(SPRITE_DATA,(data:{id:string;sprite:unknown})=>{
        try{
          const sprite=validateAppearance(data.sprite);
          if(sprite.kind!=="sprite")return;
          const image=new Image();
          image.onload=()=>{sprites.current.set(data.id,{sprite,image});};
          image.src=sprite.image.dataUrl;
        }catch{/* an invalid sprite keeps the default token */}
      }),
    ];
    return ()=>off.forEach(stop=>stop());
  },[room]);
  useEffect(()=>{if(room&&online)room.send(POI_GET,null);},[room,online]);
  const wanted=Object.values(view.players).map(p=>p.appearanceId??"").filter(id=>SPRITE_ID.test(id)).join(" ");
  useEffect(()=>{
    if(!room||!online||!wanted)return;
    const request=()=>{for(const id of new Set(wanted.split(" ")))if(!sprites.current.has(id))room.send(SPRITE_GET,{id});};
    request();
    const timer=window.setInterval(request,2500);
    return ()=>clearInterval(timer);
  },[room,online,wanted]);
  const send=(type:string,payload:unknown)=>{if(room&&online){setNotice(null);room.send(type,payload);}};
  return {pois,gmPoi,notice,effects,sprites,send};
}
