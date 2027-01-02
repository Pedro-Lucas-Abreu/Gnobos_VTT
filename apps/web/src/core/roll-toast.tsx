import {useEffect,useRef,useState} from "react";
import type {ChatMessage} from "@gnobos/protocol";
import type {TableRoll} from "./use-features.ts";

/** Announces a new roll or message over the map. It only ever sees what the server sent to this session. */
export function RollToast({rolls,chat}:{rolls:readonly TableRoll[];chat:readonly ChatMessage[]}){
  const roll=rolls[0],message=[...chat].reverse().find(m=>!m.mine);
  const newest=roll&&(!message||roll.createdAt>=message.at)
    ?{id:roll.id,text:`${roll.actorName} · ${roll.label??roll.result.canonical}${roll.visibility==="public"?"":" (reservada)"}`,total:roll.result.total}
    :message&&{id:message.id,text:`${message.fromName}${message.toName?" (em segredo)":""}: ${message.text}`,total:undefined};
  // History that arrives as the table opens is not news. Server and browser clocks may differ, so time the mount.
  const mounted=useRef(Date.now()),seen=useRef(newest?.id);
  const [shown,setShown]=useState<typeof newest>();
  useEffect(()=>{
    if(!newest||newest.id===seen.current)return;
    seen.current=newest.id;
    if(Date.now()-mounted.current<1500)return;
    setShown(newest);
    const timer=window.setTimeout(()=>setShown(undefined),6000);
    return()=>clearTimeout(timer);
  },[newest?.id]);
  return <div className="roll-toast" role="status" data-testid="roll-toast" hidden={!shown}>{shown&&<>
    <span>{shown.text}</span>{shown.total!==undefined&&<b>{shown.total}</b>}</>}</div>;
}
