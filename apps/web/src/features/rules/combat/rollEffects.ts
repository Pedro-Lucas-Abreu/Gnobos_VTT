// Local fixture orchestration. The caller owns the trusted ledger; do not accept
// a RollRecord or total from a client. CORE must transact ledger + encounter on the server.
import {type RollLedger,type RollRecord} from '../../../../../../packages/rules/src/dice/roller.ts';
import {getCombatant,DAMAGE_TYPES,type DamageType} from '../../../../../../packages/rules/src/combat/encounter.ts';
import {dispatchDemo,type Demo,type Role} from './demo.ts';

export function isApplicableRoll(record:RollRecord,consumed:readonly string[]):boolean {
  return (record.purpose==='damage'||record.purpose==='healing') &&
    Number.isSafeInteger(record.result.total)&&record.result.total>=0&&!consumed.includes(record.id);
}

export function applyRolledEffect(d:Demo,role:Role,ledger:RollLedger,rollId:string,targetId:string,damageType:DamageType):Demo {
  try {
    if(role!=='gm')throw new Error('Somente o mestre pode confirmar o efeito.');
    const record=ledger.get(rollId,{actorId:'gm',isGM:true});
    if(!record)throw new Error('Rolagem não encontrada nesta mesa.');
    if(!isApplicableRoll(record,d.consumedRollIds))throw new Error('Rolagem já utilizada ou incompatível com dano/cura.');
    const target=getCombatant(d.present.encounter,targetId);
    if(record.purpose==='damage'&&!DAMAGE_TYPES.includes(damageType))throw new Error('Tipo de dano inválido.');
    const command=record.purpose==='damage'?
      {kind:'damage' as const,id:target.id,amount:record.result.total,type:damageType}:
      {kind:'heal' as const,id:target.id,amount:record.result.total};
    const next=dispatchDemo(d,role,command);
    if(next.error)return next;
    const log=next.present.log.slice();
    const last=log.at(-1)!;
    // The HP change is visible per existing policy; the originating roll and
    // raw private result never appear in the public combat log.
    log[log.length-1]={gm:last.gm+' · Dados '+record.result.canonical+' ['+record.id+']',
      public:target.name+(record.purpose==='damage'?' recebeu dano.':' teve seus recursos de vida atualizados.')};
    return {...next,consumedRollIds:[...d.consumedRollIds,record.id],present:{...next.present,log}};
  }catch(error){return {...d,error:error instanceof Error?error.message:'Não foi possível aplicar a rolagem.'};}
}
