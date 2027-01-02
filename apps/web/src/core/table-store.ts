// Tables this browser belongs to. The token proves who you are; keep it on your own device.
const KEY="gnobos:tables:v1";
export type SavedTable={code:string;token:string;name:string;gm:boolean;used:number};
export function listTables():SavedTable[]{
  try{
    const raw:unknown=JSON.parse(localStorage.getItem(KEY)??"[]");
    if(!Array.isArray(raw))return [];
    return (raw as SavedTable[]).filter(t=>t&&typeof t.code==="string"&&typeof t.token==="string").sort((a,b)=>b.used-a.used);
  }catch{return [];}
}
export function rememberTable(table:SavedTable){
  try{localStorage.setItem(KEY,JSON.stringify([table,...listTables().filter(t=>t.code!==table.code)].slice(0,20)));}
  catch{/* without storage the table cannot be resumed from this browser */}
}
export function newToken():string{
  return Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,"0")).join("");
}
