import {useEffect,useState} from "react";
import {MAX_ITEM_PHOTO_CHARS} from "@gnobos/protocol";
import type {TableSession} from "./session.ts";
import {shrink} from "./shrink.ts";

/** A thing's picture, asked for when first shown. Tap to enlarge. */
export function ItemPhoto({session,id,name}:{session:TableSession;id?:string;name:string}){
  const [large,setLarge]=useState(false);
  const stored=id?.startsWith("foto:")?id:undefined,image=stored?session.features.photos[stored]:id;
  useEffect(()=>{if(stored&&!image)session.features.fetchPhoto(stored);},[stored,session.online]);
  if(!image)return null;
  return <button type="button" className={large?"thumb large":"thumb"} aria-label={`Ampliar foto de ${name}`} onClick={e=>{e.preventDefault();e.stopPropagation();setLarge(!large);}}><img src={image} alt={`Foto de ${name}`}/></button>;
}

/** Chooses, previews and removes the picture of one thing. */
export function PhotoPicker({session,value,name,onChange,onError}:{session:TableSession;value?:string;name:string;onChange:(photo:string|undefined)=>void;onError:(text:string)=>void}){
  return <div className="photo-pick"><ItemPhoto session={session} id={value} name={name}/>
    <label>{value?"Trocar foto":"Foto do item"}<input type="file" accept="image/*" aria-label={`Foto de ${name}`} onChange={e=>{const file=e.target.files?.[0];e.target.value="";
      if(file)shrink(file,[[400,.75],[320,.65],[240,.55]],MAX_ITEM_PHOTO_CHARS).then(url=>{onChange(url);onError("");},()=>onError("Não consegui usar essa foto."));}}/></label>
    {value&&<button type="button" onClick={()=>onChange(undefined)}>Tirar</button>}
  </div>;
}
