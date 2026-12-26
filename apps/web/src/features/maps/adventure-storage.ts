import {restoreAdventure,serializeAdventure,type AdventureV1} from "../../../../../packages/world/src/maps/adventure.ts";

const DB_NAME="gnobos-map-library-v1",STORE="adventures",KEY="local";
type Stored=Readonly<{revision:number;json:string}>;
export type LoadedAdventure={revision:number;adventure:AdventureV1|null};
function openDB():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
   const request=indexedDB.open(DB_NAME,1);
   request.onupgradeneeded=()=>{request.result.createObjectStore(STORE);};
   request.onerror=()=>reject(request.error??new Error("Biblioteca indisponível."));
   request.onblocked=()=>reject(new Error("Feche outras abas do editor e tente novamente."));
   request.onsuccess=()=>resolve(request.result);
 });
}
function readStored(raw:unknown):Stored|null{
 if(raw===undefined)return null;
 if(!raw||typeof raw!=="object")throw new Error("Biblioteca local inválida.");
 const item=raw as Stored;
 if(!Number.isSafeInteger(item.revision)||item.revision<1||typeof item.json!=="string")throw new Error("Biblioteca local inválida.");
 return item;
}
export async function loadAdventure():Promise<LoadedAdventure>{
 const db=await openDB();
 try{return await new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE,"readonly"),request=tx.objectStore(STORE).get(KEY);
   request.onsuccess=()=>{try{const item=readStored(request.result);resolve(item?{revision:item.revision,adventure:restoreAdventure(item.json)}:{revision:0,adventure:null});}catch(e){reject(e);}};
   request.onerror=()=>reject(request.error);
   tx.onabort=()=>reject(tx.error);
 });}finally{db.close();}
}
/** Read and write in one transaction. A stale tab cannot overwrite the other tab. */
export async function storeAdventure(adventure:AdventureV1,expectedRevision:number):Promise<number>{
 const json=serializeAdventure(adventure),db=await openDB();
 try{return await new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE,"readwrite"),store=tx.objectStore(STORE),request=store.get(KEY);let failure:unknown;
   request.onsuccess=()=>{
     try{
       const current=readStored(request.result);
       if((current?.revision??0)!==expectedRevision)throw new Error("Outra aba atualizou a aventura. Exporte esta versão antes de recarregar.");
       store.put({revision:expectedRevision+1,json},KEY);
     }catch(e){failure=e;tx.abort();}
   };
   tx.oncomplete=()=>resolve(expectedRevision+1);
   tx.onabort=()=>reject(failure??tx.error??new Error("Não foi possível salvar a aventura."));
   tx.onerror=()=>{/* abort reports the failure */};
 });}finally{db.close();}
}
