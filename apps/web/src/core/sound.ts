import {useEffect,useRef,useState} from "react";
import type {TableSession} from "./session.ts";
import {spellSound} from "./spell-sound.ts";
import {renderSound,type SoundName} from "./sfx.ts";
export type {SoundName};

let audio:AudioContext|undefined;
const rendered=new Map<SoundName,Promise<AudioBuffer>>();
async function play(name:SoundName,volume=.45){
  try{
    audio??=new AudioContext();
    if(audio.state==="suspended")void audio.resume();
    let ready=rendered.get(name);
    if(!ready)rendered.set(name,ready=renderSound(name));
    const asked=performance.now(),buffer=await ready,source=audio.createBufferSource(),level=audio.createGain();
    source.buffer=buffer;level.gain.value=volume;source.connect(level);level.connect(audio.destination);
    // Time spent rendering the first one is skipped, so the hit still lands with its animation.
    source.start(0,Math.min(.25,(performance.now()-asked)/1000));
  }catch{/* Sound is optional; some browsers block or lack audio. */}
}

const TOLLS={save:"deathSave",fail:"deathFail","critical-fail":"deathCritFail",revive:"deathRevive",stable:"stable",dead:"dead"} as const;
const KEY="gnobos:sound";
const stored=()=>{try{return localStorage.getItem(KEY)!=="off";}catch{return true;}};

/** Plays what this session is shown happening: spells, attacks, doors and its own turn. */
export function useTableSounds(session:TableSession){
  const [on,setOn]=useState(stored);
  const effect=session.features.effects.at(-1);
  const doors=session.doors.map(d=>`${d.id}:${d.open}`).sort();
  const myTurn=!!session.combat?.active&&session.combat.turn===session.combat.you;
  const blow=session.features.impacts.filter(i=>i.strike).at(-1);
  // Where everyone this session can see is standing, heroes and foes.
  const places=[...Object.entries(session.view?.players??{}).map(([id,p])=>[id,`${p.x},${p.y}`] as const),
    ...(session.combat?.fighters??[]).filter(f=>f.kind==="npc").map(f=>[f.id,`${f.x},${f.y}`] as const)];
  const scene=session.view?.sceneRevision;
  const toll=session.combat?.toll,heard=session.combat?toll?.n??0:undefined;
  // What was already there when the table opened makes no noise.
  const last=useRef({effect:effect?.key,blow:blow?.key,places,scene,stepped:0,doors,myTurn,heard});
  useEffect(()=>{
    const before=last.current,was=new Map(before.places),now=performance.now();
    // Somebody known walked; a new map moves everyone at once and is not walking.
    const walked=scene===before.scene&&places.some(([id,at])=>was.has(id)&&was.get(id)!==at)&&now-before.stepped>180;
    last.current={effect:effect?.key,blow:blow?.key,places,scene,stepped:walked?now:before.stepped,doors,myTurn,heard:heard??before.heard};
    if(!on)return;
    if(effect&&effect.key!==before.effect)void play(spellSound(effect));
    if(blow?.strike&&blow.key!==before.blow){
      const missed=blow.kind==="miss";
      void play(blow.strike==="arrow"?missed?"arrowMiss":"arrow":missed?"miss":blow.strike);
    }
    if(walked)void play("step",.22);
    if(toll&&before.heard!==undefined&&toll.n!==before.heard)void play(TOLLS[toll.kind],.65);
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
