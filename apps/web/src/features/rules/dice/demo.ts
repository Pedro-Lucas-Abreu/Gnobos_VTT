import {RollLedger,type DiceMode,type RollRequest,type Viewer} from '../../../../../../packages/rules/src/dice/roller.ts';
import type {RollReceipt} from './DiceTray.tsx';
export const ACTORS=[{id:'aren',name:'Aren',label:'Jogador 1',isGM:false},{id:'lyria',name:'Lyria',label:'Jogador 2',isGM:false},{id:'gm',name:'Mestre',label:'Mestre',isGM:true}] as const;
export type Actor=typeof ACTORS[number];
const KEY='gnobos.global-dice.preferences.v1';
export type Preferences=Record<Actor['id'],DiceMode>;
export const defaults:Preferences={aren:'virtual',lyria:'instant',gm:'instant'};
type StorageLike={getItem:(k:string)=>string|null;setItem:(k:string,v:string)=>void};
export function readPreferences(storage:StorageLike|undefined):Preferences {
 try{
   const raw:unknown=JSON.parse(storage?.getItem(KEY)??'null');
   const result={...defaults};
   if(raw&&typeof raw==='object')for(const a of ACTORS){
      const v=(raw as Record<string,unknown>)[a.id];if(v==='instant'||v==='virtual')result[a.id]=v;
   }
   return result;
 }catch{return {...defaults};}
}
export function savePreferences(storage:StorageLike|undefined,value:Preferences):boolean {
 try{if(!storage)return false;storage.setItem(KEY,JSON.stringify(value));return true;}catch{return false;}
}
export function getViewer(actor:Actor):Viewer{return {actorId:actor.id,isGM:actor.isGM};}
export function resolveDemo(ledger:RollLedger,actor:Actor,request:RollRequest):RollReceipt {
 // Overwrite identity from selected fixture. Real caller must use authenticated server identity.
 if(request.actorId!==actor.id)throw new Error('Identidade da rolagem inválida.');
 const record=ledger.resolve({...request,actorId:actor.id});
 return {id:record.id,record:ledger.get(record.id,getViewer(actor))};
}
