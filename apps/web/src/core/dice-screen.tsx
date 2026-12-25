import {useState} from "react";
import type {DiceMode} from "../../../../packages/rules/src/dice/roller.ts";
import {DiceTray} from "../features/rules/dice/DiceTray.tsx";
import type {TableSession} from "./session.ts";

// The launch style is a personal preference of this browser, not a campaign rule.
const KEY="gnobos:dice-mode:v1";
function savedMode():DiceMode{
  try{return localStorage.getItem(KEY)==="instant"?"instant":"virtual";}catch{return "virtual";}
}
export function DiceScreen({session,onClose}:{session:TableSession;onClose:()=>void}){
  const [mode,setMode]=useState(savedMode);
  const {rolls,roll}=session.features;
  return <main className="customization">
    <div className="publication-bar"><button className="subtle" onClick={onClose}>Voltar à mesa</button>
      <span>O servidor sorteia o resultado e mostra a quem pode ver.</span></div>
    <div className="gd-shell"><div className="gd-main">
      <DiceTray actorId={session.ownId} actorName={session.me?.name??"Aventureiro"} mode={mode}
        onMode={next=>{setMode(next);try{localStorage.setItem(KEY,next);}catch{/* preference lasts for this visit */}}}
        onRoll={roll} history={rolls} actorNameFor={id=>rolls.find(r=>r.actorId===id)?.actorName??"Aventureiro"}/>
    </div></div>
  </main>;
}
