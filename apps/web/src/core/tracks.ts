// Music, ambience and effects are synthesised here: no audio files and no licences to track.
type Style={bpm:number;root:number;chords:number[][];wave:OscillatorType;scale:number[];lead:number;drums:number[];seed:number;pluck:number};
const major=[0,2,4,7,9],minor=[0,3,5,7,10],dim=[0,1,3,6,7];
const STYLES:Record<string,Style>={
  taverna:{bpm:112,root:57,chords:[[0,4,7],[5,9,12],[7,11,14],[0,4,7]],wave:"triangle",scale:major,lead:.8,drums:[1,0,2,0,1,0,2,2],seed:7,pluck:.3},
  estrada:{bpm:88,root:55,chords:[[0,4,7],[9,12,16],[5,9,12],[7,11,14]],wave:"triangle",scale:major,lead:.55,drums:[1,0,0,0,2,0,0,0],seed:21,pluck:.6},
  masmorra:{bpm:54,root:45,chords:[[0,3,7],[0,3,8],[0,3,7],[1,5,8]],wave:"sine",scale:minor,lead:.25,drums:[1,0,0,0,0,0,0,0],seed:3,pluck:2},
  combate:{bpm:142,root:45,chords:[[0,3,7],[8,12,15],[10,14,17],[7,11,14]],wave:"sawtooth",scale:minor,lead:.7,drums:[1,2,1,2,1,1,2,2],seed:11,pluck:.2},
  misterio:{bpm:66,root:52,chords:[[0,3,6],[1,4,7],[0,3,6],[6,9,12]],wave:"sine",scale:dim,lead:.4,drums:[0,0,0,0,0,0,0,0],seed:5,pluck:1.4},
};
const RATE=22050;
/** Same seed, same tune: every player hears the same notes. */
const random=(seed:number)=>()=>(seed=(seed*16807)%2147483647)/2147483647;
const hz=(midi:number)=>440*2**((midi-69)/12);

function tone(c:BaseAudioContext,out:AudioNode,wave:OscillatorType,from:number,to:number,at:number,seconds:number,level:number){
  const o=c.createOscillator(),g=c.createGain();o.type=wave;
  o.frequency.setValueAtTime(from,at);o.frequency.exponentialRampToValueAtTime(to,at+seconds);
  g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(level,at+Math.min(.03,seconds/4));g.gain.exponentialRampToValueAtTime(.0001,at+seconds);
  o.connect(g);g.connect(out);o.start(at);o.stop(at+seconds);
}
function noise(c:BaseAudioContext,out:AudioNode,type:BiquadFilterType,from:number,to:number,at:number,seconds:number,level:number,next=random(99),attack=.005){
  const buffer=c.createBuffer(1,Math.max(1,Math.ceil(c.sampleRate*seconds)),c.sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=next()*2-1;
  const source=c.createBufferSource(),filter=c.createBiquadFilter(),g=c.createGain();
  source.buffer=buffer;filter.type=type;filter.frequency.setValueAtTime(from,at);filter.frequency.exponentialRampToValueAtTime(to,at+seconds);
  g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(level,at+Math.min(attack,seconds/3));g.gain.exponentialRampToValueAtTime(.0001,at+seconds);
  source.connect(filter);filter.connect(g);g.connect(out);source.start(at);
}

function music(style:Style){
  const beat=60/style.bpm,bars=8,c=new OfflineAudioContext(1,Math.ceil(beat*4*bars*RATE),RATE),next=random(style.seed),out=c.destination;
  for(let bar=0;bar<bars;bar++){
    const chord=style.chords[bar%style.chords.length]!,start=bar*4*beat;
    for(const step of chord)tone(c,out,"sine",hz(style.root+step),hz(style.root+step),start,beat*4,.035);
    for(let i=0;i<8;i++){
      const at=start+i*beat/2,length=Math.min(beat*style.pluck*2,start+4*beat-at);
      tone(c,out,style.wave,hz(style.root+12+chord[i%chord.length]!),hz(style.root+12+chord[i%chord.length]!),at,length,style.wave==="sawtooth"?.035:.06);
      if(i%2===0)tone(c,out,"triangle",hz(style.root-12+chord[0]!),hz(style.root-12+chord[0]!),at,beat*.9,.12);
      if(next()<style.lead*.6){const note=hz(style.root+24+style.scale[Math.floor(next()*style.scale.length)]!);tone(c,out,"triangle",note,note,at,Math.min(beat*(next()<.3?1.5:.6),length+beat),.06);}
      if(style.drums[i]===1)tone(c,out,"sine",130,45,at,.18,.3);
      if(style.drums[i]===2)noise(c,out,"highpass",3000,5000,at,.09,.08,next);
    }
  }
  return c.startRendering();
}
function ambience(kind:string){
  const seconds=12,c=new OfflineAudioContext(1,seconds*RATE,RATE),next=random(41),out=c.destination;
  const bed=(type:BiquadFilterType,frequency:number,level:number)=>{
    const buffer=c.createBuffer(1,seconds*RATE,RATE),data=buffer.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=next()*2-1;
    const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=buffer;f.type=type;f.frequency.value=frequency;g.gain.value=level;s.connect(f);f.connect(g);g.connect(out);s.start();
  };
  if(kind==="chuva"){bed("lowpass",2600,.16);for(let i=0;i<260;i++)noise(c,out,"bandpass",2000+next()*4000,1500,next()*(seconds-.1),.03,.12,next);}
  else if(kind==="fogueira"){bed("lowpass",220,.25);for(let i=0;i<90;i++)noise(c,out,"bandpass",800+next()*2500,600,next()*(seconds-.1),.015+next()*.03,.3,next);}
  else{bed("lowpass",500,.07);for(let i=0;i<22;i++){const at=next()*(seconds-.6),f=2200+next()*1800;for(let j=0;j<3;j++)tone(c,out,"sine",f,f*(next()<.5?1.25:.8),at+j*.12,.09,.05);}}
  return c.startRendering();
}
function effect(kind:string){
  const c=new OfflineAudioContext(1,RATE*3,RATE),next=random(13),out=c.destination;
  const t=(wave:OscillatorType,from:number,to:number,at:number,d:number,level=.3)=>tone(c,out,wave,from,to,at,d,level);
  const n=(type:BiquadFilterType,from:number,to:number,at:number,d:number,level=.5,attack=.005)=>noise(c,out,type,from,to,at,d,level,next,attack);
  if(kind==="espada"){n("highpass",2000,6000,0,.15,.6);t("square",2600,1900,.05,.5,.08);t("sine",3900,3700,.05,.7,.12);}
  else if(kind==="flecha"){n("bandpass",800,3500,0,.25,.8,.1);t("sine",180,70,.27,.12,.6);}
  else if(kind==="explosao"){n("lowpass",4000,100,0,1.6,.55);t("sine",110,30,0,1.2,.4);}
  else if(kind==="trovao"){n("highpass",1500,3000,0,.2,.5);n("lowpass",900,60,.1,2.8,.9,.2);}
  else if(kind==="porta"){t("sawtooth",90,160,0,.8,.12);t("sawtooth",95,150,.3,.7,.1);t("sine",110,50,1.1,.25,.7);}
  else if(kind==="sino")for(const [f,level] of [[523,.3],[1318,.18],[1975,.1]] as const)t("sine",f,f*.998,0,2.8,level);
  else if(kind==="moedas")for(let i=0;i<9;i++){const f=3000+next()*2500;t("sine",f,f,i*.06+next()*.03,.18,.18);}
  else if(kind==="passos")for(let i=0;i<5;i++)n("lowpass",700,200,i*.42,.14,.8);
  else if(kind==="rugido"){t("sawtooth",130,55,0,1.6,.3);t("square",97,48,.05,1.5,.18);n("lowpass",900,250,0,1.6,.5,.25);}
  else for(let i=0;i<8;i++)t("sine",500*2**(i/6),520*2**(i/6),i*.08,.6,.15);
  return c.startRendering();
}
const cache=new Map<string,Promise<AudioBuffer>>();
export function render(channel:"music"|"ambience"|"effect",id:string){
  const key=`${channel}:${id}`;
  let found=cache.get(key);
  if(!found){found=channel==="music"?music(STYLES[id]!):channel==="ambience"?ambience(id):effect(id);cache.set(key,found);}
  return found;
}
