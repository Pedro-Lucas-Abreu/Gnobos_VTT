// Shared dice rules. No rendering, DOM, or transport. The authoritative caller
// must assign actor identity, authorize visibility and contextual roll requests.
export const SIDES = [4,6,8,10,12,20,100] as const;
export type Sides = typeof SIDES[number];
export type Keep = {kind:'high'|'low';count:number};
export type DieTerm = {kind:'dice';count:number;sides:Sides;keep?:Keep};
export type Modifier = {kind:'modifier';value:number};
export type Term = DieTerm|Modifier;
export type Advantage = 'normal'|'advantage'|'disadvantage';
export type DiceMode = 'instant'|'virtual';
export type Plan = {terms:Term[];canonical:string};
export type DieDetail={term:DieTerm;values:number[];kept:number[];subtotal:number};
export type Resolved={canonical:string;dice:DieDetail[];modifier:number;total:number;floor?:{minimum:number;adjustment:number}};
export const PURPOSES=['free','initiative','attack','damage','healing','skill','save','spell','puzzle'] as const;
export type Purpose=typeof PURPOSES[number];
export const VISIBILITIES=['public','whisper','gm-only'] as const;
export type Visibility=typeof VISIBILITIES[number];
export const MAX_DICE=64;
const MAX_TERMS=12, MAX_MODIFIER=10000, MAX_EXPRESSION=120;
function integer(n:number,min:number,max:number):number {
  if(!Number.isSafeInteger(n)||n<min||n>max)throw new Error('Number outside allowed range');
  return n;
}
function sides(n:number):Sides {
  if(!(SIDES as readonly number[]).includes(n))throw new Error('Unsupported die');
  return n as Sides;
}
function canonical(terms:Term[]):string {
  return terms.map((t,i)=>{
    if(t.kind==='modifier')return (t.value<0?'-':i?'+':'')+Math.abs(t.value);
    return (i?'+':'')+t.count+'d'+t.sides+(t.keep?(t.keep.kind==='high'?'kh':'kl')+t.keep.count:'');
  }).join('');
}
// Grammar permits positive dice terms, signed integer modifiers, and keep-high/low.
// Whitespace is ignored only around operators, not inside numbers or dice tokens.
export function parseExpression(input:string,advantage:Advantage='normal'):Plan {
  if(typeof input!=='string'||!input.trim()||input.length>MAX_EXPRESSION)throw new Error('Invalid expression');
  if(!['normal','advantage','disadvantage'].includes(advantage))throw new Error('Invalid advantage mode');
  const s=input.trim().toLowerCase();
  const terms:Term[]=[];let pos=0,diceCount=0,modifierSum=0;
  while(pos<s.length){
    if(terms.length===MAX_TERMS)throw new Error('Too many terms');
    const piece=s.slice(pos);
    const sign=/^([+-])\s*/.exec(piece);
    if(pos!==0&&!sign)throw new Error('Expected operator');
    const negative=sign?.[1]==='-';
    if(sign)pos+=sign[0].length;
    const body=s.slice(pos);
    const dice=/^(\d*)d(\d+)(?:(kh|kl)(\d+))?(?=\s|[+-]|$)/.exec(body);
    const number=/^\d+(?=\s|[+-]|$)/.exec(body);
    if(dice){
      if(negative)throw new Error('Subtracting dice is not supported');
      const count=integer(dice[1]?Number(dice[1]):1,1,MAX_DICE),die=sides(Number(dice[2]));
      const keep=dice[3]?{kind:(dice[3]==='kh'?'high':'low') as Keep['kind'],count:integer(Number(dice[4]),1,count)}:undefined;
      diceCount+=count;if(diceCount>MAX_DICE)throw new Error('Too many dice');
      terms.push({kind:'dice',count,sides:die,...(keep?{keep}:{})});pos+=dice[0].length;
    }else if(number){
      const value=integer(Number(number[0]),0,MAX_MODIFIER)*(negative?-1:1);
      modifierSum+=Math.abs(value);if(modifierSum>MAX_MODIFIER)throw new Error('Modifier limit exceeded');
      terms.push({kind:'modifier',value});pos+=number[0].length;
    }else throw new Error('Invalid dice expression');
    const whitespace=/^\s*/.exec(s.slice(pos))![0];pos+=whitespace.length;
  }
  if(!diceCount)throw new Error('At least one die is required');
  if(advantage!=='normal'){
    const ds=terms.filter((t):t is DieTerm=>t.kind==='dice');
    if(ds.length!==1||ds[0]!.sides!==20||ds[0]!.count!==1||ds[0]!.keep)throw new Error('Advantage requires one d20 and modifiers');
    const d=ds[0]!;d.count=2;d.keep={kind:advantage==='advantage'?'high':'low',count:1};
  }
  return {terms,canonical:canonical(terms)};
}
export type Uint32Source=()=>number;
const UINT_RANGE=0x100000000;
export function cryptoUint32():number {
  if(!globalThis.crypto?.getRandomValues)throw new Error('Secure randomness unavailable');
  return globalThis.crypto.getRandomValues(new Uint32Array(1))[0]!;
}
// Rejection sampling avoids modulo bias. A broken injected source cannot loop forever.
export function uniformDie(die:Sides,source:Uint32Source=cryptoUint32):number {
  sides(die);
  const limit=Math.floor(UINT_RANGE/die)*die;
  for(let i=0;i<128;i++){
    const value=integer(source(),0,UINT_RANGE-1);
    if(value<limit)return value%die+1;
  }
  throw new Error('Random source failed');
}
export function rollExpression(input:string,advantage:Advantage='normal',source:Uint32Source=cryptoUint32):Resolved {
  const plan=parseExpression(input,advantage);
  const dice:DieDetail[]=[];let modifier=0,total=0;
  for(const term of plan.terms){
    if(term.kind==='modifier'){modifier+=term.value;continue;}
    const values=Array.from({length:term.count},()=>uniformDie(term.sides,source));
    const sorted=values.map((_,i)=>i);
    if(term.keep){
      const cmp=term.keep.kind==='high'?-1:1;
      sorted.sort((a,b)=>cmp*(values[a]!-values[b]!)||a-b);
    }
    const kept=sorted.slice(0,term.keep?.count??term.count).sort((a,b)=>a-b);
    const subtotal=kept.reduce((sum,i)=>sum+values[i]!,0);
    dice.push({term,values,kept,subtotal});total+=subtotal;
  }
  return {canonical:plan.canonical,dice,modifier,total:total+modifier};
}
/** Authoritative sheet features may raise a kept d20 without changing the raw roll. */
export function applyD20Floor(result:Resolved,minimum:number):Resolved{
  integer(minimum,1,20);
  if(minimum===1)return result;
  const die=result.dice[0];
  if(result.dice.length!==1||die?.term.sides!==20||die.kept.length!==1)throw Error("Minimum requires a single kept d20");
  const adjustment=Math.max(0,minimum-die.subtotal);
  return {...result,total:result.total+adjustment,floor:{minimum,adjustment}};
}
export type RollRequest={
  id:string;actorId:string;expression:string;advantage:Advantage;purpose:Purpose;visibility:Visibility;
};
export type RollRecord={id:string;actorId:string;purpose:Purpose;visibility:Visibility;createdAt:number;result:Resolved};
export type Viewer={actorId:string;isGM:boolean};
function id(value:string):string {
  if(typeof value!=='string'||!/^[-_a-zA-Z0-9]{1,96}$/.test(value))throw new Error('Invalid roll identity');
  return value;
}
function normalize(request:RollRequest):{id:string;actorId:string;purpose:Purpose;visibility:Visibility;expression:string}{
  if(!PURPOSES.includes(request.purpose)||!VISIBILITIES.includes(request.visibility))throw new Error('Invalid roll context');
  const p=parseExpression(request.expression,request.advantage);
  return {id:id(request.id),actorId:id(request.actorId),purpose:request.purpose,visibility:request.visibility,expression:p.canonical};
}
export function canView(record:RollRecord,viewer:Viewer):boolean {
  return viewer.isGM||record.visibility==='public'||(record.visibility==='whisper'&&record.actorId===viewer.actorId);
}
// This in-memory ledger is a single-process building block. The server needs a
// persisted transactional unique ID (campaign + actor + request), not instance-per-client.
export class RollLedger {
  #entries=new Map<string,{fingerprint:string;record:RollRecord}>();
  readonly #random:Uint32Source; readonly #clock:()=>number; readonly #cap:number;
  constructor(random:Uint32Source=cryptoUint32,clock:()=>number=Date.now,cap=5000){
    this.#random=random;this.#clock=clock;this.#cap=integer(cap,1,100000);
  }
  resolve(request:RollRequest,minimumDie=1):RollRecord {
    const n=normalize(request);
    const minimum=integer(minimumDie,1,20);
    const fingerprint=JSON.stringify({...n,minimum});
    const existing=this.#entries.get(n.id);
    if(existing){
      if(existing.fingerprint!==fingerprint)throw new Error('Roll ID already used');
      return structuredClone(existing.record);
    }
    if(this.#entries.size>=this.#cap)throw new Error('Roll ledger is full');
    const record:RollRecord={id:n.id,actorId:n.actorId,purpose:n.purpose,visibility:n.visibility,createdAt:integer(this.#clock(),0,Number.MAX_SAFE_INTEGER),result:applyD20Floor(rollExpression(n.expression,'normal',this.#random),minimum)};
    this.#entries.set(n.id,{fingerprint,record});
    return structuredClone(record);
  }
  get(idValue:string,viewer:Viewer):RollRecord|undefined{
    const entry=this.#entries.get(idValue);
    return entry&&canView(entry.record,viewer)?structuredClone(entry.record):undefined;
  }
  history(viewer:Viewer,limit=100):RollRecord[]{
    integer(limit,1,500);
    return [...this.#entries.values()].reverse().filter(e=>canView(e.record,viewer)).slice(0,limit).map(e=>structuredClone(e.record));
  }
}
