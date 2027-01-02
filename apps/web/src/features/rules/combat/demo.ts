// Fixture for the standalone combat panel; not a network protocol or permission model.
import { findPath } from '../../../../../../packages/world/src/navigation.ts';
import { makeGrid, paint, WALL, type Cell } from '../../../../../../packages/world/src/terrain.ts';
import {
  active, addCondition, applyDamage, dash, getCombatant, grantTempHp, heal, nextTurn,
  removeCondition, replaceCombatant, spend, spendMovement, startEncounter, useConsumable,
  type Encounter, type Cost, type DamageType, type CombatantInput
} from '../../../../../../packages/rules/src/combat/encounter.ts';
export const PLAYER_ID='hero';
export const TILE_FEET=5;
const layout=[
  '############',
  '#..........#',
  '#....#.....#',
  '#....#.....#',
  '#..........#',
  '#..........#',
  '#....###...#',
  '#..........#',
  '############'
];
export const BOARD=paint(makeGrid(layout[0]!.length,layout.length),layout.flatMap((r,y)=>[...r].flatMap((t,x)=>t==='#'?[{x,y}]:[])),WALL);
export const PORTRAITS:Record<string,{color:string;hair:string;role:string;side:'ally'|'enemy'}>={
  hero:{color:'#497e72',hair:'#85593e',role:'Guerreiro',side:'ally'},
  mage:{color:'#7460a7',hair:'#d4bd90',role:'Maga',side:'ally'},
  foe:{color:'#9b5149',hair:'#647b49',role:'Adversário',side:'enemy'}
};
export function initialEncounter():Encounter {
  const actors:CombatantInput[]=[
    {id:'hero',name:'Aren',initiative:18,hp:22,maxHp:28,tempHp:3,speed:30,consumables:[
      {id:'potion',name:'Poção de cura',quantity:2,cost:'bonus',effect:{kind:'heal',amount:7}},
      {id:'scroll',name:'Pergaminho',quantity:1,cost:'action',effect:{kind:'manual'}}]},
    {id:'foe',name:'Sentinela',initiative:14,hp:24,maxHp:24,speed:25,resistance:['fire'],vulnerability:['cold'],immunity:['poison'],conditionImmunity:['poisoned']},
    {id:'mage',name:'Lyria',initiative:11,hp:16,maxHp:16,speed:30,consumables:[
      {id:'potion',name:'Poção de cura',quantity:1,cost:'bonus',effect:{kind:'heal',amount:7}}]}
  ];
  return startEncounter(actors);
}
export type Role='gm'|'player';
export type LogEntry={gm:string;public:string};
export type Snapshot={encounter:Encounter;positions:Record<string,Cell>;paused:boolean;log:LogEntry[]};
export type Demo={present:Snapshot;history:Snapshot[];consumedRollIds:string[];error:string|null};
export type Command=
 | {kind:'move';to:Cell}
 | {kind:'spend';id:string;cost:Cost}
 | {kind:'dash';id:string}
 | {kind:'damage';id:string;amount:number;type:DamageType}
 | {kind:'heal'|'temp';id:string;amount:number}
 | {kind:'condition';id:string;condition:string;duration:number}
 | {kind:'removeCondition';id:string;conditionId:string}
 | {kind:'consumable';id:string;item:string}
 | {kind:'next'|'pause'|'undo'|'reset'};
export function initialDemo():Demo {
  return {present:{encounter:initialEncounter(),positions:{hero:{x:3,y:4},mage:{x:2,y:5},foe:{x:8,y:4}},paused:false,
    log:[{gm:'Combate iniciado. Aren tem a iniciativa.',public:'Combate iniciado.'}]},history:[],consumedRollIds:[],error:null};
}
const same=(a:Cell,b:Cell)=>a.x===b.x&&a.y===b.y;
export type Route={cells:Cell[];cost:number;affordable:boolean};
export function movementRoute(s:Snapshot, to:Cell):Route|undefined {
  const actor=active(s.encounter), start=s.positions[actor.id];
  if (!start || same(start,to)) return;
  const occupied=Object.entries(s.positions).filter(([id])=>id!==actor.id).map(([,cell])=>cell);
  const grid=paint(BOARD,occupied,WALL);
  const cells=findPath(grid,start,to);
  if (!cells) return;
  const cost=cells.length*TILE_FEET;
  let affordable=true;
  try { spendMovement(s.encounter,actor.id,cost); } catch { affordable=false; }
  return {cells,cost,affordable};
}
export const conditionNames:Record<string,string>={poisoned:'Envenenado',prone:'Caído',grappled:'Agarrado',restrained:'Impedido',stunned:'Atordoado',unconscious:'Inconsciente',blinded:'Cego',deafened:'Surdo',frightened:'Amedrontado',charmed:'Enfeitiçado',incapacitated:'Incapacitado',paralyzed:'Paralisado',petrified:'Petrificado',invisible:'Invisível'};
export const conditionLabel=(kind:string)=>conditionNames[kind]??kind;
const COST_LABELS={action:'ação',bonus:'ação bônus',reaction:'reação'};
const translateError=(error:unknown)=>(({
  'Outside turn':'Ainda não é o turno deste personagem.',
  'Cannot act':'O personagem está impedido de agir.',
  'Cannot move':'O personagem está impedido de se mover.',
  'Resource exhausted':'Este recurso já foi gasto.',
  'Insufficient movement':'Movimento insuficiente para esse trajeto.',
  'Item unavailable':'Consumível esgotado.',
  'Invalid integer':'Informe um número inteiro válido (sem valores negativos).',
  'Invalid damage batch':'Dano inválido.'
} as Record<string,string>)[error instanceof Error?error.message:'']??(error instanceof Error?error.message:'Operação inválida.'));
export function dispatchDemo(d:Demo, role:Role, cmd:Command):Demo {
  try {
    const s=d.present,e=s.encounter,gm=role==='gm',actor=active(e);
    const assertGM=()=>{if(!gm)throw new Error('Somente o mestre pode realizar esta operação.');};
    const assertOwner=(id:string)=>{if(!gm&&id!==PLAYER_ID)throw new Error('Você só controla seu personagem.');};
    if(cmd.kind==='undo'){assertGM();const previous=d.history.at(-1);return previous?{...d,present:previous,history:d.history.slice(0,-1),error:null}:d;}
    if(cmd.kind==='reset'){assertGM();return {...initialDemo(),consumedRollIds:d.consumedRollIds};}
    if(s.paused&&!gm)throw new Error('O mestre pausou o combate.');
    if(s.paused&&['move','spend','dash','consumable','next'].includes(cmd.kind))throw new Error('Retome o combate antes de agir.');
    let encounter=e,positions=s.positions,paused=s.paused,gmText='',publicText='';
    const who=(id:string)=>getCombatant(e,id).name;
    switch(cmd.kind){
      case 'pause':assertGM();paused=!paused;gmText=publicText=paused?'Combate pausado.':'Combate retomado.';break;
      case 'next':assertOwner(actor.id);encounter=nextTurn(e);gmText=publicText='Rodada '+encounter.round+' · turno de '+active(encounter).name+'.';break;
      case 'move':{
        assertOwner(actor.id);
        const route=movementRoute(s,cmd.to);
        if(!route)throw new Error('Destino bloqueado, ocupado ou sem caminho.');
        encounter=spendMovement(e,actor.id,route.cost);
        positions={...s.positions,[actor.id]:{...cmd.to}};
        gmText=publicText=actor.name+' percorreu '+route.cost+' pés.';break;
      }
      case 'spend':assertOwner(cmd.id);encounter=spend(e,cmd.id,cmd.cost);gmText=publicText=who(cmd.id)+' gastou '+COST_LABELS[cmd.cost]+'.';break;
      case 'dash':assertOwner(cmd.id);encounter=dash(e,cmd.id);gmText=publicText=who(cmd.id)+' usou Disparada.';break;
      case 'damage':{
        assertGM();const r=applyDamage(getCombatant(e,cmd.id),[{type:cmd.type,amount:cmd.amount}]);encounter=replaceCombatant(e,r.combatant);
        gmText=who(cmd.id)+' · '+cmd.amount+' → '+r.total+' de dano ('+r.absorbed+' temporário, '+r.hpLost+' PV).';
        publicText=cmd.id===PLAYER_ID?gmText:who(cmd.id)+' recebeu dano.';break;
      }
      case 'heal':case 'temp':{
        assertGM();const old=getCombatant(e,cmd.id),c=cmd.kind==='heal'?heal(old,cmd.amount):grantTempHp(old,cmd.amount);
        encounter=replaceCombatant(e,c);gmText=who(cmd.id)+(cmd.kind==='heal'?' recuperou '+(c.hp-old.hp)+' PV.':' possui '+c.tempHp+' PV temporários.');
        publicText=cmd.id===PLAYER_ID?gmText:who(cmd.id)+' teve seus recursos de vida atualizados.';break;
      }
      case 'condition':{
        assertGM();const old=getCombatant(e,cmd.id);let serial=0;while(old.conditions.some(x=>x.id===cmd.condition+'-'+serial))serial++;const id=cmd.condition+'-'+serial;
        const c=addCondition(old,{id,kind:cmd.condition,source:'Mestre',...(cmd.duration>0?{expiry:{boundary:'end' as const,remaining:cmd.duration}}:{})});
        encounter=replaceCombatant(e,c);gmText=c===old?who(cmd.id)+' é imune a '+conditionLabel(cmd.condition)+'.':who(cmd.id)+' recebeu condição '+conditionLabel(cmd.condition)+'.';
        publicText=who(cmd.id)+' teve condições atualizadas.';break;
      }
      case 'removeCondition':assertGM();encounter=replaceCombatant(e,removeCondition(getCombatant(e,cmd.id),cmd.conditionId));gmText=publicText=who(cmd.id)+' teve uma condição removida.';break;
      case 'consumable':{
        assertOwner(cmd.id);const item=getCombatant(e,cmd.id).consumables.find(i=>i.id===cmd.item);
        if(item?.effect.kind==='manual'&&!gm)throw new Error('Peça ao mestre para resolver este item.');
        encounter=useConsumable(e,cmd.id,cmd.item);
        gmText=who(cmd.id)+' usou '+item?.name+(item?.effect.kind==='manual'?' (resolução manual).':'.');
        publicText=cmd.id===PLAYER_ID?gmText:who(cmd.id)+' usou um consumível.';break;
      }
    }
    return {...d,present:{encounter,positions,paused,log:[...s.log,{gm:gmText,public:publicText}].slice(-100)},history:[...d.history,s].slice(-40),error:null};
  }catch(error){return {...d,error:translateError(error)};}
}
