import {useState} from "react";
import {MAX_TOKEN_CHARS,TOKEN_SET} from "@gnobos/protocol";
import {shrink} from "./shrink.ts";
import type {TableSession} from "./session.ts";

/** Shows a token's picture large and, for those allowed, changes it. */
export function TokenPicker({session,fighter,name,editable}:{session:TableSession;fighter:string;name:string;editable:boolean}){
  const {features,online}=session,[error,setError]=useState("");
  const entry=features.tokens.find(t=>t.fighter===fighter),image=entry&&features.tokenImages.get(entry.hash);
  return <div className="token-pick">
    {image&&<img src={image.src} alt={`Token de ${name}`}/>}
    {editable&&<><label>{image?"Trocar imagem do token":"Imagem do token"}<input type="file" accept="image/*" disabled={!online} onChange={e=>{const file=e.target.files?.[0];e.target.value="";
      if(file)shrink(file,[[384,.8],[320,.7],[240,.6]],MAX_TOKEN_CHARS).then(url=>{features.send(TOKEN_SET,{id:fighter,image:url});setError("");},()=>setError("Não consegui usar essa foto."));}}/></label>
    {image&&<button className="subtle" disabled={!online} onClick={()=>features.send(TOKEN_SET,{id:fighter,image:null})}>Tirar imagem</button>}</>}
    {error&&<p role="alert">{error}</p>}
  </div>;
}
