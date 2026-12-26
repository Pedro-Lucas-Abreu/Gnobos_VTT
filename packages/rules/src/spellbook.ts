// Per-character spell snapshots. Catalog refresh never silently changes a learned spell.
import {validateSpell,normalizeSearch,type Spell} from './spells.ts';
import {DAMAGE_TYPES,type DamageType} from './combat/encounter.ts';
import {SIDES,type Sides} from './dice/roller.ts';
import type {Ability} from './sheets/sheet.ts';
import {ABILITIES} from './sheets/sheet.ts';
export type CastProfile={kind:'attack'|'save';ability:Ability|null;success:'half'|'none';count:number;sides:Sides;flat:number;type:DamageType};
export type BookEntry={spell:Spell;custom?:CastProfile};
export type Spellbook={schemaVersion:1;actorId:string;entries:BookEntry[]};
export const BOOK_LIMIT=150;
const integer=(v:unknown,min:number,max:number):number=>{
 if(typeof v!=='number'||!Number.isSafeInteger(v)||v<min||v>max)throw new Error('Valor de magia inválido.');
 return v;
};
const obj=(v:unknown):Record<string,unknown>=>{
 if(!v||typeof v!=='object'||Array.isArray(v))throw new Error('Grimório inválido.');
 return v as Record<string,unknown>;
};
export function validateCastProfile(value:unknown):CastProfile{
 const p=obj(value);
 if(p.kind!=='attack'&&p.kind!=='save')throw new Error('Tipo de efeito inválido.');
 if(p.kind==='save'&&!ABILITIES.includes(p.ability as Ability))throw new Error('Salvamento inválido.');
 if(p.kind==='attack'&&p.ability!==null)throw new Error('Ataque não usa salvamento.');
 if(p.success!=='half'&&p.success!=='none'||p.kind==='attack'&&p.success!=='none')throw new Error('Resultado de sucesso inválido.');
 if(!SIDES.includes(p.sides as Sides)||!DAMAGE_TYPES.includes(p.type as DamageType))throw new Error('Dados ou tipo de dano inválidos.');
 return {kind:p.kind,ability:p.ability as Ability|null,success:p.success,count:integer(p.count,1,32),sides:p.sides as Sides,flat:integer(p.flat,-20,20),type:p.type as DamageType};
}
export function isSingleActionCantrip(s:Spell):boolean{
 return s.level===0&&!s.concentration&&!s.ritual&&!s.area.trim()&&['1 acao','1 action','action'].includes(normalizeSearch(s.castingTime))&&['instantanea','instantaneous'].includes(normalizeSearch(s.duration));
}
function canCustomize(s:Spell):boolean{return s.source.kind==='homebrew'&&isSingleActionCantrip(s);}
export const canCustomizeSpell=canCustomize;
function sameSpell(a:Spell,b:Spell):boolean{
 if(a.id===b.id)return true;
 if(a.source.kind!=='srd'||b.source.kind!=='srd'||a.edition!==b.edition)return false;
 const names=new Set([a.name,...a.aliases].map(normalizeSearch));
 return [b.name,...b.aliases].some(n=>names.has(normalizeSearch(n)));
}
export function validateBook(input:unknown):Spellbook{
 const b=obj(input);
 if(b.schemaVersion!==1||typeof b.actorId!=='string'||!/^[-_a-zA-Z0-9]{1,96}$/.test(b.actorId)||!Array.isArray(b.entries)||b.entries.length>BOOK_LIMIT)throw new Error('Grimório inválido.');
 const entries:BookEntry[]=[];
 for(const value of b.entries){
  const v=obj(value),spell=validateSpell(v.spell);
  if(entries.some(e=>sameSpell(e.spell,spell)))throw new Error('Magia duplicada.');
  if(v.custom!==undefined&&!canCustomize(spell))throw new Error('Perfil personalizado não habilitado.');
  entries.push({spell,...(v.custom!==undefined?{custom:validateCastProfile(v.custom)}:{})});
 }
 return {schemaVersion:1,actorId:b.actorId,entries};
}
export const emptyBook=(actorId:string)=>validateBook({schemaVersion:1,actorId,entries:[]});
export function hasSpell(book:Spellbook,spell:Spell):boolean{return book.entries.some(e=>sameSpell(e.spell,spell));}
export function learnSpell(book:Spellbook,spell:Spell):Spellbook{
 const valid=validateBook(book),next=validateSpell(spell);
 if(hasSpell(valid,next))return valid;
 return validateBook({...valid,entries:[...valid.entries,{spell:next}]});
}
export function forgetSpell(book:Spellbook,id:string):Spellbook{
 return validateBook({...book,entries:book.entries.filter(e=>e.spell.id!==id)});
}
export function configureSpell(book:Spellbook,id:string,profile:CastProfile):Spellbook{
 if(!book.entries.some(e=>e.spell.id===id))throw new Error('Magia não está no grimório.');
 return validateBook({...book,entries:book.entries.map(e=>e.spell.id===id?{...e,custom:profile}:e)});
}
/** Explicit reviewed profiles only. No inference by parsing description, damage text or upstream fields. */
export function castProfile(entry:BookEntry,level:number):CastProfile|null{
 const s=validateSpell(entry.spell);
 integer(level,1,20);
 if(!isSingleActionCantrip(s))return null;
 if(entry.custom!==undefined&&canCustomize(s))return validateCastProfile(entry.custom);
 const fireBolt=s.source.kind==='srd'&&s.edition==='5e-2014'&&(
  (s.source.provider==='local-snapshot'&&s.id==='srd-2014:srd_fire_bolt')||
  (s.source.provider==='open5e-v2'&&normalizeSearch(s.name)==='fire bolt'));
 if(fireBolt)return {kind:'attack',ability:null,success:'none',count:level>=17?4:level>=11?3:level>=5?2:1,sides:10,flat:0,type:'fire'};
 if(s.source.kind==='fixture'&&s.id==='fixture:spark')return {kind:'attack',ability:null,success:'none',count:1,sides:6,flat:0,type:'fire'};
 return null;
}
