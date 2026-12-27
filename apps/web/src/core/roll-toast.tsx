import {useEffect,useRef,useState} from "react";
import type {TableRoll} from "./use-features.ts";

/** Announces a new roll over the map. It only ever sees what the server sent to this session. */
export function RollToast({rolls}:{rolls:readonly TableRoll[]}){
  const newest=rolls[0];
  // History that arrives as the table opens is not news. Server and browser clocks may differ, so time the mount.
  const mounted=useRef(Date.now()),seen=useRef(newest?.id);
  const [shown,setShown]=useState<TableRoll|null>(null);
  useEffect(()=>{
    if(!newest||newest.id===seen.current)return;
    seen.current=newest.id;
    if(Date.now()-mounted.current<1500)return;
    setShown(newest);
    const timer=window.setTimeout(()=>setShown(null),6000);
    return()=>clearTimeout(timer);
  },[newest?.id]);
  return <div className="roll-toast" role="status" data-testid="roll-toast" hidden={!shown}>{shown&&<>
    <span>{shown.actorName} · {shown.label??shown.result.canonical}{shown.visibility==="public"?"":" (reservada)"}</span><b>{shown.result.total}</b></>}</div>;
}
