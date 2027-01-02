import {useEffect,useState} from "react";
import {loadMonsters2024} from "../../../../packages/rules/src/monsters2024.ts";
import type {Monster} from "../../../../packages/rules/src/monsters2024.ts";
import {normalizeSearch} from "../../../../packages/rules/src/spells.ts";

export function useMonsters(wanted:boolean){
  const [monsters,setMonsters]=useState<Monster[]>([]);
  useEffect(()=>{if(wanted)void loadMonsters2024().then(setMonsters,()=>{});},[wanted]);
  return monsters;
}
export const monsterName=(m:Monster)=>(m.alias||m.name).slice(0,24);

export function MonsterSheet({monster}:{monster:Monster}){
  return <details className="monster-sheet"><summary>Ficha completa: {monster.name}</summary>
    {!monster.exactAttack&&<p className="feature-error">Sem ataque simples na ficha: ajuste o dano à mão.</p>}
    {monster.lines.map(line=><p className="muted" key={line}>{line}</p>)}
    {monster.sections.map(([title,items])=><div key={title}><h4>{title}</h4>{items.map(([name,text])=><p key={name}><strong>{name}.</strong> {text}</p>)}</div>)}
  </details>;
}

export function Bestiary({monsters,onChoose}:{monsters:Monster[];onChoose:(monster:Monster)=>void}){
  const [query,setQuery]=useState("");
  const tokens=normalizeSearch(query);
  // Easiest first; Portuguese names lead when nothing is typed.
  const found=monsters.filter(m=>normalizeSearch(m.name+" "+m.alias).includes(tokens))
    .sort((a,b)=>(tokens?0:Number(!a.alias)-Number(!b.alias))||a.challenge-b.challenge||a.name.localeCompare(b.name));
  return <div className="bestiary">
    <label>Procurar criatura<input type="search" value={query} placeholder="Goblin, dragon, lobo…" onChange={e=>setQuery(e.target.value)}/></label>
    {!monsters.length&&<p className="muted">Carregando bestiário…</p>}
    {found.slice(0,8).map(m=><button type="button" className="subtle poi-entry" key={m.id} onClick={()=>onChoose(m)}>{m.alias||m.name}<small>ND {m.challenge} · {m.stats.hpMax} PV</small></button>)}
    {found.length>8&&<p className="muted">+{found.length-8} criaturas. Digite para filtrar.</p>}
  </div>;
}
