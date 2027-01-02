import {Suspense,lazy,useEffect,useState} from "react";
import {ABILITY_IDS,ABILITY_NAMES,CLASS_IDS,CLASS_SAVES,MAX_ATTACKS,SHEET_GET,SHEET_SAVE,SKILL_IDS,SKILLS,
  abilityMod,attackMod,emptySheet,initiativeMod,parseSheet,proficiencyBonus,resolveCheck,saveMod,signed,skillMod,
  type Check,type ClassId,type CustomView,type PartySheet,type Sheet,type SheetAttack,exhaustionText} from "@gnobos/protocol";
import type {Advantage} from "../../../../packages/rules/src/dice/roller.ts";
import {hasWarCaster} from "../../../../packages/rules/src/progression/feat-mechanics.ts";
import {classLevelsOf} from "../../../../packages/rules/src/progression/class-levels.ts";
import {CLASS_NAMES} from "./character-sheet.tsx";
import type {TableSession} from "./session.ts";
import type {TableRoll} from "./use-features.ts";
import "../features/characters/rest-prep.css";

// The rules tables are only fetched by people who open a sheet with a class.
const LevelUp=lazy(()=>import("../features/characters/LevelUp.tsx")),CharacterWizard=lazy(()=>import("../features/characters/CharacterWizard.tsx")),HeroSummary=lazy(()=>import("../features/characters/HeroSummary.tsx")),RestPreparation=lazy(()=>import("../features/characters/RestPreparation.tsx"));
function classLabel(sheet:Sheet) {
  const levels=Object.entries(classLevelsOf(sheet));
  return levels.length?levels.map(([id,n])=>`${CLASS_NAMES[id as ClassId]} ${n}`).join(" / "):`Nível ${sheet.level}`;
}
const ADVANTAGE:Record<Advantage,string>={normal:"Normal",advantage:"Vantagem",disadvantage:"Desvantagem"};

export function SheetScreen({session,onClose}:{session:TableSession;onClose:()=>void}){
  const {sheet,notice,rolls,party,custom,preparation}=session.features;
  const tired=session.combat?.fighters.find(f=>f.id===session.combat?.you)?.exhaustion??0;
  const [draft,setDraft]=useState<Sheet|null>(null);
  // Holds the level being left, so the screen closes by itself once the server raises it.
  const [leaving,setLeaving]=useState<number|null>(null);
  const [creating,setCreating]=useState(false);
  const [preparing,setPreparing]=useState<string|null>(null);
  const [advantage,setAdvantage]=useState<Advantage>("normal"),[secret,setSecret]=useState(false);
  const [last,setLast]=useState<TableRoll|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const [preparationClosed,setPreparationClosed]=useState(false);
  // The GM opens this screen to look at the group, so no empty form is pushed on them.
  const editing=draft??(sheet===null&&!session.gm?emptySheet():null);
  useEffect(()=>{if(session.gm)session.features.send(SHEET_GET,null);},[session.gm]);
  useEffect(()=>{if(preparing&&preparation?.ticket!==preparing){setPreparing(null);setError("");if(!notice)setPreparationClosed(true);}},[preparing,preparation,notice]);

  async function roll(check:Check){
    if(busy)return;
    setBusy(true);setError("");
    try{
      const result=await session.features.rollCheck(check,advantage,secret?"whisper":"public");
      setLast(result.record??null);
      // One-off, as at the table: the next roll is normal again.
      setAdvantage("normal");
    }catch(cause){setError(cause instanceof Error?cause.message:"Não foi possível rolar.");}
    finally{setBusy(false);}
  }
  function save(){
    // Guided choices stay on the server; the form only sends what it edits.
    const {hero:_,...typed}=editing??emptySheet(),clean=parseSheet(typed);
    if(!clean){setError("Confira os valores: atributos de 1 a 30 e ataques com nome e dado.");return;}
    setError("");session.features.send(SHEET_SAVE,clean);setDraft(null);
  }
  const button=(check:Check,name:string,value:number,mark="")=><button key={check.kind+check.key} className="check-button" disabled={busy||!session.online}
    onClick={()=>void roll(check)}><span>{mark&&<i aria-hidden="true">{mark} </i>}{name}</span><b>{signed(value)}</b></button>;

  if(sheet&&preparing&&preparation?.ticket===preparing)return <Suspense fallback={<main className="customization"><p className="sheet">Carregando magias…</p></main>}><RestPreparation key={preparing} session={session} sheet={sheet} ticket={preparing} onClose={()=>setPreparing(null)}/></Suspense>;
  if(creating)return <Suspense fallback={<main className="customization"><p className="sheet">Carregando regras…</p></main>}><CharacterWizard session={session} replacing={!!sheet} onClose={()=>setCreating(false)}/></Suspense>;
  if(sheet&&leaving===sheet.level)return <Suspense fallback={<main className="customization"><p className="sheet">Carregando regras…</p></main>}><LevelUp session={session} sheet={sheet} onClose={()=>setLeaving(null)}/></Suspense>;
  return <main className="customization">
    <div className="publication-bar"><button className="subtle" onClick={onClose}>Voltar à mesa</button>
      <span>Toque num teste para rolar. O servidor calcula com a ficha salva.</span>
      {sheet!==undefined&&!editing&&<button className="subtle" onClick={()=>{setDraft(sheet??emptySheet());setError("");}}>{sheet?"Editar ficha":"Criar minha ficha"}</button>}
      {(!sheet||!editing)&&<button className={sheet?"subtle":"primary"} disabled={!session.online} onClick={()=>{setCreating(true);setDraft(null);setError("");}}>{sheet?"Novo personagem":"Criar passo a passo"}</button>}
      {sheet?.classId&&sheet.level<20&&!editing&&<button className="primary" disabled={!session.online} onClick={()=>{setLeaving(sheet.level);setError("");}}>Subir de nível</button>}
      {editing&&<><button className="primary" disabled={!session.online} onClick={save}>Salvar ficha</button>
        {(sheet||session.gm)&&<button className="subtle" onClick={()=>{setDraft(null);setError("");}}>Cancelar</button>}</>}
      {error&&<span role="alert">{error}</span>}
      {!error&&notice&&!notice.ok&&<span role="alert">{notice.text}</span>}
      {!error&&notice?.ok&&<span role="status">{notice.text}</span>}
    </div>
    {sheet&&preparation&&!editing&&<section className="sheet rest-available"><div><h2>Preparação de magias disponível</h2><p>Você concluiu um descanso longo. Revise as magias de suas classes antes de usar magia ou iniciar o próximo combate.</p></div><button className="primary" disabled={!session.online} onClick={()=>{setPreparationClosed(false);setPreparing(preparation.ticket);setError("");}}>Preparar magias</button></section>}
    {preparationClosed&&!preparation&&!notice&&!editing&&<p className="muted" role="status">A janela de preparação foi encerrada.</p>}
    {tired>0&&!editing&&<p className="muted" role="status"><strong>Exaustão {tired}:</strong> {exhaustionText(tired)}</p>}
    {session.gm&&!editing&&<Party party={party} custom={custom}/>}
    {sheet===undefined?<p className="sheet">Carregando ficha…</p>:editing?<SheetForm value={editing} guided={sheet?.hero?sheet.classId:undefined} onChange={setDraft}/>:sheet&&<div className="sheet">
      <div className="roll-options">
        <div role="group" aria-label="Vantagem">{(Object.keys(ADVANTAGE) as Advantage[]).map(a=><button key={a} aria-pressed={a===advantage} onClick={()=>setAdvantage(a)}>{ADVANTAGE[a]}</button>)}</div>
        <label className="inline"><input type="checkbox" checked={secret} onChange={e=>setSecret(e.target.checked)}/> Só eu e o mestre</label>
        <output aria-live="polite">{last?<><span>{last.label}</span><strong>{last.result.total}</strong>
          <small>{last.result.dice.map(d=>d.values.join(", ")).join(" + ")}{last.result.modifier?` (${signed(last.result.modifier)})`:""}{last.result.floor?` · d20 mínimo ${last.result.floor.minimum} (${signed(last.result.floor.adjustment)})`:""}</small></>:<span className="muted">O resultado aparece aqui.</span>}</output>
      </div>
      <p>{classLabel(sheet)} · Proficiência {signed(proficiencyBonus(sheet.level))} · Percepção passiva {10+skillMod(sheet,"perception")}</p>
      {button({kind:"initiative",key:"dex"},"Iniciativa",initiativeMod(sheet))}
      {sheet.classId&&<Suspense fallback={null}><HeroSummary sheet={sheet} custom={custom}/></Suspense>}
      {sheet.attacks.length>0&&<><h2>Ataques</h2>{sheet.attacks.map((attack,i)=><div className="attack-row" key={i}>
        {button({kind:"attack",key:String(i)},attack.name,attackMod(sheet,attack))}
        {(["damage","critical"] as const).map(kind=><button key={kind} disabled={busy||!session.online} onClick={()=>void roll({kind,key:String(i)})}
          aria-label={`${kind==="damage"?"Dano":"Crítico"}: ${attack.name}`}>{kind==="damage"?resolveCheck(sheet,{kind,key:String(i)})!.expression:"Crítico"}</button>)}
      </div>)}</>}
      <h2>Perícias</h2><div className="check-grid">{SKILL_IDS.map(s=>button({kind:"skill",key:s},SKILLS[s][0],skillMod(sheet,s),["","●","◆"][sheet.skills[s]??0]))}</div>
      <h2>Testes de atributo</h2><div className="check-grid">{ABILITY_IDS.map(a=>button({kind:"ability",key:a},ABILITY_NAMES[a],abilityMod(sheet.abilities[a])))}</div>
      <h2>Testes de resistência</h2><div className="check-grid">{ABILITY_IDS.map(a=>button({kind:"save",key:a},`Resist. ${ABILITY_NAMES[a]}`,saveMod(sheet,a),sheet.saves.includes(a)?"●":""))}</div>
      <section className="concentration-check"><h2>Concentração</h2>
        {button({kind:"concentration",key:"con"},"Testar concentração",saveMod(sheet,"con"))}
        <p className="muted"><small>{hasWarCaster(sheet)?"Conjurador de Guerra: vantagem automática neste teste. Desvantagem selecionada cancela a vantagem. ":""}O mestre determina a CD e se a concentração se mantém.</small></p>
      </section>
      {rolls.length>0&&<><h2>Últimas rolagens da mesa</h2><ul className="roll-feed">{rolls.slice(0,8).map(r=><li key={r.id}><span>{r.actorName} · {r.label??r.result.canonical}</span><b>{r.result.total}</b></li>)}</ul></>}
      <p className="muted"><small>● proficiente · ◆ especialização. Condições e bônus de itens não entram sozinhos.</small></p>
    </div>}
  </main>;
}

function Party({party,custom}:{party:readonly PartySheet[];custom:CustomView}){
  const list=(entries:[string,number][])=>entries.map(([name,value])=>`${name} ${signed(value)}`).join(" · ");
  return <section className="sheet"><h2>Fichas do grupo</h2>
    {!party.length&&<p className="muted">Nenhum jogador conectado salvou a ficha ainda.</p>}
    {party.map(({id,name,sheet})=><details key={id}><summary><strong>{name}</strong> · {classLabel(sheet)}
      <small>Passivas: Percepção {10+skillMod(sheet,"perception")} · Intuição {10+skillMod(sheet,"insight")} · Investigação {10+skillMod(sheet,"investigation")}</small></summary>
      <p>{list(ABILITY_IDS.map(a=>[`${ABILITY_NAMES[a]} ${sheet.abilities[a]}`,abilityMod(sheet.abilities[a])]))}</p>
      <p><b>Resistências:</b> {list(ABILITY_IDS.map(a=>[ABILITY_NAMES[a],saveMod(sheet,a)]))}</p>
      <p><b>Perícias:</b> {list(SKILL_IDS.map(s=>[SKILLS[s][0],skillMod(sheet,s)]))}</p>
      {sheet.attacks.length>0&&<p><b>Ataques:</b> {list(sheet.attacks.map(a=>[a.name,attackMod(sheet,a)]))}</p>}
      {sheet.classId&&<Suspense fallback={null}><HeroSummary sheet={sheet} custom={custom}/></Suspense>}
    </details>)}
  </section>;
}

function SheetForm({value,guided,onChange}:{value:Sheet;/** Class the guided choices belong to. */guided?:ClassId|"";onChange:(next:Sheet)=>void}){
  const set=(patch:Partial<Sheet>)=>onChange({...value,...patch});
  const attack=(index:number,patch:Partial<SheetAttack>)=>set({attacks:value.attacks.map((a,i)=>i===index?{...a,...patch}:a)});
  const abilityOptions=ABILITY_IDS.map(a=><option key={a} value={a}>{ABILITY_NAMES[a]}</option>);
  return <div className="sheet">
    {guided&&<p className="muted">Classe e nível são alterados pela progressão guiada.</p>}
    <div className="check-grid">
      <label>Classe<select value={value.classId} disabled={!!guided} onChange={e=>{const classId=e.target.value as ClassId|"";set({classId,...(classId?{saves:CLASS_SAVES[classId]}:{})});}}>
        <option value="">Sem classe</option>{CLASS_IDS.map(c=><option key={c} value={c}>{CLASS_NAMES[c]}</option>)}</select></label>
      <label>Nível<select value={value.level} disabled={!!guided} onChange={e=>set({level:Number(e.target.value)})}>{Array.from({length:20},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select></label>
      {ABILITY_IDS.map(a=><label key={a}>{ABILITY_NAMES[a]} ({signed(abilityMod(value.abilities[a]||10))})
        <input type="number" inputMode="numeric" min={1} max={30} value={value.abilities[a]||""} onChange={e=>set({abilities:{...value.abilities,[a]:Number(e.target.value)}})}/></label>)}
    </div>
    <h2>Perícias</h2><div className="check-grid">{SKILL_IDS.map(s=><label key={s}>{SKILLS[s][0]}<select value={value.skills[s]??0}
      onChange={e=>{const skills={...value.skills},rank=Number(e.target.value);if(rank===1||rank===2)skills[s]=rank;else delete skills[s];set({skills});}}>
      <option value={0}>Sem proficiência</option><option value={1}>Proficiente</option><option value={2}>Especialização</option></select></label>)}</div>
    <h2>Resistências proficientes</h2><div className="check-grid">{ABILITY_IDS.map(a=><label className="inline" key={a}><input type="checkbox" checked={value.saves.includes(a)}
      onChange={e=>set({saves:e.target.checked?[...value.saves,a]:value.saves.filter(x=>x!==a)})}/> {ABILITY_NAMES[a]}</label>)}</div>
    <h2>Ataques</h2>
    {value.attacks.map((a,i)=><fieldset className="check-grid" key={i}><legend>Ataque {i+1}</legend>
      <label>Nome<input value={a.name} maxLength={40} onChange={e=>attack(i,{name:e.target.value})}/></label>
      <label>Atributo<select value={a.ability} onChange={e=>attack(i,{ability:e.target.value as SheetAttack["ability"]})}>{abilityOptions}</select></label>
      <label>Dado de dano<input value={a.damage} placeholder="1d8" onChange={e=>attack(i,{damage:e.target.value.trim().toLowerCase()})}/></label>
      <label>Bônus mágico<select value={a.bonus} onChange={e=>attack(i,{bonus:Number(e.target.value)})}>{[-1,0,1,2,3].map(n=><option key={n} value={n}>{signed(n)}</option>)}</select></label>
      <label className="inline"><input type="checkbox" checked={a.proficient} onChange={e=>attack(i,{proficient:e.target.checked})}/> Proficiente</label>
      <button type="button" className="subtle" onClick={()=>set({attacks:value.attacks.filter((_,j)=>j!==i)})}>Remover</button>
    </fieldset>)}
    {value.attacks.length<MAX_ATTACKS&&<button type="button" className="subtle" onClick={()=>set({attacks:[...value.attacks,{name:"",ability:"str",proficient:true,bonus:0,damage:"1d8"}]})}>Adicionar ataque</button>}
  </div>;
}
