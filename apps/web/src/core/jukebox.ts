import {useEffect,useRef,useState} from "react";
import {AMBIENCE,AUDIO_NEXT,EFFECTS,MUSIC} from "@gnobos/protocol";
import {render} from "./tracks.ts";
import type {TableSession} from "./session.ts";

/** A built-in loop plays this many times before the queue moves on. */
const LOOPS=4;
let context:AudioContext|undefined;
const ctx=()=>{context??=new AudioContext();if(context.state==="suspended")void context.resume();return context;};
type Voice={stop:()=>void;volume:(v:number)=>void};

/** Starts a built-in buffer or an uploaded file. `ended` is called only if it finishes by itself. */
function start(source:Promise<AudioBuffer>|string,volume:number,loops:number,ended?:()=>void):Voice{
  if(typeof source==="string"){
    const audio=new Audio(source);audio.volume=volume;audio.loop=loops===0;audio.onended=()=>ended?.();
    void audio.play().catch(()=>{/* the browser waits for a first tap; "Tocar aqui" retries */});
    return {stop:()=>{audio.onended=null;audio.pause();},volume:v=>{audio.volume=v;}};
  }
  const c=ctx(),gain=c.createGain();gain.gain.value=volume;gain.connect(c.destination);
  let node:AudioBufferSourceNode|undefined,stopped=false;
  void source.then(buffer=>{
    if(stopped)return;
    node=c.createBufferSource();node.buffer=buffer;node.connect(gain);
    node.loop=loops!==1;node.onended=()=>{if(!stopped)ended?.();};
    node.start();
    if(loops>1)node.stop(c.currentTime+buffer.duration*loops);
  });
  return {stop:()=>{stopped=true;node?.stop();gain.disconnect();},volume:v=>{gain.gain.value=v;}};
}

const KEY="gnobos:music-volume";
const stored=()=>{try{const v=Number(localStorage.getItem(KEY)??.5);return v>=0&&v<=1?v:.5;}catch{return .5;}};

/** Lives with the table, so changing screens does not cut the music. */
export function useJukebox(session:TableSession){
  const {features,gm}=session,{audio,audioData,sfx}=features;
  const [volume,setVolume]=useState(stored),[retry,setRetry]=useState(0);
  const playing=useRef<{music?:Voice;ambience?:Voice}>({});
  const musicData=audio.music?audioData[audio.music]:undefined;
  const builtin=!!audio.music&&Object.hasOwn(MUSIC,audio.music);
  useEffect(()=>{if(audio.music&&!builtin&&!musicData)features.fetchAudio(audio.music);},[audio.music,musicData]);
  const queued=audio.queue.length>1;
  useEffect(()=>{
    const id=audio.music;
    if(!id||(!builtin&&!musicData))return;
    // Only the master's browser moves the queue along, so it advances once.
    const next=gm&&queued?()=>features.send(AUDIO_NEXT,{turn:audio.turn}):undefined;
    const voice=start(builtin?render("music",id):musicData!,volume,next?(builtin?LOOPS:1):0,next);
    playing.current.music=voice;
    return ()=>voice.stop();
  },[audio.music,audio.turn,musicData,queued,gm,retry]);
  useEffect(()=>{
    if(!audio.ambience||!Object.hasOwn(AMBIENCE,audio.ambience))return;
    const voice=start(render("ambience",audio.ambience),volume*.8,0);
    playing.current.ambience=voice;
    return ()=>voice.stop();
  },[audio.ambience,retry]);
  useEffect(()=>{playing.current.music?.volume(volume);playing.current.ambience?.volume(volume*.8);try{localStorage.setItem(KEY,String(volume));}catch{/* lasts for this visit */}},[volume]);
  // Uploaded effects are fetched ahead, so the first press is heard on time.
  useEffect(()=>{for(const f of audio.files)if(f.kind==="effect"&&!audioData[f.id])features.fetchAudio(f.id);},[audio.files]);
  useEffect(()=>{
    if(!sfx||volume===0)return;
    if(Object.hasOwn(EFFECTS,sfx.id))start(render("effect",sfx.id),volume,1);
    else if(audioData[sfx.id])start(audioData[sfx.id]!,volume,1);
  },[sfx]);
  return {volume,setVolume,resume:()=>{ctx();setRetry(n=>n+1);}};
}
export type Jukebox=ReturnType<typeof useJukebox>;
