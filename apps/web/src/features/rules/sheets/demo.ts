import {newSheet,validateSheet,type Sheet} from '../../../../../../packages/rules/src/sheets/sheet.ts';
import {PLAYER_ID,type Role} from '../combat/demo.ts';

export function initialSheets():Record<string,Sheet>{
 const hero=newSheet('hero'),mage=newSheet('mage'),foe=newSheet('foe');
 return {
   hero:validateSheet({...hero,level:4,abilities:{str:16,dex:12,con:14,int:8,wis:10,cha:10},saves:{...hero.saves,str:true,con:true},skills:{...hero.skills,athletics:1,perception:1},armorClass:16}),
   mage:validateSheet({...mage,level:4,abilities:{str:8,dex:14,con:12,int:16,wis:12,cha:10},saves:{...mage.saves,int:true,wis:true},skills:{...mage.skills,arcana:1,investigation:1},armorClass:12,spellAbility:'int'}),
   foe:validateSheet({...foe,abilities:{str:14,dex:10,con:14,int:6,wis:10,cha:6},armorClass:14})
 };
}
export function updateSheet(sheets:Record<string,Sheet>,role:Role,actorId:string,input:unknown):Record<string,Sheet>{
 if(!Object.hasOwn(sheets,actorId)||role!=='gm'&&actorId!==PLAYER_ID)throw new Error('Ficha não autorizada.');
 const sheet=validateSheet(input);
 if(sheet.actorId!==actorId)throw new Error('Identidade da ficha não corresponde ao personagem.');
 return {...sheets,[actorId]:sheet};
}
