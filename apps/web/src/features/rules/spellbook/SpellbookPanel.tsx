import {useState} from 'react';
import {SpellCatalog,SpellDetail} from '../SpellCatalog.tsx';
import {castProfile,canCustomizeSpell,hasSpell,learnSpell,forgetSpell,configureSpell,type CastProfile,type Spellbook} from '../../../../../../packages/rules/src/spellbook.ts';
import {DAMAGE_TYPES,type DamageType} from '../../../../../../packages/rules/src/combat/encounter.ts';
import {SIDES,type Sides} from '../../../../../../packages/rules/src/dice/roller.ts';
import {ABILITIES,type Ability} from '../../../../../../packages/rules/src/sheets/sheet.ts';
import {filterSpells} from '../../../../../../packages/rules/src/spells.ts';
import {spellPt} from '../../../../../../packages/rules/src/spell-pt.ts';
import './spellbook.css';
const abilityNames={str:'Força',dex:'Destreza',con:'Constituição',int:'Inteligência',wis:'Sabedoria',cha:'Carisma'};
const damageNames:Record<DamageType,string>={acid:'Ácido',bludgeoning:'Contundente',cold:'Frio',fire:'Fogo',force:'Energia',lightning:'Elétrico',necrotic:'Necrótico',piercing:'Perfurante',poison:'Veneno',psychic:'Psíquico',radiant:'Radiante',slashing:'Cortante',thunder:'Trovejante'};
function CustomProfile({initial,onSave}:{initial?:CastProfile;onSave:(p:CastProfile)=>void}){
 const [p,set]=useState<CastProfile>(initial??{kind:'attack',ability:null,success:'none',count:1,sides:6,flat:0,type:'force'});
 return <fieldset className="gb-profile"><legend>Efeito homebrew · alvo único</legend><div className="gb-fields">
  <label>Resolução<select value={p.kind} onChange={e=>set({...p,kind:e.target.value as CastProfile['kind'],ability:e.target.value==='save'?'dex':null,success:'none'})}><option value="attack">Ataque</option><option value="save">Salvamento</option></select></label>
  {p.kind==='save'&&<><label>Atributo<select value={p.ability??'dex'} onChange={e=>set({...p,ability:e.target.value as Ability})}>{ABILITIES.map(a=><option key={a} value={a}>{abilityNames[a]}</option>)}</select></label><label>Sucesso<select value={p.success} onChange={e=>set({...p,success:e.target.value as CastProfile['success']})}><option value="none">Sem dano</option><option value="half">Metade</option></select></label></>}
  <label>Dados<select value={p.count} onChange={e=>set({...p,count:Number(e.target.value)})}>{Array.from({length:32},(_,n)=><option key={n+1}>{n+1}</option>)}</select></label>
  <label>Faces<select value={p.sides} onChange={e=>set({...p,sides:Number(e.target.value) as Sides})}>{SIDES.map(s=><option key={s} value={s}>d{s}</option>)}</select></label>
  <label>Bônus<select value={p.flat} onChange={e=>set({...p,flat:Number(e.target.value)})}>{Array.from({length:41},(_,n)=><option key={n-20}>{n-20}</option>)}</select></label>
  <label>Tipo<select value={p.type} onChange={e=>set({...p,type:e.target.value as DamageType})}>{DAMAGE_TYPES.map(t=><option key={t} value={t}>{damageNames[t]}</option>)}</select></label>
 </div><button className="cb-secondary" onClick={()=>onSave(p)}>Salvar efeito do mestre</button></fieldset>;
}
export function SpellbookPanel({book,level,gm,canCast,targets,onChange,onCast,onManual}:{book:Spellbook;level:number;gm:boolean;canCast:boolean;targets:{id:string;name:string}[];onChange:(b:Spellbook)=>void;onCast:(spellId:string,targetId:string)=>void;onManual:()=>void}){
 const [tab,setTab]=useState<'book'|'catalog'>('book'),[query,setQuery]=useState(''),[selected,setSelected]=useState(''),[target,setTarget]=useState(''),[error,setError]=useState('');
 const found=filterSpells(book.entries.map(e=>e.spell),{query});
 const current=book.entries.find(e=>e.spell.id===(found.find(s=>s.id===selected)??found[0])?.id);
 const profile=current?castProfile(current,level):null;
 const targetId=targets.some(t=>t.id===target)?target:targets[0]?.id??'';
 const change=(fn:()=>Spellbook)=>{try{onChange(fn());setError('');}catch(e){setError(e instanceof Error?e.message:'Grimório inválido.');}};
 return <div className="gb-shell">
  <nav className="gb-tabs" aria-label="Seções do grimório"><button className="cb-secondary" aria-pressed={tab==='book'} onClick={()=>setTab('book')}>Minhas magias ({book.entries.length})</button><button className="cb-secondary" aria-pressed={tab==='catalog'} onClick={()=>setTab('catalog')}>Buscar no catálogo</button></nav>
  {error&&<p role="alert">{error}</p>}
  {tab==='catalog'?<SpellCatalog onPick={s=>{change(()=>learnSpell(book,s));setSelected(s.id);}} isPicked={s=>hasSpell(book,s)}/>:<section className="rules-catalog gb-book">
    <div className="rules-layout"><aside className="rules-side">
      <label>Buscar no grimório<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nome da magia"/></label>
      <div className="rules-list">{found.map(s=><button key={s.id} className="rules-list-item" aria-pressed={current?.spell.id===s.id} onClick={()=>setSelected(s.id)}><span className="rules-level">{s.level||'T'}</span><span><strong>{spellPt(s).name}</strong><small>{s.level?'Nível '+s.level:'Truque'}</small></span></button>)}</div>
      {!found.length&&<p>Nenhuma magia. Use o catálogo para adicionar.</p>}
    </aside><main className="rules-main">{current?<SpellDetail spell={current.spell}>
      <div className="gb-cast">
      {profile?<><strong>Efeito automatizado · {profile.count}d{profile.sides}{profile.flat?((profile.flat>0?'+':'')+profile.flat):''} {damageNames[profile.type]}</strong><label>Alvo<select aria-label="Alvo da magia" value={targetId} onChange={e=>setTarget(e.target.value)}>{targets.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label><button className="rules-primary" disabled={!canCast||!targetId||profile.kind==='save'&&!gm} onClick={()=>onCast(current.spell.id,targetId)}>Preparar conjuração</button>{profile.kind==='save'&&!gm&&<small>O mestre resolve o salvamento do alvo.</small>}</>:<><strong>Resolução manual</strong><small>Magias de nível 1–9, concentração, área e efeitos não revisados exigem adjudicação. Esta opção não gasta espaços de magia.</small><button className="cb-secondary" onClick={onManual}>Abrir dados livres</button></>}
      {gm&&canCustomizeSpell(current.spell)&&<CustomProfile key={current.spell.id} initial={current.custom} onSave={p=>change(()=>configureSpell(book,current.spell.id,p))}/>}
      <button className="rules-text-button" onClick={()=>change(()=>forgetSpell(book,current.spell.id))}>Remover do grimório</button>
      </div>
    </SpellDetail>:<p>Selecione uma magia para consultar seus detalhes.</p>}</main></div>
  </section>}
 </div>;
}
