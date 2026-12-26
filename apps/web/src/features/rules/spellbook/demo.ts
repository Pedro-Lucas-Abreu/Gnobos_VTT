import {OFFLINE_SPELLS} from '../../../../../../packages/rules/src/fixtures.ts';
import {emptyBook,learnSpell,validateBook,type Spellbook} from '../../../../../../packages/rules/src/spellbook.ts';
import {PLAYER_ID,type Role} from '../combat/demo.ts';
import type {CacheStorage} from '../../../../../../packages/rules/src/open5e.ts';
export const BOOK_KEY='gnobos-rules:spellbooks:demo:v1';
export function initialBooks():Record<string,Spellbook>{
 const mage=['srd-2014:srd_fire_bolt','srd-2014:srd_light','srd-2014:srd_magic_missile','fixture:spark'].reduce((b,id)=>learnSpell(b,OFFLINE_SPELLS.find(s=>s.id===id)!),emptyBook('mage'));
 return {hero:emptyBook('hero'),mage,foe:emptyBook('foe')};
}
export function readBooks(storage?:CacheStorage):Record<string,Spellbook>{
 const fallback=initialBooks();
 try{
  const raw=storage?.getItem(BOOK_KEY);if(!raw||raw.length>5_000_000)return fallback;
  const parsed=JSON.parse(raw);
  for(const id of Object.keys(fallback)){
   if(!Object.hasOwn(parsed,id))continue;
   const book=validateBook(parsed[id]);
   if(book.actorId===id)fallback[id]=book;
  }
 }catch{return initialBooks();}
 return fallback;
}
export function updateBook(books:Record<string,Spellbook>,role:Role,id:string,book:Spellbook):Record<string,Spellbook>{
 if(!Object.hasOwn(books,id)||role!=='gm'&&id!==PLAYER_ID)throw new Error('Grimório não autorizado.');
 const valid=validateBook(book);if(valid.actorId!==id)throw new Error('Identidade do grimório inválida.');
 // Player may learn/forget a spell, but only GM can add or modify a structured custom effect.
 if(role!=='gm')for(const e of valid.entries){
  if(e.custom&&JSON.stringify(e.custom)!==JSON.stringify(books[id]!.entries.find(x=>x.spell.id===e.spell.id)?.custom))throw new Error('Peça ao mestre para configurar o efeito.');
 }
 return {...books,[id]:valid};
}
export function saveBooks(storage:CacheStorage|undefined,books:Record<string,Spellbook>):boolean{
 try{if(!storage)return false;storage.setItem(BOOK_KEY,JSON.stringify(books));return true;}catch{return false;}
}
