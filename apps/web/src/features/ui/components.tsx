import {useEffect,useRef,useId,type ReactNode} from "react";
import "./ui.css";

export type TableRole="gm"|"player";
export type ToolOption<T extends string>={id:T;label:string;icon?:ReactNode;description?:string;gmOnly?:boolean;disabled?:boolean};
export function ToolBar<T extends string>({label,role,tools,selected,onSelect}:{label:string;role:TableRole;tools:readonly ToolOption<T>[];selected:T;onSelect:(tool:T)=>void}){
  return <div className="gv-tools" role="group" aria-label={label}>
    {tools.filter(tool=>!tool.gmOnly||role==="gm").map(tool=><button key={tool.id} type="button" className="gv-tool" aria-pressed={selected===tool.id} disabled={tool.disabled} onClick={()=>onSelect(tool.id)} title={tool.description}>
      {tool.icon&&<span className="gv-tool-icon" aria-hidden="true">{tool.icon}</span>}<span>{tool.label}</span>
    </button>)}
  </div>;
}
export type SectionOption<T extends string>={id:T;label:string;gmOnly?:boolean};
export function SectionNav<T extends string>({label,role,sections,selected,onSelect}:{label:string;role:TableRole;sections:readonly SectionOption<T>[];selected:T;onSelect:(id:T)=>void}){
  return <nav className="gv-nav" aria-label={label}>{sections.filter(section=>!section.gmOnly||role==="gm").map(section=><button key={section.id} type="button" aria-current={selected===section.id?"page":undefined} onClick={()=>onSelect(section.id)}>{section.label}</button>)}</nav>;
}
export function Panel({title,action,children}:{title:string;action?:ReactNode;children:ReactNode}){
  const heading=useId();
  return <section className="gv-panel" aria-labelledby={heading}><div className="gv-panel-head"><h2 id={heading}>{title}</h2>{action}</div>{children}</section>;
}
export function ActionButton({children,onClick,variant="secondary",disabled=false,busy=false}:{children:ReactNode;onClick:()=>void;variant?:"primary"|"secondary"|"danger";disabled?:boolean;busy?:boolean}){
  return <button type="button" className={"gv-button gv-"+variant} onClick={onClick} disabled={disabled||busy} aria-busy={busy||undefined}>{busy?"Aguarde…":children}</button>;
}
export function Feedback({kind="info",children}:{kind?:"info"|"success"|"error";children:ReactNode}){
  return <div className={"gv-feedback gv-"+kind} role={kind==="error"?"alert":"status"}>{children}</div>;
}
export function EmptyState({title,description,action}:{title:string;description:string;action?:ReactNode}){
  return <div className="gv-empty"><strong>{title}</strong><p>{description}</p>{action}</div>;
}
/** Controlled native dialog: focus stays inside, Escape requests cancellation, focus returns to the trigger. */
export function ConfirmDialog({open,title,description,confirmLabel="Confirmar",danger=false,onCancel,onConfirm}:{open:boolean;title:string;description:string;confirmLabel?:string;danger?:boolean;onCancel:()=>void;onConfirm:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null),cancel=useRef<HTMLButtonElement>(null);
  const heading=useId(),detail=useId();
  useEffect(()=>{
    const el=dialog.current;
    if(!el||!open)return;
    const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
    if(!el.open)el.showModal();
    cancel.current?.focus();
    return()=>{if(el.open)el.close();if(previous?.isConnected)previous.focus();};
  },[open]);
  return <dialog ref={dialog} className="gv-dialog gv-ui" aria-labelledby={heading} aria-describedby={detail}
    onCancel={e=>{e.preventDefault();onCancel();}}>
    <h2 id={heading}>{title}</h2><p id={detail}>{description}</p>
    <div className="gv-dialog-actions"><button ref={cancel} className="gv-button gv-secondary" type="button" onClick={onCancel}>Cancelar</button>
      <ActionButton variant={danger?"danger":"primary"} onClick={onConfirm}>{confirmLabel}</ActionButton></div>
  </dialog>;
}
