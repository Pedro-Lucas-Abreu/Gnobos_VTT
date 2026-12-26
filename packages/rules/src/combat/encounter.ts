// Internal pure domain. Commands here are already authorized and resolved by the caller.
// Never forward a client's requested damage, route cost, ownership or item effect as trusted input.
export const DAMAGE_TYPES = ['acid','bludgeoning','cold','fire','force','lightning','necrotic','piercing','poison','psychic','radiant','slashing','thunder'] as const;
export type DamageType = typeof DAMAGE_TYPES[number];
export type Damage = { type: DamageType; amount: number };
export type Cost = 'action' | 'bonus' | 'reaction';
export type Condition = {
  id: string; kind: string; source: string;
  // Boundaries of the affected creature's own turn, not global round boundaries.
  expiry?: { boundary: 'start' | 'end'; remaining: number }
};
export type Consumable = {
  id: string; name: string; quantity: number;
  cost: Cost | 'none';
  effect: { kind: 'heal'; amount: number } | { kind: 'manual' };
};
export type CombatantInput = {
  id: string; name: string; initiative: number;
  maxHp: number; hp: number; tempHp?: number; speed: number;
  resistance?: DamageType[]; vulnerability?: DamageType[]; immunity?: DamageType[];
  conditionImmunity?: string[];
  consumables?: Consumable[];
};
export type Combatant = Omit<CombatantInput, 'tempHp'|'resistance'|'vulnerability'|'immunity'|'conditionImmunity'|'consumables'> & {
  tempHp: number; resistance: DamageType[]; vulnerability: DamageType[]; immunity: DamageType[];
  conditionImmunity: string[]; consumables: Consumable[];
  conditions: Condition[]; resources: { movement: number; action: number; bonus: number; reaction: number };
};
export type Encounter = { schemaVersion: 1; round: number; turn: number; combatants: Combatant[] };
const MAX = 1_000_000;
function integer(n: number, min = 0, max = MAX): number {
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new Error('Invalid integer');
  return n;
}
function identifier(id: string): string {
  if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(id)) throw new Error('Invalid ID');
  return id;
}
function name(s: string): string {
  if (typeof s !== 'string' || !s.trim() || s.length > 120) throw new Error('Invalid label');
  return s.trim();
}
function unique<T>(xs: readonly T[], limit = 128): T[] {
  if (!Array.isArray(xs) || xs.length > limit || new Set(xs).size !== xs.length) throw new Error('Invalid list');
  return [...xs];
}
function types(xs: DamageType[] = []): DamageType[] {
  const values = unique(xs, DAMAGE_TYPES.length);
  if (values.some(t => !DAMAGE_TYPES.includes(t))) throw new Error('Invalid damage type');
  return values;
}
function item(v: Consumable): Consumable {
  if (!['action','bonus','reaction','none'].includes(v.cost)) throw new Error('Invalid item cost');
  if (v.effect.kind !== 'heal' && v.effect.kind !== 'manual') throw new Error('Invalid item effect');
  return { id: identifier(v.id), name: name(v.name), quantity: integer(v.quantity), cost: v.cost,
    effect: v.effect.kind === 'heal' ? {kind:'heal', amount:integer(v.effect.amount, 1)} : {kind:'manual'} };
}
export function createCombatant(input: CombatantInput): Combatant {
  const maxHp = integer(input.maxHp, 1), speed = integer(input.speed);
  const items = (input.consumables ?? []).map(item);
  unique(items.map(i => i.id));
  return { id: identifier(input.id), name: name(input.name), initiative: integer(input.initiative,-100,100),
    maxHp, hp:integer(input.hp,0,maxHp), tempHp:integer(input.tempHp??0), speed,
    resistance:types(input.resistance), vulnerability:types(input.vulnerability), immunity:types(input.immunity),
    conditionImmunity:unique(input.conditionImmunity??[]).map(identifier), consumables:items,
    conditions:[], resources:{movement:speed,action:1,bonus:1,reaction:1} };
}
export function bloodied(c: Combatant): boolean { return c.hp * 2 <= c.maxHp; }
export function atZero(c: Combatant): boolean { return c.hp === 0; }
export function heal(c: Combatant, amount: number): Combatant {
  return { ...c, hp: Math.min(c.maxHp, c.hp + integer(amount)) };
}
export function grantTempHp(c: Combatant, amount: number): Combatant {
  // Keep the greater pool by default; no stacking. Caller may allow choosing the smaller pool.
  return { ...c, tempHp: Math.max(c.tempHp, integer(amount)) };
}
export type DamageResult = { combatant: Combatant; applied: Damage[]; total: number; absorbed: number; hpLost: number; overflow: number };
export function applyDamage(c: Combatant, entries: readonly Damage[]): DamageResult {
  if (!Array.isArray(entries) || entries.length === 0 || entries.length > 64) throw new Error('Invalid damage batch');
  const sums = new Map<DamageType, number>();
  for (const d of entries) {
    if (!DAMAGE_TYPES.includes(d.type)) throw new Error('Invalid damage type');
    sums.set(d.type, integer((sums.get(d.type)??0) + integer(d.amount)));
  }
  const applied = [...sums].map(([type, amount]) => {
    if (c.immunity.includes(type)) amount = 0;
    else {
      if (c.resistance.includes(type)) amount = Math.floor(amount / 2);
      if (c.vulnerability.includes(type)) amount *= 2;
    }
    return {type,amount};
  });
  const total = applied.reduce((s,d)=>s+d.amount,0);
  const absorbed = Math.min(c.tempHp,total);
  const hpLost = Math.min(c.hp,total-absorbed);
  return { combatant:{...c,tempHp:c.tempHp-absorbed,hp:c.hp-hpLost}, applied, total, absorbed, hpLost, overflow: total-absorbed-hpLost };
}
export function addCondition(c: Combatant, input: Condition): Combatant {
  const id = identifier(input.id), kind = identifier(input.kind);
  if (kind === 'bloodied') throw new Error('Bloodied is derived from HP');
  if (c.conditionImmunity.includes(kind)) return c;
  if (c.conditions.some(x => x.id === id)) throw new Error('Duplicate condition ID');
  if (c.conditions.length >= 128) throw new Error('Too many conditions');
  const source = name(input.source);
  let expiry: Condition['expiry'];
  if (input.expiry) {
    if (!['start','end'].includes(input.expiry.boundary)) throw new Error('Invalid boundary');
    expiry = {boundary:input.expiry.boundary,remaining:integer(input.expiry.remaining,1,1000)};
  }
  return {...c,conditions:[...c.conditions,{id,kind,source,...(expiry ? {expiry} : {})}]};
}
export function removeCondition(c: Combatant,id:string): Combatant {
  return {...c,conditions:c.conditions.filter(x=>x.id!==id)};
}
function tick(c:Combatant,boundary:'start'|'end'):Combatant {
  return {...c,conditions:c.conditions.flatMap(x=>{
    if (x.expiry?.boundary!==boundary) return [x];
    if (x.expiry.remaining===1) return [];
    return [{...x,expiry:{...x.expiry,remaining:x.expiry.remaining-1}}];
  })};
}
export function startEncounter(inputs: readonly CombatantInput[]): Encounter {
  if (inputs.length<1 || inputs.length>128) throw new Error('Invalid encounter size');
  unique(inputs.map(i=>i.id));
  // Stable input order breaks ties; GM supplies the desired tie order.
  const combatants = inputs.map(createCombatant).sort((a,b)=>b.initiative-a.initiative);
  return {schemaVersion:1,round:1,turn:0,combatants};
}
export function active(e:Encounter): Combatant { return e.combatants[e.turn]!; }
export function getCombatant(e:Encounter,id:string): Combatant {
  const c=e.combatants.find(x=>x.id===id);
  if (!c) throw new Error('Unknown combatant');
  return c;
}
export function replaceCombatant(e:Encounter,c:Combatant):Encounter {
  getCombatant(e,c.id);
  return {...e,combatants:e.combatants.map(x=>x.id===c.id?c:x)};
}
export function nextTurn(e:Encounter):Encounter {
  const outgoing=replaceCombatant(e,tick(active(e),'end'));
  const turn=(e.turn+1)%e.combatants.length;
  const next=tick(outgoing.combatants[turn]!,'start');
  return replaceCombatant({...outgoing,turn,round:e.round+(turn===0?1:0)},
    {...next,resources:{movement:next.speed,action:1,bonus:1,reaction:1}});
}
function has(c:Combatant, kinds:readonly string[]):boolean {return c.conditions.some(x=>kinds.includes(x.kind));}
function canAct(c:Combatant):boolean {
  return !atZero(c) && !has(c,['incapacitated','unconscious','paralyzed','stunned','petrified']);
}
export function spend(e:Encounter,id:string,cost:Cost,amount=1):Encounter {
  if (!['action','bonus','reaction'].includes(cost)) throw new Error('Invalid cost');
  const c=getCombatant(e,id);
  if (cost!=='reaction' && active(e).id!==id) throw new Error('Outside turn');
  if (!canAct(c)) throw new Error('Cannot act');
  integer(amount,1);
  if (c.resources[cost]<amount) throw new Error('Resource exhausted');
  return replaceCombatant(e,{...c,resources:{...c.resources,[cost]:c.resources[cost]-amount}});
}
export function spendMovement(e:Encounter,id:string,costUnits:number):Encounter {
  const c=getCombatant(e,id);
  if (active(e).id!==id) throw new Error('Outside turn');
  if (atZero(c) || has(c,['grappled','restrained','unconscious','paralyzed','stunned','petrified'])) throw new Error('Cannot move');
  integer(costUnits,1);
  if (c.resources.movement<costUnits) throw new Error('Insufficient movement');
  return replaceCombatant(e,{...c,resources:{...c.resources,movement:c.resources.movement-costUnits}});
}
export function dash(e:Encounter,id:string,cost:'action'|'bonus'='action'):Encounter {
  const updated=spend(e,id,cost);
  const c=getCombatant(updated,id);
  return replaceCombatant(updated,{...c,resources:{...c.resources,movement:integer(c.resources.movement+c.speed)}});
}
// Manual effect resolution (scroll, ammunition, etc.) belongs to the caller's transaction.
// If the effect cannot be resolved, the caller must not commit the returned state.
export function useConsumable(e:Encounter,actorId:string,itemId:string,targetId=actorId):Encounter {
  const actor=getCombatant(e,actorId), target=getCombatant(e,targetId);
  const supply=actor.consumables.find(i=>i.id===itemId);
  if (!supply || supply.quantity<1) throw new Error('Item unavailable');
  if (!canAct(actor)) throw new Error('Cannot act');
  if (supply.cost==='none' && active(e).id!==actorId) throw new Error('Outside turn');
  const paid=supply.cost==='none'?e:spend(e,actorId,supply.cost);
  const current=getCombatant(paid,actorId);
  let updated=replaceCombatant(paid,{...current,consumables:current.consumables.map(i=>i.id===itemId?{...i,quantity:i.quantity-1}:i)});
  if (supply.effect.kind==='heal') updated=replaceCombatant(updated,heal(getCombatant(updated,target.id),supply.effect.amount));
  return updated;
}
