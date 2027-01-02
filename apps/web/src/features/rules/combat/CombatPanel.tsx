import {useEffect,useMemo,useRef,useState,type CSSProperties} from 'react';
import {active,atZero,bloodied,DAMAGE_TYPES,getCombatant,type Combatant,type DamageType} from '../../../../../../packages/rules/src/combat/encounter.ts';
import {canWalk,type Cell} from '../../../../../../packages/world/src/terrain.ts';
import {BOARD,dispatchDemo,initialDemo,movementRoute,PLAYER_ID,PORTRAITS,conditionLabel,conditionNames,type Command,type Role} from './demo.ts';
import {RollLedger,type RollRequest,type Purpose} from '../../../../../../packages/rules/src/dice/roller.ts';
import {DiceTray,PURPOSE_LABELS} from '../dice/DiceTray.tsx';
import {ACTORS,readPreferences,savePreferences,getViewer,resolveDemo} from '../dice/demo.ts';
import {applyRolledEffect,isApplicableRoll} from './rollEffects.ts';
import {SheetPanel} from '../sheets/SheetPanel.tsx';
import {initialSheets,updateSheet} from '../sheets/demo.ts';
import {deriveSheet,type CheckRoll,type Sheet} from '../../../../../../packages/rules/src/sheets/sheet.ts';
import {ActionPanel} from './ActionPanel.tsx';
import {beginAction,beginSpellAction,actionContext,rollAction,confirmAction,type PendingAction} from './actionDemo.ts';
import type {ActionKind} from '../../../../../../packages/rules/src/combat/actions.ts';
import {SpellbookPanel} from '../spellbook/SpellbookPanel.tsx';
import {readBooks,saveBooks,updateBook} from '../spellbook/demo.ts';
import type {Spellbook} from '../../../../../../packages/rules/src/spellbook.ts';
import './combat.css';

function storage(){try{return window.localStorage;}catch{return undefined;}}

const damageNames:Record<DamageType,string>={acid:'Ácido',bludgeoning:'Contundente',cold:'Frio',fire:'Fogo',force:'Energia',lightning:'Elétrico',necrotic:'Necrótico',piercing:'Perfurante',poison:'Veneno',psychic:'Psíquico',radiant:'Radiante',slashing:'Cortante',thunder:'Trovejante'};
const same=(a:Cell,b:Cell)=>a.x===b.x&&a.y===b.y;
const point=(n:number):Cell=>({x:n%BOARD.width,y:Math.floor(n/BOARD.width)});
function Sprite({id}:{id:string}){
  const portrait=PORTRAITS[id]!;
  return <span aria-hidden="true" className="cb-sprite" style={{'--armor':portrait.color,'--hair':portrait.hair} as CSSProperties}><i className="cb-head"/><i className="cb-body"/><i className="cb-feet"/></span>;
}
function Health({c,exact}:{c:Combatant;exact:boolean}){
  const state=atZero(c)?'0 PV':bloodied(c)?'Bloodied':'De pé';
  return <div className="cb-health">
    <div className="cb-health-label"><span>{exact?<strong>{c.hp}/{c.maxHp} PV</strong>:state}</span>{exact&&c.tempHp>0&&<span className="cb-temp">+{c.tempHp} temp.</span>}{exact&&bloodied(c)&&!atZero(c)&&<span className="cb-blood">Bloodied</span>}</div>
    {exact&&<div className="cb-health-track" role="meter" aria-label={'Vida de '+c.name} aria-valuemin={0} aria-valuemax={c.maxHp} aria-valuenow={c.hp}><i style={{width:(100*c.hp/c.maxHp)+'%'}} className={bloodied(c)?'low':''}/></div>}
  </div>;
}
function statusClass(c:Combatant){return atZero(c)?'zero':bloodied(c)?'bloodied':'';}
export function CombatPanel(){
  const [demo,setDemo]=useState(initialDemo),[role,setRole]=useState<Role>('gm'),[selectedId,setSelectedId]=useState(PLAYER_ID);
  const [hover,setHover]=useState<Cell|null>(null),[damage,setDamage]=useState('8'),[damageType,setDamageType]=useState<DamageType>('fire'),[condition,setCondition]=useState('poisoned'),[duration,setDuration]=useState('2');
  const [ledger,setLedger]=useState(()=>new RollLedger()),[prefs,setPrefs]=useState(()=>readPreferences(storage())),[,setRevision]=useState(0);
  const [diceOpen,setDiceOpen]=useState(false),[dicePurpose,setDicePurpose]=useState<Purpose>('free'),[diceKey,setDiceKey]=useState(0),[rollId,setRollId]=useState(''),[prefsError,setPrefsError]=useState(false);
  const [sheets,setSheets]=useState(initialSheets),[sheetOpen,setSheetOpen]=useState(false),[sheetError,setSheetError]=useState('');
  const [books,setBooks]=useState(()=>readBooks(storage())),[bookOpen,setBookOpen]=useState(false),[bookNotice,setBookNotice]=useState("");
  const [pending,setPending]=useState<PendingAction|null>(null),[actionRollOpen,setActionRollOpen]=useState(false);
  const [lockedCheck,setLockedCheck]=useState<{expression:string;purpose:Purpose;label:string}|undefined>();
  const diceDialog=useRef<HTMLDialogElement>(null),sheetDialog=useRef<HTMLDialogElement>(null),bookDialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{if(bookOpen&&bookDialog.current&&!bookDialog.current.open)bookDialog.current.showModal();},[bookOpen]);
  useEffect(()=>{if(sheetOpen&&sheetDialog.current&&!sheetDialog.current.open)sheetDialog.current.showModal();},[sheetOpen]);
  useEffect(()=>{if(diceOpen&&diceDialog.current&&!diceDialog.current.open)diceDialog.current.showModal();},[diceOpen]);
  const {present:s,error}=demo,e=s.encounter,turn=active(e),gm=role==='gm',selected=getCombatant(e,selectedId);
  const mine=getCombatant(e,PLAYER_ID), detail=gm?selected:mine, isTurn=detail.id===turn.id, canControlTurn=gm||turn.id===PLAYER_ID;
  const profile=gm?ACTORS[2]:ACTORS[0];
  const rolls=ledger.history(getViewer(profile));
  const availableRolls=gm?rolls.filter(r=>isApplicableRoll(r,demo.consumedRollIds)):[];
  const chosenRoll=availableRolls.find(r=>r.id===rollId);
  const openDice=(purpose:Purpose='free')=>{setActionRollOpen(false);setLockedCheck(undefined);setDicePurpose(purpose);setDiceKey(n=>n+1);setDiceOpen(true);};
  const openCheck=(check:CheckRoll,label:string)=>{setActionRollOpen(false);setLockedCheck({expression:check.expression,purpose:check.purpose,label});setDicePurpose(check.purpose);setDiceKey(n=>n+1);setSheetOpen(false);setDiceOpen(true);};
  const closeDice=()=>{setDiceOpen(false);if(lockedCheck&&!actionRollOpen)setSheetOpen(true);setActionRollOpen(false);};
  const changeSheet=(next:Sheet)=>{try{setSheets(updateSheet(sheets,role,detail.id,next));setSheetError('');}catch(e){setSheetError(e instanceof Error?e.message:'Ficha inválida.');}};
  const actionTarget=selected.id===turn.id?e.combatants.find(c=>c.id!==turn.id)?.id??'':selected.id;
  const actionError=(err:unknown)=>setDemo(old=>({...old,error:err instanceof Error?err.message:'Ação inválida.'}));
  const canResolveAction=!!pending&&(gm||(pending.plan.sourceId===PLAYER_ID&&pending.plan.checkPurpose!=='save'))&&!s.paused;
  const start=(kind:ActionKind)=>{try{if(pending)throw new Error('Já existe uma ação pendente.');setPending(beginAction(demo,role,sheets,actionTarget,kind,crypto.randomUUID()));}catch(err){actionError(err);}};
  const openActionRoll=()=>{if(!pending||!canResolveAction)return;const ctx=actionContext(pending);if(!ctx)return;setActionRollOpen(true);setLockedCheck({...ctx,label:ctx.purpose==='damage'?'Dano da ação':ctx.purpose==='save'?'Salvamento do alvo':'Ataque contra CA'});setDicePurpose(ctx.purpose);setDiceKey(n=>n+1);setDiceOpen(true);};
  const applyAction=()=>{if(!pending)return;try{setDemo(confirmAction(demo,pending,role,ledger));setPending(null);}catch(err){actionError(err);}};
  const changeBook=(book:Spellbook)=>{const next=updateBook(books,role,detail.id,book);setBooks(next);setBookNotice(saveBooks(storage(),next)?"Grimório salvo neste navegador.":"Grimório salvo apenas nesta sessão.");};
  const castFromBook=(spellId:string,targetId:string)=>{try{if(pending||detail.id!==turn.id)throw new Error('Aguarde seu turno e conclua a ação anterior.');setPending(beginSpellAction(demo,role,sheets,books,targetId,spellId,crypto.randomUUID()));setSelectedId(targetId);setBookOpen(false);}catch(err){setBookNotice(err instanceof Error?err.message:'Não foi possível conjurar.');}};
  const onRoll=(req:RollRequest)=>{if(actionRollOpen){if(!pending)throw new Error('Ação não encontrada.');const next=rollAction(demo,pending,role,ledger,req);setDemo(next.demo);setPending(next.pending);setRevision(n=>n+1);return next.receipt;}if(lockedCheck&&(req.expression!==lockedCheck.expression||req.purpose!==lockedCheck.purpose))throw new Error('A fórmula deste teste vem da ficha.');const receipt=resolveDemo(ledger,profile,req);setRevision(n=>n+1);return receipt;};
  const route=useMemo(()=>hover&&canControlTurn&&!s.paused?movementRoute(s,hover):undefined,[s,hover,canControlTurn]);
  const send=(cmd:Command)=>{if(pending&&cmd.kind!=='reset'&&cmd.kind!=='pause'){actionError(new Error('Conclua ou descarte a ação pendente primeiro.'));return;}setDemo(old=>dispatchDemo(old,role,cmd));setHover(null);
    if(cmd.kind==='reset'&&gm){setLedger(new RollLedger());setPending(null);setBookOpen(false);setActionRollOpen(false);setRollId('');setDiceOpen(false);setSheets(initialSheets());setSheetOpen(false);setLockedCheck(undefined);setSheetError('');}
  };
  const select=(id:string)=>{setSelectedId(id);setHover(null);};
  const switchRole=(r:Role)=>{setRole(r);setBookOpen(false);setActionRollOpen(false);setSelectedId(PLAYER_ID);setHover(null);setRollId('');setDiceOpen(false);setSheetOpen(false);setLockedCheck(undefined);setSheetError('');};
  const onTile=(cell:Cell)=>{const occupant=Object.entries(s.positions).find(([,p])=>same(cell,p));if(occupant){select(occupant[0]);return;}if(canControlTurn&&!s.paused)send({kind:'move',to:cell});};
  const invalidAmount=damage.trim()===''||!Number.isInteger(Number(damage))||Number(damage)<0||Number(damage)>1000000;
  const invalidDuration=duration.trim()===''||!Number.isInteger(Number(duration))||Number(duration)<0||Number(duration)>1000;
  const zero=atZero(detail), disabled=s.paused||zero, blocked=detail.conditions.some(x=>['incapacitated','unconscious','paralyzed','stunned','petrified'].includes(x.kind));
  return <div className="cb-shell">
    <header className="cb-top">
      <div className="cb-brand"><span className="cb-mark">G</span><div><strong>GNOBOS</strong><span> / Combate</span></div></div>
      <div className="cb-role" aria-label="Perspectiva de teste"><button aria-pressed={gm} onClick={()=>switchRole('gm')}>Mestre</button><button aria-pressed={!gm} onClick={()=>switchRole('player')}>Jogador</button></div>
      <div className="cb-top-meta"><span className="cb-local"><i/> Prévia local</span><button className="cb-secondary" aria-expanded={diceOpen} onClick={()=>diceOpen?setDiceOpen(false):openDice()}>Dados da mesa</button>{gm&&<button className="cb-secondary" onClick={()=>send({kind:'reset'})}>Reiniciar</button>}</div>
    </header>
    <main className="cb-main">
      <section className="cb-title"><div><span className="cb-eyebrow">ENCONTRO DE TESTE</span><h1>Cripta da sentinela</h1><p>{gm?'Resolva o encontro e controle a iniciativa.':'Controle Aren e acompanhe o combate.'}</p></div><div className="cb-round"><span>RODADA</span><strong>{String(e.round).padStart(2,'0')}</strong></div></section>
      <div className="cb-layout">
        <aside className="cb-initiative cb-panel">
          <div className="cb-section-title"><h2>Iniciativa</h2><span>{e.combatants.length}</span></div>
          <div className="cb-turn-list">
            {e.combatants.map((c)=><button key={c.id} className={'cb-turn-card '+(c.id===turn.id?'current ':'')+(c.id===selectedId?'selected':'')} onClick={()=>select(c.id)} aria-label={'Selecionar '+c.name} aria-pressed={c.id===selectedId}>
              <div className="cb-turn-icon"><Sprite id={c.id}/><strong>{c.initiative}</strong></div>
              <div className="cb-turn-info"><div className="cb-turn-name"><strong>{c.name}</strong>{c.id===turn.id&&<span className="cb-now">Turno</span>}</div><small>{PORTRAITS[c.id]!.role}</small><Health c={c} exact={gm||c.id===PLAYER_ID}/></div>
            </button>)}
          </div>
          <div className="cb-turn-footer"><p><i/> Agora: <strong>{turn.name}</strong></p>
            <button className="cb-primary" disabled={s.paused||!canControlTurn||!!pending} onClick={()=>{send({kind:'next'});if(gm)select(e.combatants[(e.turn+1)%e.combatants.length]!.id);}}>Encerrar turno <span>→</span></button>
            {gm&&<div className="cb-two"><button className="cb-secondary" onClick={()=>send({kind:'pause'})}>{s.paused?'Retomar':'Pausar'}</button><button className="cb-secondary" disabled={!demo.history.length||!!pending} onClick={()=>send({kind:'undo'})}>Desfazer</button></div>}
          </div>
        </aside>
        <section className="cb-board-panel cb-panel">
          <div className="cb-board-header"><div><h2>Mapa de combate</h2><p>1 quadrado = 5 pés · clique para mover</p></div><span className={'cb-move-chip '+(s.paused?'paused':'')}>{s.paused?'Pausado':canControlTurn?turn.resources.movement+' pés restantes':'Aguarde seu turno'}</span></div>
          <div className="cb-board" role="group" aria-label="Mapa tático" style={{gridTemplateColumns:'repeat('+BOARD.width+',minmax(0,1fr))'}}>
            {BOARD.cells.map((_,n)=>{
              const pos=point(n),open=canWalk(BOARD,pos),id=Object.keys(s.positions).find(id=>same(s.positions[id]!,pos)),c=id?getCombatant(e,id):null;
              const path=route?.cells.some(p=>same(p,pos));
              return <button key={n} data-cell={pos.x+','+pos.y} aria-label={c?c.name+' no mapa':open?'Mover para '+pos.x+','+pos.y:'Parede '+pos.x+','+pos.y}
                title={c?c.name:open?'Célula '+pos.x+','+pos.y:'Parede'}
                className={'cb-tile '+(open?'floor':'wall')+' '+(path?(route?.affordable?'route':'invalid-route'):'')+' '+(c?.id===selectedId?'target':'')+' '+(c?.id===turn.id?'active-token':'')+' '+(c?statusClass(c):'')}
                disabled={!open||(!c&&(!canControlTurn||s.paused))} onClick={()=>onTile(pos)} onMouseEnter={()=>setHover(pos)} onMouseLeave={()=>setHover(null)} onFocus={()=>setHover(pos)} onBlur={()=>setHover(null)}>
                {c&&<><Sprite id={c.id}/>{(gm||c.id===PLAYER_ID)?<span className="cb-token-hp"><i style={{width:(100*c.hp/c.maxHp)+'%'}}/></span>:<span className="cb-token-state" title={atZero(c)?'Zero PV':bloodied(c)?'Bloodied':'De pé'}/>}
                {c.conditions.length>0&&<span className="cb-token-condition" title={c.conditions.map(x=>conditionLabel(x.kind)).join(', ')}>!</span>}</>}
              </button>;
            })}
          </div>
          <div className="cb-board-bottom"><span className="cb-map-legend"><i className="ally"/> Aliado <i className="foe"/> Inimigo</span><span>{route?(route.cost+' pés · '+(route.affordable?'trajeto disponível':'movimento insuficiente')):'Clique em um token para selecionar.'}</span></div>
          <ActionPanel sourceName={turn.name} targetId={actionTarget} targets={e.combatants.filter(c=>c.id!==turn.id).map(c=>({id:c.id,name:c.name}))} spell={sheets[turn.id]!.spellAbility!==null} gm={gm} canStart={canControlTurn&&!s.paused&&turn.resources.action>0&&!atZero(turn)} canResolve={canResolveAction} pending={pending} onTarget={select} onStart={start} onRoll={openActionRoll} onConfirm={applyAction} onCancel={()=>{if(canResolveAction)setPending(null);}} onBook={()=>{select(turn.id);setBookNotice("");setBookOpen(true);}}/>
          <section className="cb-log"><div className="cb-section-title"><h2>Registro de combate</h2><span>{s.log.length}</span></div><div className="cb-log-items" role="log" aria-label="Registro de combate">{[...s.log].reverse().map((x,i)=><p key={i}><span>·</span>{gm?x.gm:x.public}</p>)}</div></section>
        </section>
        <aside className="cb-details cb-panel">
          <div className="cb-character-head"><div className="cb-portrait"><Sprite id={detail.id}/></div><div><small>{PORTRAITS[detail.id]!.role}</small><h2>{detail.name}</h2><span className="cb-character-badge">{isTurn?'Turno atual':gm?'Selecionado':'Seu personagem'}</span></div></div>
          {!gm&&selected.id!==PLAYER_ID&&<div className="cb-target-label">Alvo selecionado: <strong>{selected.name}</strong> · {atZero(selected)?'0 PV':bloodied(selected)?'Bloodied':'De pé'}</div>}
          <Health c={detail} exact/>
          <section className="cb-section"><div className="cb-section-title"><h3>Ficha mecânica</h3><span>Nível {sheets[detail.id]!.level}</span></div><div className="cb-duo"><span>CA <strong>{sheets[detail.id]!.armorClass}</strong></span><span>Prof. <strong>+{deriveSheet(sheets[detail.id]!).proficiency}</strong></span></div><button className="cb-secondary cb-full" onClick={()=>{setBookNotice("");setBookOpen(true);}}>Grimório de {detail.name} ({books[detail.id]!.entries.length})</button><button className="cb-secondary cb-full" onClick={()=>{setSheetError('');setSheetOpen(true);}}>Abrir ficha de {detail.name}</button></section>
          <section className="cb-section"><div className="cb-section-title"><h3>Recursos do turno</h3><span>{isTurn?'Ativo':'Fora do turno'}</span></div>
            <div className="cb-movement"><span>Movimento</span><strong>{detail.resources.movement} <small>/ {detail.speed} pés</small></strong></div>
            <div className="cb-move-track"><i style={{width:Math.min(100,100*detail.resources.movement/Math.max(1,detail.speed))+'%'}}/></div>
            <div className="cb-resource-row">
              {(['action','bonus','reaction'] as const).map(k=><button key={k} className={'cb-resource '+(detail.resources[k]?'available':'spent')} disabled={disabled||blocked||!detail.resources[k]||(!isTurn&&k!=='reaction')} onClick={()=>send({kind:'spend',id:detail.id,cost:k})} aria-label={'Gastar '+({action:'ação',bonus:'ação bônus',reaction:'reação'}[k])}><span>{detail.resources[k]}</span><small>{{action:'Ação',bonus:'Bônus',reaction:'Reação'}[k]}</small></button>)}
            </div><button className="cb-secondary cb-full" disabled={!isTurn||disabled||blocked||!detail.resources.action} onClick={()=>send({kind:'dash',id:detail.id})}>Disparada (+{detail.speed} pés)</button>
          </section>
          {gm&&<section className="cb-section cb-gm"><h3>Resolução do mestre</h3><div className="cb-resists">
              {([['Resistente',detail.resistance],['Vulnerável',detail.vulnerability],['Imune',detail.immunity]] as const).map(([label,list])=>list.length?<span key={label}>{label}: {list.map(t=>damageNames[t]).join(', ')}</span>:null)}
              {!!detail.conditionImmunity.length&&<span>Imune a: {detail.conditionImmunity.map(conditionLabel).join(', ')}</span>}
            </div><div className="cb-duo"><label>Valor<input aria-label="Valor resolvido" type="number" min="0" value={damage} onChange={ev=>setDamage(ev.target.value)}/></label><label>Tipo<select aria-label="Tipo de dano" value={damageType} onChange={ev=>setDamageType(ev.target.value as DamageType)}>{DAMAGE_TYPES.map(t=><option key={t} value={t}>{damageNames[t]}</option>)}</select></label></div>
            <div className="cb-three"><button className="cb-damage" disabled={invalidAmount} onClick={()=>send({kind:'damage',id:detail.id,amount:Number(damage),type:damageType})}>Dano</button><button className="cb-secondary" disabled={invalidAmount} onClick={()=>send({kind:'heal',id:detail.id,amount:Number(damage)})}>Cura</button><button className="cb-secondary" disabled={invalidAmount} onClick={()=>send({kind:'temp',id:detail.id,amount:Number(damage)})}>PV temp.</button></div><p className="cb-hint">Insira valores já resolvidos ou use uma rolagem da mesa.</p>
            <div className="cb-two"><button className="cb-secondary" onClick={()=>openDice('damage')}>Rolar dano</button><button className="cb-secondary" onClick={()=>openDice('healing')}>Rolar cura</button></div>
            <div className="cb-roll-apply"><label>Rolagem para {detail.name}<select aria-label="Rolagem para aplicar" value={chosenRoll?.id??''} onChange={ev=>setRollId(ev.target.value)}><option value="">Selecione um resultado</option>{availableRolls.map(r=><option key={r.id} value={r.id}>{PURPOSE_LABELS[r.purpose]} · {r.result.canonical} = {r.result.total} · {ACTORS.find(a=>a.id===r.actorId)?.name??r.actorId}</option>)}</select></label>
            <button className="cb-primary" disabled={!chosenRoll||diceOpen||!!pending} onClick={()=>{setDemo(old=>applyRolledEffect(old,role,ledger,rollId,detail.id,damageType));setHover(null);}}>Confirmar {chosenRoll?.purpose==='healing'?'cura':'dano'} em {detail.name}</button>
            <p className="cb-hint">O mestre confirma após fechar os dados. Cada resultado só pode ser utilizado uma vez, inclusive após desfazer.</p></div>
          </section>}
          <section className="cb-section"><div className="cb-section-title"><h3>Condições</h3><span>{detail.conditions.length}</span></div>
            <div className="cb-conditions">{bloodied(detail)&&!atZero(detail)&&<span className="cb-pill red">Bloodied</span>}{atZero(detail)&&<span className="cb-pill red">0 PV</span>}
            {detail.conditions.map(x=><span className="cb-pill" key={x.id}>{conditionLabel(x.kind)} {x.expiry?'· '+x.expiry.remaining+'t':''}{gm&&<button aria-label={'Remover '+conditionLabel(x.kind)} onClick={()=>send({kind:'removeCondition',id:detail.id,conditionId:x.id})}>×</button>}</span>)}{!detail.conditions.length&&!bloodied(detail)&&<small>Sem condições</small>}</div>
            {gm&&<div className="cb-form"><label>Condição<select aria-label="Condição" value={condition} onChange={ev=>setCondition(ev.target.value)}>{Object.entries(conditionNames).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label><div className="cb-duo"><label>Turnos (0 = manual)<input aria-label="Duração em turnos" type="number" min="0" max="1000" value={duration} onChange={ev=>setDuration(ev.target.value)}/></label><button className="cb-secondary" disabled={invalidDuration} onClick={()=>send({kind:'condition',id:detail.id,condition,duration:Number(duration)})}>Aplicar</button></div></div>}
          </section>
          <section className="cb-section"><h3>Consumíveis</h3>{detail.consumables.length?detail.consumables.map(i=><div className="cb-item" key={i.id}><span className={'cb-item-icon '+(i.effect.kind==='heal'?'potion':'scroll')}>{i.effect.kind==='heal'?'✚':'▤'}</span><div><strong>{i.name}</strong><small>×{i.quantity} · {i.cost==='bonus'?'Bônus':i.cost==='action'?'Ação':i.cost==='reaction'?'Reação':'Livre'}</small></div><button className="cb-secondary" disabled={!i.quantity||disabled||blocked||(!isTurn&&i.cost!=='reaction')||(i.cost!=='none'&&!detail.resources[i.cost])||(!gm&&i.effect.kind==='manual')} onClick={()=>send({kind:'consumable',id:detail.id,item:i.id})}>Usar</button></div>):<p className="cb-empty">Nenhum consumível.</p>}</section>

        </aside>
      </div>
      {bookOpen&&<dialog ref={bookDialog} className="cb-dice-panel gd-shell" aria-label="Grimório do personagem" onCancel={ev=>{ev.preventDefault();setBookOpen(false);}}>
        <div className="cb-dice-header"><div><h2>Grimório de {detail.name}</h2><p>Magias conhecidas · busca Open5e e homebrew</p></div><button className="cb-secondary" onClick={()=>setBookOpen(false)}>Voltar ao combate</button></div>
        {bookNotice&&<p role="status">{bookNotice}</p>}
        <SpellbookPanel key={detail.id} book={books[detail.id]!} level={sheets[detail.id]!.level} gm={gm} canCast={detail.id===turn.id&&canControlTurn&&!pending&&!s.paused&&turn.resources.action>0&&sheets[detail.id]!.spellAbility!==null} targets={e.combatants.filter(c=>c.id!==detail.id).map(c=>({id:c.id,name:c.name}))} onChange={changeBook} onCast={castFromBook} onManual={()=>{setBookOpen(false);openDice();}}/>
      </dialog>}
      {sheetOpen&&<dialog ref={sheetDialog} className="cb-dice-panel gd-shell" aria-label="Ficha mecânica" onCancel={ev=>{ev.preventDefault();setSheetOpen(false);}}>
        <div className="cb-dice-header"><div><h2>Ficha de {detail.name}</h2><p>Atributos, proficiências e testes · dados da mesma mesa.</p></div><button className="cb-secondary" onClick={()=>setSheetOpen(false)}>Voltar ao combate</button></div>
        <SheetPanel sheet={sheets[detail.id]!} name={detail.name} onChange={changeSheet} onCheck={openCheck}/>
        {sheetError&&<p role="alert">{sheetError}</p>}
      </dialog>}
      {diceOpen&&<dialog ref={diceDialog} className="cb-dice-panel gd-shell" aria-label="Dados do combate" onCancel={ev=>{ev.preventDefault();closeDice();}}>
        <div className="cb-dice-header"><div><h2>Dados da mesa</h2><p>Resultados de dano ou cura ficam disponíveis para confirmação do mestre.</p></div><button className="cb-secondary" onClick={closeDice}>{lockedCheck&&!actionRollOpen?"Voltar à ficha":"Voltar ao combate"}</button></div>
        <DiceTray key={profile.id+'-'+diceKey} actorId={profile.id} actorName={profile.name} mode={prefs[profile.id]} onMode={mode=>{const next={...prefs,[profile.id]:mode};setPrefs(next);setPrefsError(!savePreferences(storage(),next));}} onRoll={onRoll} history={rolls} actorNameFor={id=>ACTORS.find(a=>a.id===id)?.name??id} initialPurpose={dicePurpose} lockedContext={lockedCheck} singleUse={actionRollOpen} initialExpression={dicePurpose==='damage'?'2d6':dicePurpose==='healing'?'1d8+2':'1d20+3'}/>
        {prefsError&&<p role="alert">Não foi possível salvar a preferência de dados neste navegador.</p>}
      </dialog>}
      {error&&<div className="cb-error" role="alert">{error}<button onClick={()=>setDemo(old=>({...old,error:null}))} aria-label="Fechar aviso">×</button></div>}
      <footer className="cb-bottom">Prévia com três personagens fictícios · alternância de perspectiva local, sem multiplayer.</footer>
    </main>
  </div>;
}
