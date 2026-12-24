import type {Action,Condition,Poi,PoiScene,Point} from "./model.ts";

const ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;
function object(v:unknown):Record<string,unknown> {
  if(typeof v!=="object"||v===null||Array.isArray(v))throw new Error("Objeto inválido.");
  return v as Record<string,unknown>;
}
function str(v:unknown,max:number,allowEmpty=false):string {
  if(typeof v!=="string"||v.length>max||(!allowEmpty&&!v.trim()))throw new Error("Texto inválido.");
  return v;
}
function id(v:unknown):string {
  if(typeof v!=="string"||!ID.test(v))throw new Error("ID inválido.");
  return v;
}
function integer(v:unknown,min:number,max:number):number {
  if(typeof v!=="number"||!Number.isSafeInteger(v)||v<min||v>max)throw new Error("Número inválido.");
  return v;
}
function bool(v:unknown):boolean {if(typeof v!=="boolean")throw new Error("Booleano inválido.");return v;}
function list(v:unknown,max:number):unknown[] {
  if(!Array.isArray(v)||v.length>max)throw new Error("Lista inválida.");
  return v;
}
function point(v:unknown):Point {const p=object(v);return {x:integer(p.x,0,65535),y:integer(p.y,0,65535)};}
function condition(v:unknown,depth=0,budget={remaining:128}):Condition {
  if(--budget.remaining<0)throw new Error("Condição muito extensa.");
  if(depth>4)throw new Error("Condição muito profunda.");
  const c=object(v);
  switch(c.type){
    case "hasItem":return {type:c.type,itemId:id(c.itemId)};
    case "flag":return {type:c.type,flagId:id(c.flagId)};
    case "answer":return {type:c.type,value:str(c.value,128)};
    case "all":case "any":{
      const children=list(c.conditions,8);
      if(!children.length)throw new Error("Condição composta vazia.");
      return {type:c.type,conditions:children.map(v=>condition(v,depth+1,budget))};
    }
    default:throw new Error("Condição desconhecida.");
  }
}
function action(v:unknown):Action {
  const a=object(v);
  switch(a.type){
    case "grantItem":case "consumeItem":return {type:a.type,itemId:id(a.itemId)};
    case "setFlag":return {type:a.type,flagId:id(a.flagId)};
    case "reveal":case "open":return {type:a.type,poiId:id(a.poiId)};
    case "message":return {type:a.type,text:str(a.text,512)};
    default:throw new Error("Ação desconhecida.");
  }
}
function poi(v:unknown):Poi {
  const p=object(v);
  if(p.kind!=="chest"&&p.kind!=="door"&&p.kind!=="npc"&&p.kind!=="sign"&&p.kind!=="puzzle") throw new Error("Tipo de ponto inválido.");
  if(p.visibility!=="public"&&p.visibility!=="hidden")throw new Error("Visibilidade inválida.");
  return {id:id(p.id),kind:p.kind,position:point(p.position),range:integer(p.range,0,20),visibility:p.visibility,
    label:str(p.label,80),publicText:str(p.publicText,512,true),gmNotes:str(p.gmNotes,4096,true),
    ...(p.condition===undefined?{}:{condition:condition(p.condition)}),actions:list(p.actions,16).map(action),once:bool(p.once)};
}
// Parse a declaration into fresh, explicitly allowlisted fields; never pass raw JSON into a session.
export function validatePoiScene(value:unknown):PoiScene {
  const s=object(value);
  if(s.schemaVersion!==1)throw new Error("Versão de cena POI incompatível.");
  const points=list(s.points,128).map(poi), ids=new Set(points.map(p=>p.id));
  if(ids.size!==points.length)throw new Error("ID de ponto duplicado.");
  for(const p of points)for(const a of p.actions){
    if((a.type==="open"||a.type==="reveal")&&!ids.has(a.poiId))throw new Error("Ponto de destino inexistente.");
    if(a.type==="open"&&points.find(t=>t.id===a.poiId)?.kind!=="door")throw new Error("Somente portas podem ser abertas.");
    // Repeatable item dispensers would create unlimited rewards. Opt in to another model later.
    if(a.type==="grantItem"&&!p.once)throw new Error("Recompensa deve ser de uso único.");
  }
  return {schemaVersion:1,id:id(s.id),points};
}
