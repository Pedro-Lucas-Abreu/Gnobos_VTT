import {useEffect,useRef,useState} from "react";
import type {Room} from "@colyseus/sdk";
import {
  DICE_GET,DICE_HISTORY,DICE_RESULT,DICE_ROLL,INV_GET,INV_PARTY,INV_SAVE,INV_VIEW,type Inventory,type PartyInventory,NOTE_GET,NOTE_VIEW,type Note,CHAT_GET,CHAT_HISTORY,type ChatMessage,MARK_SHOWN,type ShownMark,COMBAT_IMPACT,type CombatImpact,SHEET_GET,SHEET_PARTY,SHEET_ROLL,type PartySheet,SHEET_VIEW,PREPARATION_VIEW,type PreparationView,type Check,type Sheet,NOTICE,SELL_OFFERS,type Offer,AUDIO_GET,AUDIO_STATE,AUDIO_SFX,AUDIO_FILE,AUDIO_DATA,SILENCE,type AudioState,TOKEN_LIST,TOKEN_IMAGE,TOKEN_ENTRIES,TOKEN_DATA,type TokenEntry,ART_LIST,ART_IMAGE,ART_ENTRIES,ART_DATA,ART_SHOWN,type ArtEntry,ITEM_PHOTO_GET,ITEM_PHOTO_DATA,LIGHT_SET,LIGHT_VIEW,type LightKind,POI_IMAGE,POI_IMAGE_DATA,POI_FOUND,type Found,type Discovery,type ExtraInfo,POI_GET,POI_GM,POI_VIEW,SPELL_EFFECT,SPRITE_DATA,SPRITE_GET,SPRITE_ID,
  type Notice,type SpellEffect,type TableView,
  PLACES_VIEW,type PlacesView,
  CUSTOM_GET,CUSTOM_VIEW,CUSTOM_RESULT,type CustomView} from "@gnobos/protocol";
import type {RollRecord,RollRequest,Advantage,Visibility} from "../../../../packages/rules/src/dice/roller.ts";
import {validateAppearance,type SpriteAppearance} from "@gnobos/world/characters/appearance";
import type {PoiScene,PoiState,PublicView} from "@gnobos/world/interactions/model";

export type ActiveEffect=SpellEffect&{key:number;at:number};
export type LoadedSprite={sprite:SpriteAppearance;image:HTMLImageElement};
export type ActiveImpact=CombatImpact&{key:number;at:number};
export type ActiveMark=ShownMark&{at:number};
export type TableRoll=RollRecord&{actorName:string;label?:string};
type Pois=PublicView&{cards:Readonly<Record<string,Discovery>>};
const NO_POI:Pois={revision:0,points:[],items:[],cards:{}};

export function useTableFeatures(room:Room|null,online:boolean,view:TableView){
  const [pois,setPois]=useState<Pois>(NO_POI);
  const [gmPoi,setGmPoi]=useState<{scene:PoiScene;state:PoiState;extras:Readonly<Record<string,ExtraInfo>>}|null>(null);
  // The point card on screen: opened by a tap, or pushed by the server when something is found.
  const [card,setCard]=useState<{id:string;found?:Found}>();
  const [light,setLightState]=useState<LightKind>("torch");
  const [photos,setPhotos]=useState<Readonly<Record<string,string>>>({});
  const [art,setArt]=useState<ArtEntry[]>([]),[artImages,setArtImages]=useState<Readonly<Record<string,string>>>({});
  // The picture the master has just put in front of everyone.
  const [shown,setShown]=useState<{id:string;name:string;image:string}>();
  const [tokens,setTokens]=useState<TokenEntry[]>([]),[tokenImages,setTokenImages]=useState<ReadonlyMap<string,HTMLImageElement>>(new Map());
  const [offers,setOffers]=useState<Offer[]>([]);
  const [audio,setAudio]=useState<AudioState>(SILENCE),[audioData,setAudioData]=useState<Readonly<Record<string,string>>>({});
  const [sfx,setSfx]=useState<{id:string;key:number}>();
  const [images,setImages]=useState<Readonly<Record<string,string>>>({});
  const [notice,setNotice]=useState<Notice|null>(null);
  const [effects,setEffects]=useState<ActiveEffect[]>([]);
  const sprites=useRef(new Map<string,LoadedSprite>());
  const counter=useRef(0);
  const [rolls,setRolls]=useState<TableRoll[]>([]);
  // undefined until the server answers; null when there is no sheet yet.
  const [sheet,setSheet]=useState<Sheet|null>();
  const [preparation,setPreparation]=useState<PreparationView>(null);
  const [impacts,setImpacts]=useState<ActiveImpact[]>([]);
  const [marks,setMarks]=useState<ActiveMark[]>([]);
  const [chat,setChat]=useState<ChatMessage[]>([]);
  const [bag,setBag]=useState<Inventory>(),[bags,setBags]=useState<PartyInventory[]>([]);
  const [notes,setNotes]=useState<Note[]>([]);
  const [party,setParty]=useState<PartySheet[]>([]);
  const [places,setPlaces]=useState<PlacesView>();
  const [custom,setCustom]=useState<CustomView>({spells:[],feats:[]}),[customError,setCustomError]=useState("");
  useEffect(()=>{
    setPois(NO_POI);setGmPoi(null);setNotice(null);setEffects([]);setRolls([]);setSheet(undefined);setPreparation(null);setParty([]);setImpacts([]);setMarks([]);setChat([]);setNotes([]);setBag(undefined);setBags([]);setCard(undefined);setImages({});setPhotos({});setArt([]);setArtImages({});setShown(undefined);setTokens([]);setAudio(SILENCE);setAudioData({});setSfx(undefined);setOffers([]);setTokenImages(new Map());setPlaces(undefined);setCustom({spells:[],feats:[]});setCustomError("");sprites.current.clear();
    if(!room)return;
    const off=[
      room.onMessage(DICE_HISTORY,(next:TableRoll[])=>setRolls(next)),
      room.onMessage(CUSTOM_VIEW,(next:CustomView)=>setCustom(next)),
      room.onMessage(CUSTOM_RESULT,(next:{ok:boolean;error?:string})=>setCustomError(next.ok?"":next.error??"")),
      room.onMessage(PLACES_VIEW,(next:PlacesView)=>setPlaces(next)),
      room.onMessage(COMBAT_IMPACT,(next:CombatImpact)=>setImpacts(list=>[...list.slice(-15),{...next,key:++counter.current,at:performance.now()+(window.matchMedia("(prefers-reduced-motion: reduce)").matches?0:(next.sequence??0)*100)}])),
      room.onMessage(MARK_SHOWN,(next:ShownMark)=>setMarks(list=>[...list.filter(m=>m.by!==next.by),{...next,at:performance.now()}])),
      room.onMessage(CHAT_HISTORY,(next:ChatMessage[])=>setChat(next)),
      room.onMessage(INV_VIEW,(next:Inventory)=>setBag(next)),
      room.onMessage(INV_PARTY,(next:PartyInventory[])=>setBags(next)),
      room.onMessage(NOTE_VIEW,(next:Note[])=>setNotes(next)),
      room.onMessage(SHEET_PARTY,(next:PartySheet[])=>setParty(next)),
      room.onMessage(SHEET_VIEW,(next:Sheet|null)=>setSheet(next)),
      room.onMessage(PREPARATION_VIEW,(next:PreparationView)=>setPreparation(next)),
      room.onMessage(POI_VIEW,(next:Pois)=>setPois(next)),
      room.onMessage(LIGHT_VIEW,(next:LightKind)=>setLightState(next)),
      room.onMessage(ITEM_PHOTO_DATA,(data:{id:string;image:string})=>setPhotos(all=>({...all,[data.id]:data.image}))),
      room.onMessage(ART_ENTRIES,(next:ArtEntry[])=>setArt(next)),
      room.onMessage(ART_DATA,(data:{id:string;image:string})=>setArtImages(all=>({...all,[data.id]:data.image}))),
      room.onMessage(ART_SHOWN,(next:{id:string;name:string;image:string})=>{setShown(next);setArtImages(all=>({...all,[next.id]:next.image}));}),
      room.onMessage(SELL_OFFERS,(next:Offer[])=>setOffers(next)),
      room.onMessage(AUDIO_STATE,(next:AudioState)=>setAudio(next)),
      room.onMessage(AUDIO_DATA,(data:{id:string;data:string})=>setAudioData(all=>({...all,[data.id]:data.data}))),
      room.onMessage(AUDIO_SFX,(next:{id:string})=>setSfx({id:next.id,key:++counter.current})),
      room.onMessage(TOKEN_ENTRIES,(next:TokenEntry[])=>setTokens(next)),
      room.onMessage(TOKEN_DATA,(data:{hash:string;image:string})=>{
        const image=new Image();
        image.onload=()=>setTokenImages(all=>new Map(all).set(data.hash,image));
        image.src=data.image;
      }),
      room.onMessage(POI_FOUND,(found:Found)=>setCard({id:found.poiId,found})),
      room.onMessage(POI_IMAGE_DATA,(data:{poiId:string;image:string})=>setImages(all=>({...all,[data.poiId]:data.image}))),
      room.onMessage(POI_GM,(next:NonNullable<typeof gmPoi>)=>setGmPoi(next)),
      room.onMessage(NOTICE,(next:Notice)=>setNotice(next)),
      room.onMessage(SPELL_EFFECT,(next:SpellEffect)=>setEffects(list=>[...list.slice(-15),{...next,key:++counter.current,at:performance.now()+(window.matchMedia("(prefers-reduced-motion: reduce)").matches?0:(next.sequence??0)*100)}])),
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
  useEffect(()=>{if(room&&online){room.send(CUSTOM_GET,null);room.send(POI_GET,null);room.send(DICE_GET,null);room.send(SHEET_GET,null);room.send(CHAT_GET,null);room.send(NOTE_GET,null);room.send(INV_GET,null);room.send(ART_LIST,null);room.send(AUDIO_GET,null);room.send(LIGHT_SET,{light:""});}},[room,online]);
  // Someone arriving or leaving changes which tokens there are to ask about.
  const present=Object.keys(view.players).join(" ");
  useEffect(()=>{if(room&&online)room.send(TOKEN_LIST,null);},[room,online,present]);
  const missing=tokens.map(t=>t.hash).filter(h=>!tokenImages.has(h)).join(" ");
  useEffect(()=>{if(room&&online&&missing)for(const hash of new Set(missing.split(" ")))room.send(TOKEN_IMAGE,{hash});},[room,online,missing]);
  const wanted=Object.values(view.players).map(p=>p.appearanceId??"").filter(id=>SPRITE_ID.test(id)).join(" ");
  useEffect(()=>{
    if(!room||!online||!wanted)return;
    const request=()=>{for(const id of new Set(wanted.split(" ")))if(!sprites.current.has(id))room.send(SPRITE_GET,{id});};
    request();
    const timer=window.setInterval(request,2500);
    return ()=>clearInterval(timer);
  },[room,online,wanted]);
  const send=(type:string,payload:unknown)=>{if(room&&online){setNotice(null);room.send(type,payload);}};
  // Asked again each time a card opens, so a replaced photo is not shown stale.
  const fetchImage=(id:string)=>{if(room&&online)room.send(POI_IMAGE,{poiId:id});};
  function openCard(id:string){setCard({id});fetchImage(id);}
  const closeCard=()=>setCard(undefined);
  const setLight=(next:LightKind)=>{if(room&&online){setLightState(next);room.send(LIGHT_SET,{light:next});}};
  const fetchPhoto=(id:string)=>{if(room&&online)room.send(ITEM_PHOTO_GET,{id});};
  const fetchArt=(id:string)=>{if(room&&online)room.send(ART_IMAGE,{id});};
  const showArt=(entry:{id:string;name:string;image:string}|undefined)=>setShown(entry);
  const fetchAudio=(id:string)=>{if(room&&online)room.send(AUDIO_FILE,{id});};
  /** The server rolls; this only waits for its answer. A hidden result comes back without a record. */
  function roll(request:RollRequest):Promise<{id:string;record?:TableRoll}>{
    const {id,expression,advantage,purpose,visibility}=request;
    return ask(DICE_ROLL,{id,expression,advantage,purpose,visibility});
  }
  /** Shown at once; the server answers with what it kept. */
  function saveBag(next:Inventory){
    if(!room||!online)return;
    setBag({...next,revision:next.revision+1});room.send(INV_SAVE,next);
  }
  /** Only names the check: modifiers come from the sheet the server holds. */
  function rollCheck(check:Check,advantage:Advantage,visibility:Visibility){
    return ask(SHEET_ROLL,{id:crypto.randomUUID(),...check,advantage,visibility});
  }
  function ask(type:string,request:{id:string}&Record<string,unknown>):Promise<{id:string;record?:TableRoll}>{
    if(!room||!online)return Promise.reject(new Error("Sem conexão com a mesa."));
    return new Promise((resolve,reject)=>{
      const timer=window.setTimeout(()=>{off();reject(new Error("Sem resposta. Confira o histórico antes de rolar de novo."));},8000);
      const off=room.onMessage(DICE_RESULT,(result:{id:string;record?:TableRoll;error?:string})=>{
        if(result.id!==request.id)return;
        clearTimeout(timer);off();
        if(result.error)reject(new Error(result.error));else resolve({id:result.id,record:result.record});
      });
      room.send(type,request);
    });
  }
  return {custom,customError,places,audio,audioData,sfx,fetchAudio,offers,tokens,tokenImages,art,artImages,fetchArt,shown,showArt,photos,fetchPhoto,light,setLight,fetchImage,card,openCard,closeCard,images,pois,gmPoi,notice,effects,sprites,send,rolls,roll,sheet,preparation,party,impacts,marks,chat,notes,bag,bags,saveBag,rollCheck};
}
