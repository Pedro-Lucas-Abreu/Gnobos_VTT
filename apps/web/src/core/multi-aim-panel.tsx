import {useState} from "react";
import type {FighterViewV1} from "@gnobos/protocol";
import type {multiTargetSpell} from "../../../../packages/rules/src/combat/map-spells.ts";
type Profile=NonNullable<ReturnType<typeof multiTargetSpell>>;

export function MultiAimPanel({casterName,spellName,profile,selected,fighters,targetError,select,remove,clear,confirm,cancel,error,busy,live,invalid}:{
  casterName:string;spellName:string;profile:Profile;selected:readonly string[];fighters:readonly FighterViewV1[];
  targetError:(f:FighterViewV1,ids:readonly string[])=>string|undefined;
  select:(id:string)=>void;remove:(index:number)=>void;clear:()=>void;confirm:()=>void;cancel:()=>void;
  error:string;busy:boolean;live:boolean;invalid:boolean;
}){
  const [choice,setChoice]=useState("");
  const options=fighters.map(f=>({f,error:targetError(f,selected)}));
  const canAdd=live&&!busy&&selected.length<profile.count;
  const chosen=options.find(o=>o.f.id===choice&&!o.error)?.f.id??"";
  const ready=live&&!busy&&!invalid&&selected.length>0&&(!profile.exact||selected.length===profile.count);
  const chain=profile.kind==="chain";
  return <section className={`casting multi-aim ${chain?"multi-chain":"multi-rays"}`} aria-label="Seleção de alvos da magia" data-testid="multi-aim">
    <div className="multi-aim-header"><div><span className="eyebrow">MIRA MÚLTIPLA</span>
      <strong>{casterName} · {spellName}</strong></div>
      <span className="multi-aim-count" role="status" aria-live="polite">{selected.length}/{profile.count} {chain?"alvos":"raios"}</span>
    </div>
    <div className="multi-aim-progress" aria-hidden="true">{Array.from({length:profile.count},(_,i)=><span key={i} className={i<selected.length?"done":undefined}/>)}</div>
    <p className="multi-aim-hint">{chain?(selected.length?"Escolha alvos adicionais distintos, a até 30 pés do primário.":"Escolha a criatura que receberá o primeiro relâmpago."):"Toque em uma criatura para cada raio. A mesma criatura pode receber vários."}</p>
    {selected.length>0&&<ol className="multi-aim-selected" aria-label="Ordem dos alvos">{selected.map((id,i)=>{
      const f=fighters.find(t=>t.id===id);
      return <li key={i+":"+id}><span>{i+1}</span><strong>{f?.name??"Indisponível"}</strong>{chain&&i===0&&<small>Primário</small>}
        <button type="button" disabled={busy} aria-label={chain&&i===0?"Remover alvo primário e os demais":`Remover ${chain?"alvo":"raio"} ${i+1}`} onClick={()=>remove(i)}>×</button></li>;
    })}</ol>}
    <div className="multi-aim-controls">
      <label><span className="sr-only">Escolher alvo</span><select aria-label="Escolher alvo" value={chosen} disabled={!canAdd} onChange={e=>setChoice(e.target.value)}>
        <option value="">Ou escolha pelo nome</option>
        {options.filter(o=>!o.error).map(({f})=><option key={f.id} value={f.id}>{f.name} · {f.x+1},{f.y+1}</option>)}
      </select></label>
      <button type="button" className="subtle multi-add" disabled={!canAdd||!chosen} onClick={()=>select(chosen)}>Adicionar</button>
      <button type="button" className="subtle" disabled={!selected.length||busy} onClick={clear}>Limpar</button>
    </div>
    {(error||invalid||!live)&&<p className="multi-aim-error" role="alert">{error||(invalid?"Um alvo ficou indisponível. Remova-o ou limpe a seleção.":"Conjuração indisponível. Confira a conexão, a pausa e o turno.")}</p>}
    {canAdd&&!options.some(o=>!o.error)&&<p className="multi-aim-hint" role="status">Nenhum outro alvo visível e ao alcance.</p>}
    <div className="multi-aim-actions">
      <button type="button" className="subtle" disabled={busy} onClick={cancel}>Cancelar</button>
      <button type="button" className="primary" data-testid="confirm-multi-cast" disabled={!ready} onClick={confirm}>{busy?"Conjurando…":chain?`Conjurar • ${selected.length} ${selected.length===1?"alvo":"alvos"}`:`Conjurar • ${selected.length} de ${profile.count} raios`}</button>
    </div>
  </section>;
}
