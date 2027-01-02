import {createDemoMap,validateDocument,type MapDocumentV1} from "./document.ts";

export const MAX_SCENES=24;
export const MAX_ADVENTURE_CHARS=48*1024*1024;
export type AdventureScene=Readonly<{id:string;document:MapDocumentV1}>;
export type AdventureV1=Readonly<{schemaVersion:1;title:string;activeSceneId:string;scenes:readonly AdventureScene[]}>;
const record=(v:unknown):Record<string,unknown>=>{
 if(!v||typeof v!=="object"||Array.isArray(v))throw new Error("Aventura inválida.");
 return v as Record<string,unknown>;
};
function id(value:unknown):string{
 if(typeof value!=="string"||!/^[a-zA-Z0-9_-]{1,80}$/.test(value))throw new Error("ID de cena inválido.");
 return value;
}
function title(value:unknown):string{
 if(typeof value!=="string"||!value.trim()||value.length>120)throw new Error("Nome da aventura inválido.");
 return value;
}
export function createAdventure(sceneId:string,document=createDemoMap()):AdventureV1{
 return {schemaVersion:1,title:"Minha aventura",activeSceneId:id(sceneId),scenes:[{id:sceneId,document}]};
}
export function validateAdventure(raw:unknown):AdventureV1{
 const v=record(raw);
 if(v.schemaVersion!==1||!Array.isArray(v.scenes)||v.scenes.length<1||v.scenes.length>MAX_SCENES)throw new Error("A aventura deve conter de 1 a 24 cenas.");
 const ids=new Set<string>(),scenes=v.scenes.map(rawScene=>{
   const s=record(rawScene),key=id(s.id);
   if(ids.has(key))throw new Error("ID de cena duplicado.");
   ids.add(key);
   return {id:key,document:validateDocument(s.document)};
 });
 const activeSceneId=id(v.activeSceneId);
 if(!ids.has(activeSceneId))throw new Error("Cena ativa inválida.");
 return {schemaVersion:1,title:title(v.title),activeSceneId,scenes};
}
export function serializeAdventure(adventure:AdventureV1):string{
 const json=JSON.stringify(validateAdventure(adventure));
 if(json.length>MAX_ADVENTURE_CHARS)throw new Error("Aventura maior que 48 MiB de texto. Exporte ou reduza as imagens.");
 return json;
}
export function restoreAdventure(json:string):AdventureV1{
 if(json.length>MAX_ADVENTURE_CHARS)throw new Error("Arquivo de aventura maior que 48 MiB de texto.");
 return validateAdventure(JSON.parse(json));
}
export function selectScene(adventure:AdventureV1,sceneId:string):AdventureV1{
 if(!adventure.scenes.some(s=>s.id===sceneId))throw new Error("Cena não encontrada.");
 return adventure.activeSceneId===sceneId?adventure:{...adventure,activeSceneId:sceneId};
}
export function updateSceneDocument(adventure:AdventureV1,sceneId:string,document:MapDocumentV1):AdventureV1{
 const current=adventure.scenes.find(s=>s.id===sceneId);
 if(!current||current.document===document)return adventure;
 return {...adventure,scenes:adventure.scenes.map(s=>s.id===sceneId?{...s,document}:s)};
}
export function addScene(adventure:AdventureV1,sceneId:string,document:MapDocumentV1):AdventureV1{
 id(sceneId);
 if(adventure.scenes.length>=MAX_SCENES)throw new Error("Limite de 24 cenas por aventura.");
 if(adventure.scenes.some(s=>s.id===sceneId))throw new Error("ID de cena duplicado.");
 return {...adventure,activeSceneId:sceneId,scenes:[...adventure.scenes,{id:sceneId,document}]};
}
export function duplicateScene(adventure:AdventureV1,sourceId:string,sceneId:string):AdventureV1{
 const source=adventure.scenes.find(s=>s.id===sourceId);
 if(!source)throw new Error("Cena não encontrada.");
 // Map document is immutable; clone validates and isolates nested structures from external mutation.
 const doc=validateDocument({...source.document,id:sceneId,title:(source.document.title.slice(0,111)+" (cópia)").slice(0,120)});
 return addScene(adventure,sceneId,doc);
}
export function deleteScene(adventure:AdventureV1,sceneId:string):AdventureV1{
 const index=adventure.scenes.findIndex(s=>s.id===sceneId);
 if(index<0)throw new Error("Cena não encontrada.");
 if(adventure.scenes.length===1)throw new Error("Mantenha pelo menos uma cena.");
 const scenes=adventure.scenes.filter(s=>s.id!==sceneId);
 return {...adventure,scenes,activeSceneId:adventure.activeSceneId===sceneId?scenes[Math.min(index,scenes.length-1)]!.id:adventure.activeSceneId};
}
