import {useState} from "react";
import {createRoot} from "react-dom/client";
import {ToolBar,SectionNav,Panel,ActionButton,Feedback,EmptyState,ConfirmDialog,type TableRole,type ToolOption,type SectionOption} from "./components.tsx";
import "./preview.css";

type Tool="move"|"inspect"|"wall"|"poi";
type Section="character"|"spells"|"prepare";
const tools:ToolOption<Tool>[]=[{id:"move",label:"Mover",icon:">",description:"Clique em uma célula livre"},{id:"inspect",label:"Investigar",icon:"◎",description:"Inspecione o cenário"},{id:"wall",label:"Colisões",icon:"▦",gmOnly:true},{id:"poi",label:"Ponto de interesse",icon:"◇",gmOnly:true}];
const sections:SectionOption<Section>[]=[{id:"character",label:"Personagem"},{id:"spells",label:"Grimório"},{id:"prepare",label:"Preparar",gmOnly:true}];
const WIDTH=10,HEIGHT=7;
const initialWalls=new Set([0,1,2,3,4,5,6,7,8,9,10,19,20,24,29,30,34,39,40,49,50,59,60,61,62,63,64,65,66,67,68,69]);
const coord=(i:number)=>`${i%WIDTH+1}, ${Math.floor(i/WIDTH)+1}`;
function Preview(){
  const [role,setRole]=useState<TableRole>("gm"),[tool,setTool]=useState<Tool>("move"),[section,setSection]=useState<Section>("character");
  const [walls,setWalls]=useState(new Set(initialWalls)),[poi,setPoi]=useState(new Set([28])),[position,setPosition]=useState(52);
  const [feedback,setFeedback]=useState<{kind:"info"|"success"|"error";message:string}>({kind:"info",message:"Escolha uma ferramenta e clique em uma célula."}),[confirm,setConfirm]=useState(false);
  function changeRole(next:TableRole){setRole(next);setTool("move");setSection("character");setFeedback({kind:"info",message:"Modo de demonstração atualizado."});}
  function clickCell(i:number){
    if(tool==="move"){
      if(walls.has(i)){setFeedback({kind:"error",message:"Esta célula está bloqueada."});return;}
      setPosition(i);setFeedback({kind:"success",message:"Posição: "+coord(i)+". (Simulação local)"});return;
    }
    if(tool==="inspect"){setFeedback({kind:"info",message:poi.has(i)?"Você encontrou um ponto de interesse.":"Nada em destaque nesta célula."});return;}
    if(role!=="gm")return;
    if(tool==="wall"){
      if(i===position||poi.has(i)){setFeedback({kind:"error",message:"Não bloqueie uma célula ocupada."});return;}
      setWalls(prev=>{const next=new Set(prev);if(next.has(i))next.delete(i);else next.add(i);return next;});
      setFeedback({kind:"success",message:"Colisão alternada em "+coord(i)+"."});return;
    }
    if(walls.has(i)){setFeedback({kind:"error",message:"Escolha uma célula livre."});return;}
    setPoi(prev=>{const next=new Set(prev);if(next.has(i))next.delete(i);else next.add(i);return next;});
    setFeedback({kind:"success",message:"Ponto de interesse alternado em "+coord(i)+"."});
  }
  return <main className="gv-ui ux-demo">
    <header className="ux-header"><div><div className="ux-brand">✦ GNOBOS <span>VTT</span></div><p className="gv-muted">Prévia de interface · dados simulados, sem conexão à mesa</p></div>
      <div className="ux-role" role="group" aria-label="Simular papel"><button aria-pressed={role==="gm"} onClick={()=>changeRole("gm")}>Mestre</button><button aria-pressed={role==="player"} onClick={()=>changeRole("player")}>Jogador</button></div>
    </header>
    <div className="ux-body">
      <section className="ux-stage" aria-label="Mapa de demonstração">
        <div className="ux-stage-header"><div><h1>Ruínas da vigília</h1><p className="gv-muted">{role==="gm"?"Preparação e exploração":"Exploração"} · {WIDTH} × {HEIGHT} células</p></div><span className="ux-position">Posição {coord(position)}</span></div>
        <ToolBar label="Ferramentas do mapa" role={role} tools={tools} selected={tool} onSelect={setTool}/>
        <div className="ux-board" aria-label="Células do mapa">{Array.from({length:WIDTH*HEIGHT},(_,i)=>{
          const wall=walls.has(i),hasPoi=poi.has(i),here=position===i;
          return <button key={i} type="button" className={`ux-cell ${wall?"ux-wall":"ux-floor"}${here?" ux-here":""}`} aria-label={`Célula ${coord(i)}${wall?", bloqueada":""}${here?", personagem":""}${hasPoi?", ponto de interesse":""}`} onClick={()=>clickCell(i)}>{here?<span className="ux-token" aria-hidden="true"/>:hasPoi?<span className="ux-poi" aria-hidden="true">◆</span>:null}</button>
        })}</div>
        <Feedback kind={feedback.kind}>{feedback.message}</Feedback>
      </section>
      <aside className="ux-sidebar">
        <Panel title={role==="gm"?"Controle da mesa":"Seu aventureiro"}>
          <SectionNav label="Ficha e preparação" role={role} sections={sections} selected={section} onSelect={setSection}/>
          {section==="character"&&<><div className="ux-character"><span className="ux-token" aria-hidden="true"/><div><strong>Arin</strong><p className="gv-muted">Aventureiro · exemplo</p></div></div><div className="ux-health" aria-label="Pontos de vida: 8 de 12"><div/><span>8 / 12 PV</span></div></>}
          {section==="spells"&&<EmptyState title="Nenhuma magia escolhida" description="O grimório real será conectado pelo CORE."/>}
          {section==="prepare"&&role==="gm"&&<><p className="gv-muted">Use Colisões e Ponto de interesse para experimentar os controles.</p><ActionButton variant="danger" onClick={()=>setConfirm(true)}>Restaurar mapa de exemplo</ActionButton></>}
        </Panel>
        <Panel title="Grupo"><div className="ux-party"><span className="ux-online"/> Arin <span className="gv-muted">Você</span></div><div className="ux-party"><span className="ux-online"/> Nara <span className="gv-muted">Exemplo</span></div></Panel>
      </aside>
    </div>
    <ConfirmDialog open={confirm&&role==="gm"} title="Restaurar o mapa?" description="As alterações nesta demonstração serão descartadas." confirmLabel="Restaurar" danger onCancel={()=>setConfirm(false)} onConfirm={()=>{setWalls(new Set(initialWalls));setPoi(new Set([28]));setPosition(52);setConfirm(false);setFeedback({kind:"success",message:"Mapa de exemplo restaurado."});}}/>
  </main>;
}
createRoot(document.getElementById("root")!).render(<Preview/>);
