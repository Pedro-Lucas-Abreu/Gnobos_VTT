import {useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {RollLedger,type RollRequest} from '../../../../../../packages/rules/src/dice/roller.ts';
import {DiceTray} from './DiceTray.tsx';
import {ACTORS,defaults,getViewer,readPreferences,resolveDemo,savePreferences,type Actor} from './demo.ts';
function storage(){try{return window.localStorage;}catch{return undefined;}}
function DicePreview(){
 const ledger=useRef(new RollLedger()).current,[actor,setActor]=useState<Actor>(ACTORS[0]),[prefs,setPrefs]=useState(()=>readPreferences(storage())),[revision,setRevision]=useState(0),[saveError,setSaveError]=useState(false);
 const history=ledger.history(getViewer(actor));
 const onRoll=(req:RollRequest)=>{const r=resolveDemo(ledger,actor,req);setRevision(v=>v+1);return r;};
 return <div className="gd-shell"><header className="gd-top"><div className="gd-brand"><span>G</span><strong>GNOBOS</strong><small> / Dados</small></div><div className="gd-actors" aria-label="Perspectiva de teste">{ACTORS.map(a=><button key={a.id} aria-pressed={actor.id===a.id} onClick={()=>setActor(a)}>{a.name}</button>)}</div><span className="gd-local">Prévia local</span></header>
 <main className="gd-main"><div className="gd-title"><div><h1>Dados da mesa</h1><p>Role para qualquer situação, do ataque ao próximo teste de perícia.</p></div><div className="gd-profile"><small>PERFIL ATIVO</small><strong>{actor.label} · {actor.name}</strong></div></div>
 <DiceTray key={actor.id} actorId={actor.id} actorName={actor.name} mode={prefs[actor.id]??defaults[actor.id]} onMode={mode=>{const next={...prefs,[actor.id]:mode};setPrefs(next);setSaveError(!savePreferences(storage(),next));}} onRoll={onRoll} history={history} actorNameFor={id=>ACTORS.find(a=>a.id===id)?.name??id}/>
 {saveError&&<p className="gd-validation invalid">Não foi possível salvar a preferência neste navegador.</p>}
 <footer className="gd-footer" data-revision={revision}>Troque de perfil para testar as preferências e a visibilidade. Histórico local em memória; não é multiplayer.</footer></main></div>;
}
createRoot(document.getElementById('root')!).render(<DicePreview/>);
