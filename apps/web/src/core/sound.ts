import {useEffect,useRef,useState} from "react";
import type {TableSession} from "./session.ts";
import {spellSound} from "./spell-sound.ts";

// Short sounds synthesised in the browser: no audio files and no licences to track.
type Note=[from:number,to:number,seconds:number,wave:OscillatorType|"noise",delay?:number];
const SOUNDS={
  projectile:[[700,200,.25,"sawtooth"]],
  beam:[[300,900,.4,"square"]],
  circle:[[440,440,.25,"sine"],[660,660,.35,"sine",.12]],
  burst:[[900,80,.5,"noise"],[120,40,.45,"sine"]],
  none:[[520,780,.2,"sine"]],
  // By element: crackle, glassy chime, zap, bright chord, low drone, fizz, pulse and rising notes.
  fire:[[500,120,.7,"noise"],[110,55,.6,"sawtooth"],[900,300,.15,"noise",.18]],
  cold:[[2400,1800,.18,"sine"],[3100,2600,.22,"sine",.08],[1900,900,.4,"triangle",.14]],
  lightning:[[4000,300,.09,"noise"],[1500,90,.12,"sawtooth",.05],[3000,200,.25,"noise",.14]],
  radiant:[[523,523,.6,"triangle"],[659,659,.55,"triangle",.07],[784,784,.6,"triangle",.14]],
  necrotic:[[160,60,.8,"sawtooth"],[170,66,.8,"sine",.05]],
  acid:[[800,2200,.12,"noise"],[1100,2600,.14,"noise",.13],[700,1900,.2,"noise",.27]],
  force:[[220,880,.14,"square"],[880,220,.2,"sine",.1]],
  heal:[[440,440,.3,"sine"],[554,554,.3,"sine",.13],[880,880,.5,"sine",.26]],
  hit:[[1200,200,.12,"noise"],[160,60,.18,"square"]],
  miss:[[500,1400,.18,"noise"]],
  door:[[140,90,.3,"sawtooth"],[90,60,.15,"square",.3]],
  turn:[[660,880,.18,"triangle"]],
} satisfies Record<string,Note[]>;
export type SoundName=keyof typeof SOUNDS;

let audio:AudioContext|undefined;
function play(name:SoundName){
  try{
    audio??=new AudioContext();
    if(audio.state==="suspended")void audio.resume();
    for(const [from,to,seconds,wave,delay=0] of SOUNDS[name] as Note[]){
      const start=audio.currentTime+delay,gain=audio.createGain();
      gain.gain.setValueAtTime(.08,start);gain.gain.exponentialRampToValueAtTime(.001,start+seconds);
      gain.connect(audio.destination);
      let source:AudioScheduledSourceNode;
      if(wave==="noise"){
        const buffer=audio.createBuffer(1,Math.ceil(audio.sampleRate*seconds),audio.sampleRate),data=buffer.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
        const noise=audio.createBufferSource(),filter=audio.createBiquadFilter();
        noise.buffer=buffer;filter.type="bandpass";filter.frequency.setValueAtTime(from,start);filter.frequency.exponentialRampToValueAtTime(to,start+seconds);
        noise.connect(filter);filter.connect(gain);source=noise;
      }else{
        const tone=audio.createOscillator();tone.type=wave;
        tone.frequency.setValueAtTime(from,start);tone.frequency.exponentialRampToValueAtTime(to,start+seconds);
        tone.connect(gain);source=tone;
      }
      source.start(start);source.stop(start+seconds);
    }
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
    if(effect&&effect.key!==before.effect)play(spellSound(effect));
    if(line&&log!==before.log&&line.includes("atacou"))play(line.includes("errou")?"miss":"hit");
    // Only a door already known that changed state, not one that just came into view.
    if(doors.some(d=>!before.doors.includes(d)&&before.doors.some(old=>old.split(":")[0]===d.split(":")[0])))play("door");
    if(myTurn&&!before.myTurn)play("turn");
  });
  function toggle(){
    const next=!on;setOn(next);
    try{localStorage.setItem(KEY,next?"on":"off");}catch{/* preference lasts for this visit */}
    if(next)play("turn");
  }
  return {on,toggle};
}
