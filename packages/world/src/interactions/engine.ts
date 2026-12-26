import type {Condition,PoiScene,PoiState,PublicView,TrustedActor} from "./model.ts";

export function initialPoiState(scene:PoiScene):PoiState {
  return {revision:0,points:scene.points.map(p=>({id:p.id,revealed:p.visibility==="public",open:false,used:false})),inventories:[],flags:[]};
}
function owned(state:PoiState,id:string):readonly string[] {
  return state.inventories.find(i=>i.actorId===id)?.items??[];
}
export function projectPoi(scene:PoiScene,state:PoiState,actorId:string):PublicView {
  return {revision:state.revision,items:[...owned(state,actorId)],points:scene.points.flatMap(p=>{
    const r=state.points.find(r=>r.id===p.id);
    return r?.revealed?[{id:p.id,kind:p.kind,position:{x:p.position.x,y:p.position.y},range:p.range,
      label:p.label,text:p.publicText,open:r.open,used:r.used}]:[];
  })};
}
function check(c:Condition,state:PoiState,actorId:string,answer:string|undefined):boolean {
  switch(c.type){
    case "hasItem":return owned(state,actorId).includes(c.itemId);
    case "flag":return state.flags.includes(c.flagId);
    case "answer":return answer===c.value;
    case "all":return c.conditions.every(v=>check(v,state,actorId,answer));
    case "any":return c.conditions.some(v=>check(v,state,actorId,answer));
  }
}
export type InteractionCommand = Readonly<{poiId:string;expectedRevision:number;answer?:string}>;
export type InteractionResult =
  | Readonly<{ok:true;state:PoiState;messages:readonly string[]}>
  | Readonly<{ok:false;state:PoiState;reason:"stale"|"unavailable"|"condition"|"action"}>;
function fail(state:PoiState,reason:"stale"|"unavailable"|"condition"|"action"):InteractionResult {return {ok:false,state,reason};}
// trusted actor and canonical current state must be supplied by an authoritative adapter.
// A transaction is staged completely before committing. Failed actions never partially mutate state.
// Actions change data only; they don't trigger another point automatically (no event cycles).
export function interact(scene:PoiScene,state:PoiState,actor:TrustedActor,command:InteractionCommand):InteractionResult {
  if(!Number.isSafeInteger(command.expectedRevision)||command.expectedRevision!==state.revision)return fail(state,"stale");
  if(typeof command.poiId!=="string"||command.poiId.length>64||
    (command.answer!==undefined&&(typeof command.answer!=="string"||command.answer.length>128)))return fail(state,"unavailable");
  const p=scene.points.find(p=>p.id===command.poiId),r=state.points.find(r=>r.id===command.poiId);
  if(!p||!r||!r.revealed||r.used&&p.once)return fail(state,"unavailable");
  if(!Number.isSafeInteger(actor.position.x)||!Number.isSafeInteger(actor.position.y)||
    Math.abs(actor.position.x-p.position.x)+Math.abs(actor.position.y-p.position.y)>p.range)return fail(state,"unavailable");
  if(p.condition&&!check(p.condition,state,actor.id,command.answer))return fail(state,"condition");
  const messages:string[]=[],items=[...owned(state,actor.id)],flags=[...state.flags],points=state.points.map(v=>({...v}));
  for(const a of p.actions){
    switch(a.type){
      case "grantItem":if(!items.includes(a.itemId))items.push(a.itemId);break;
      case "consumeItem":{const i=items.indexOf(a.itemId);if(i<0)return fail(state,"action");items.splice(i,1);break;}
      case "setFlag":if(!flags.includes(a.flagId))flags.push(a.flagId);break;
      case "open":case "reveal":{
        const target=points.find(t=>t.id===a.poiId);
        if(!target)return fail(state,"action");
        if(a.type==="open")target.open=true;else target.revealed=true;
        break;
      }
      case "message":messages.push(a.text);break;
    }
  }
  if(p.once)points.find(t=>t.id===p.id)!.used=true;
  const inventories=state.inventories.filter(i=>i.actorId!==actor.id);
  if(items.length)inventories.push({actorId:actor.id,items});
  return {ok:true,state:{revision:state.revision+1,points,inventories,flags},messages};
}
// Separate primitive for GM intervention. Never derive actor.role from request payload.
export function overridePoi(scene:PoiScene,state:PoiState,actor:TrustedActor,poiId:string,operation:"reveal"|"open"|"close"|"reset",expectedRevision:number):InteractionResult {
  if(actor.role!=="gm"||!["reveal","open","close","reset"].includes(operation))return fail(state,"unavailable");
  if(expectedRevision!==state.revision)return fail(state,"stale");
  const p=scene.points.find(p=>p.id===poiId),r=state.points.find(r=>r.id===poiId);
  if(!p||!r||((operation==="open"||operation==="close")&&p.kind!=="door"))return fail(state,"unavailable");
  const updated={...r};
  if(operation==="reveal")updated.revealed=true;
  if(operation==="open")updated.open=true;
  if(operation==="close")updated.open=false;
  // Reset is not allowed for reward-bearing points, to avoid duplication.
  if(operation==="reset"){if(p.actions.some(a=>a.type==="grantItem"))return fail(state,"unavailable");updated.used=false;}
  return {ok:true,state:{...state,revision:state.revision+1,points:state.points.map(v=>v.id===poiId?updated:v)},messages:[]};
}
