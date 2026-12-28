import {ABILITY_IDS,ABILITY_NAMES,abilityMod,signed,type AbilityId,type ClassId,type Creation} from "@gnobos/protocol";
import {POINTS,POINT_COST,STANDARD_ARRAY,SUGGESTED,pointsSpent,scoreProblem} from "../../../../../packages/rules/src/progression/create.ts";
import {CLASS_NAMES} from "../../core/character-sheet.tsx";

const METHODS:Record<Creation["method"],[string,string]>={
  array:["Conjunto padrão","Distribua 15, 14, 13, 12, 10 e 8. O jeito mais rápido."],
  points:["Compra de pontos",`Gaste até ${POINTS} pontos; valores altos custam mais.`],
  manual:["Manual","Para valores rolados na mesa, de 3 a 18."],
};
type Scores=Creation["scores"];

export function ScoreEditor({method,scores,classId,onChange}:{method:Creation["method"];scores:Scores;classId:ClassId|"";onChange:(method:Creation["method"],scores:Scores)=>void}){
  const suggested=classId?SUGGESTED[classId]:undefined;
  function change(next:Creation["method"]){
    // Scores that break the new method would leave the player stuck, so they start over.
    onChange(next,scoreProblem(next,scores)?suggested??SUGGESTED.fighter:scores);
  }
  function assign(ability:AbilityId,value:number){
    // The standard array has one of each number: taking one hands the old one over.
    const holder=ABILITY_IDS.find(a=>scores[a]===value)!;
    onChange(method,{...scores,[holder]:scores[ability],[ability]:value});
  }
  const left=POINTS-pointsSpent(scores);
  const row=(a:AbilityId)=>{
    const value=scores[a],next=POINT_COST[value+1];
    return <div className="score" key={a}><label htmlFor={`score-${a}`}>{ABILITY_NAMES[a]} <b>{signed(abilityMod(value))}</b></label>
      {method==="array"?<select id={`score-${a}`} value={value} onChange={e=>assign(a,Number(e.target.value))}>{STANDARD_ARRAY.map(n=><option key={n}>{n}</option>)}</select>
      :method==="points"?<div className="stepper"><button type="button" className="subtle" aria-label={`Diminuir ${ABILITY_NAMES[a]}`} disabled={value<=8} onClick={()=>onChange(method,{...scores,[a]:value-1})}>−</button>
        <output id={`score-${a}`}>{value}</output>
        <button type="button" className="subtle" aria-label={`Aumentar ${ABILITY_NAMES[a]}`} disabled={next===undefined||next-POINT_COST[value]!>left} onClick={()=>onChange(method,{...scores,[a]:value+1})}>+</button></div>
      :<input id={`score-${a}`} type="number" inputMode="numeric" min={3} max={18} value={value||""} onChange={e=>onChange(method,{...scores,[a]:Math.trunc(Number(e.target.value))})}/>}
    </div>;
  };
  return <section className="choice" aria-label="Valores dos atributos"><header><h3>Valores dos atributos</h3>{method==="points"&&<span className={left?"choice-count":"choice-count done"} role="status">{left} pontos livres</span>}</header>
    <div className="choice-grid">{(Object.keys(METHODS) as Creation["method"][]).map(m=><div key={m} className={"choice-card"+(m===method?" chosen":"")}>
      <button type="button" aria-pressed={m===method} onClick={()=>change(m)}><strong>{METHODS[m][0]}</strong><span>{METHODS[m][1]}</span></button></div>)}</div>
    <div className="scores">{ABILITY_IDS.map(row)}</div>
    {suggested&&method!=="manual"&&<button type="button" className="subtle" onClick={()=>onChange(method,suggested)}>Usar sugestão para {CLASS_NAMES[classId as ClassId]}</button>}
  </section>;
}
