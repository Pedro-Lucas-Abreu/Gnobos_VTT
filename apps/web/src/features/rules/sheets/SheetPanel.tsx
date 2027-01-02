import {ABILITIES,SKILLS,SKILL_ABILITIES,deriveSheet,deriveCheck,signed,type Ability,type Check,type CheckRoll,type Rank,type Sheet,type Skill} from '../../../../../../packages/rules/src/sheets/sheet.ts';
import './sheets.css';
const ABILITY_NAMES:Record<Ability,string>={str:'Força',dex:'Destreza',con:'Constituição',int:'Inteligência',wis:'Sabedoria',cha:'Carisma'};
const SKILL_NAMES:Record<Skill,string>={acrobatics:'Acrobacia',animalHandling:'Adestrar animais',arcana:'Arcanismo',athletics:'Atletismo',deception:'Enganação',history:'História',insight:'Intuição',intimidation:'Intimidação',investigation:'Investigação',medicine:'Medicina',nature:'Natureza',perception:'Percepção',performance:'Atuação',persuasion:'Persuasão',religion:'Religião',sleightOfHand:'Prestidigitação',stealth:'Furtividade',survival:'Sobrevivência'};
const range=(min:number,max:number)=>Array.from({length:max-min+1},(_,i)=>min+i);
function NumberSelect({label,value,min,max,onChange}:{label:string;value:number;min:number;max:number;onChange:(n:number)=>void}){
 return <label>{label}<select aria-label={label} value={value} onChange={e=>onChange(Number(e.target.value))}>{range(min,max).map(n=><option key={n} value={n}>{n}</option>)}</select></label>;
}
export function SheetPanel({sheet,name,onChange,onCheck}:{sheet:Sheet;name:string;onChange:(s:Sheet)=>void;onCheck:(roll:CheckRoll,label:string)=>void}){
 const d=deriveSheet(sheet);
 const roll=(check:Check,label:string)=>onCheck(deriveCheck(sheet,check),name+' · '+label);
 return <div className="gs-panel">
  <div className="gs-summary">
   <NumberSelect label="Nível" value={sheet.level} min={1} max={20} onChange={level=>onChange({...sheet,level})}/>
   <div className="gs-stat"><span>Proficiência</span><strong>{signed(d.proficiency)}</strong></div>
   <NumberSelect label="Classe de armadura" value={sheet.armorClass} min={0} max={40} onChange={armorClass=>onChange({...sheet,armorClass})}/>
   <button className="gs-roll gs-stat" onClick={()=>roll({kind:'initiative'},'Iniciativa')}><span>Iniciativa</span><strong>{signed(d.initiative)}</strong></button>
   <div className="gs-stat"><span>Percepção passiva</span><strong>{d.passivePerception}</strong></div>
   <NumberSelect label="Bônus adicional de iniciativa" value={sheet.initiativeBonus} min={-20} max={20} onChange={initiativeBonus=>onChange({...sheet,initiativeBonus})}/>
  </div>
  <h3>Atributos e salvamentos</h3>
  <div className="gs-abilities">
   {ABILITIES.map(a=><div key={a} className="gs-ability">
    <NumberSelect label={ABILITY_NAMES[a]} min={1} max={30} value={sheet.abilities[a]} onChange={n=>onChange({...sheet,abilities:{...sheet.abilities,[a]:n}})}/>
    <button className="gs-roll" aria-label={'Rolar '+ABILITY_NAMES[a]} onClick={()=>roll({kind:'ability',ability:a},ABILITY_NAMES[a])}>Teste <strong>{signed(d.modifiers[a])}</strong></button>
    <label className="gs-check"><input type="checkbox" checked={sheet.saves[a]} onChange={e=>onChange({...sheet,saves:{...sheet.saves,[a]:e.target.checked}})}/>Prof. salvamento</label>
    <button className="gs-roll" aria-label={'Salvamento de '+ABILITY_NAMES[a]} onClick={()=>roll({kind:'save',ability:a},'Salvamento de '+ABILITY_NAMES[a])}>Salvar <strong>{signed(d.saves[a])}</strong></button>
   </div>)}
  </div>
  <div className="gs-magic">
   <label>Atributo de conjuração<select aria-label="Atributo de conjuração" value={sheet.spellAbility??''} onChange={e=>onChange({...sheet,spellAbility:e.target.value?e.target.value as Ability:null})}><option value="">Nenhum</option>{ABILITIES.map(a=><option key={a} value={a}>{ABILITY_NAMES[a]}</option>)}</select></label>
   {d.spell&&<><div className="gs-stat"><span>CD magia</span><strong>{d.spell.dc}</strong></div><button className="gs-roll gs-stat" onClick={()=>roll({kind:'spellAttack'},'Ataque mágico')}><span>Ataque mágico</span><strong>{signed(d.spell.attack)}</strong></button></>}
  </div>
  <h3>Perícias</h3>
  <div className="gs-skills">
   {SKILLS.map(k=><div key={k} className="gs-skill">
    <div><strong>{SKILL_NAMES[k]}</strong><small>{ABILITY_NAMES[SKILL_ABILITIES[k]]}</small></div>
    <select aria-label={'Proficiência em '+SKILL_NAMES[k]} value={sheet.skills[k]} onChange={e=>onChange({...sheet,skills:{...sheet.skills,[k]:Number(e.target.value) as Rank}})}><option value={0}>Sem prof.</option><option value={1}>Proficiente</option><option value={2}>Especialista</option></select>
    <button className="gs-roll" aria-label={'Rolar '+SKILL_NAMES[k]} onClick={()=>roll({kind:'skill',skill:k},SKILL_NAMES[k])}>{signed(d.skills[k])} <span aria-hidden="true">↗</span></button>
   </div>)}
  </div>
  <p className="gs-note">CA e bônus adicionais são definidos pela mesa. Vida, movimento, condições e inventário continuam no combate. Testes não alteram a iniciativa ou causam dano automaticamente.</p>
 </div>;
}
