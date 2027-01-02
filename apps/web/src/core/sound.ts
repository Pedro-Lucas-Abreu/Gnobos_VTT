import {useEffect,useRef,useState} from "react";
import type {TableSession} from "./session.ts";
import {spellSound} from "./spell-sound.ts";
import {renderSound,type SoundName} from "./sfx.ts";
export type {SoundName};

let audio:AudioContext|undefined;
const rendered=new Map<SoundName,Promise<AudioBuffer>>();
async function play(name:SoundName){
  try{
    audio??=new AudioContext();
    if(audio.state==="suspended")void audio.resume();
    let ready=rendered.get(name);
    if(!ready)rendered.set(name,ready=renderSound(name));
    const asked=performance.now(),buffer=await ready,source=audio.createBufferSource(),level=audio.createGain();
    source.buffer=buffer;level.gain.value=.45;source.connect(level);level.connect(audio.destination);
    // Time spent rendering the first one is skipped, so the hit still lands with its animation.
    source.start(0,Math.min(.25,(performance.now()-asked)/1000));
  }catch{/* Sound is optional; some browsers block or lack audio. */}
}

const KEY="gnobos:sound";
const stored=()=>{try{return localStorage.getItem(KEY)!=="off";}catch{return true;}};

/** Plays what this session is shown happening: spells, attacks, doors and its own turn. */
export function useTableSounds(session:TableSession){
  const [on,setOn]=useState(stored);
  const effect=session.features.effects.at(-1),line=session.combat?.log[0],count=session.combat?.log.length??0;
  const doors=session.doors.map(d=>`${d.id}:${d.open}`).sort();
  const myTurn=!!session.combat?.active&&session.combat.turn===session.combat.you;
  // What was already there when the table opened makes no noise.
  const last=useRef({effect:effect?.key,log:`${count} ${line}`,doors,myTurn});
  useEffect(()=>{
    const before=last.current,log=`${count} ${line}`;
    last.current={effect:effect?.key,log,doors,myTurn};
    if(!on)return;
    if(effect&&effect.key!==before.effect)void play(spellSound(effect));
    if(line&&log!==before.log&&line.includes("atacou"))void play(line.includes("errou")?"miss":"hit");
    // Only a door already known that changed state, not one that just came into view.
    if(doors.some(d=>!before.doors.includes(d)&&before.doors.some(old=>old.split(":")[0]===d.split(":")[0])))void play("door");
    if(myTurn&&!before.myTurn)void play("turn");
  });
  function toggle(){
    const next=!on;setOn(next);
    try{localStorage.setItem(KEY,next?"on":"off");}catch{/* preference lasts for this visit */}
    if(next)void play("turn");
  }
  return {on,toggle};
}
