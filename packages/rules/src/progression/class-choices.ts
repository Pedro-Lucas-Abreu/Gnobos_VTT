/** Choices that only one class or subclass asks for. Levels and lists follow the SRD 5.2.1 feature texts. */
import { ABILITY_IDS, ABILITY_NAMES, type AbilityId, type ClassId, type SkillId } from "../../../protocol/src/index.ts";
import { CATALOG, SPELLS, spellNamePt } from "./catalog.ts";
import { shortage, type Option, type Run } from "./choices.ts";
import { listOf, topSlot } from "./derive.ts";
import { existingFeatOption, featOptions } from "./feats.ts";
import { touchedFeatGrants } from "./feat-mechanics.ts";
import { OPTIONS } from "./features-pt.ts";
import {BATTLE_MASTER_MANEUVERS,battleMasterManeuversKnown} from "./reviewed-martials.ts";
import {ARTIFICER_SUBCLASS_TOOLS} from "./artificer.ts";
import {BLOOD_HUNTER_CURSES,BLOOD_HUNTER_RITES,BLOOD_HUNTER_PATRONS,BLOOD_HUNTER_MUTAGENS,BLOOD_HUNTER_MUTAGEN_FORMULAS} from "./blood-hunter.ts";
import { ARTISAN_TOOLS,TOOL_NAMES,LANGUAGE_NAMES,GAMING_SETS } from "./gear-pt.ts";
import { METAMAGIC } from "./options-pt.ts";
import {wildShapeOptions} from "./wild-shape.ts";
import { spellOptions } from "./spells.ts";

const METAMAGIC_KNOWN = Array.from({ length: 20 }, (_, i) => i < 1 ? 0 : i < 9 ? 2 : i < 16 ? 4 : 6);
const FORMS = Array.from({ length: 20 }, (_, i) => i < 1 ? 0 : i < 3 ? 4 : i < 7 ? 6 : 8);
const STUDY: SkillId[] = ["arcana", "history", "investigation", "medicine", "nature", "religion"];
const optionCard = (id: string): Option => ({ id, name: OPTIONS[id]![0], summary: OPTIONS[id]![1] });

export function classChoices(run: Run, before: number) {
  const { classId, level } = run.sheet, table = CATALOG.classes[classId as ClassId], subclass = run.sheet.hero!.subclass;
  const now = (at: number) => before < at && at <= level;
  /** One pick out of a named group, kept for good. */
  const pickOne = (at: number, group: string, title: string, hint = "") => {
    if (level < at || listOf(run.sheet, "options").some(o => o.startsWith(`${group}:`))) return;
    const picked = run.ask({ id: group, title, hint, min: now(at) ? 1 : 0, max: 1, options: Object.keys(OPTIONS).filter(o => o.startsWith(`${group}:`)).map(optionCard) });
    run.add("options", picked);
    return picked[0];
  };
  /** Asked next to the skills when a character is being made. */
  const beside = (ask: () => void) => { const step = run.step; run.step = "skills"; ask(); run.step = step; };
  const expertise = (at: number, count: number, only?: readonly SkillId[]) => {
    if (now(at)) beside(() => run.train(run.ask({ id: `expertise-${classId}-${at}`, title: "Especialização", hint: "Dobre a proficiência em perícias que você já domina.", max: count, options: run.expertiseOptions(only) }), 2));
  };
  const languages = (at: number, count: number) => {
    if (now(at)) beside(() => run.add("languages", run.ask({ id: `languages-${classId}`, title: "Idiomas", max: count,
      options: Object.entries(LANGUAGE_NAMES).map(([id, name]) => ({ id, name, summary: "", ...(run.has("languages", id) ? { locked: "Você já fala" } : {}) })) })));
  };
  const style = (wanted: number, extra?: string) => {
    if (level < 2 && classId !== "fighter") return;
    const missing = wanted - listOf(run.sheet, "styles").length, due = classId === "fighter" || now(2);
    const picked = run.ask({ id: `style-${classId}`, title: "Estilo de luta", hint: before ? "" : "Defesa é a recomendação do SRD para começar.", min: due ? missing : 0, max: missing,
      options: [...featOptions(run, "fighting-style"), ...(extra ? [{ ...optionCard(extra), ...(run.has("styles", extra) ? { locked: "Você já tem este estilo" } : {}) }] : [])] });
    run.add("styles", picked);
    if (extra && picked.includes(extra)) run.fresh.add("bonus-cantrips");
  };
  // Subclass grants are evaluated on the owning class projection.
  const grantTool=(id:string)=>{if(!run.has("tools",id))run.add("tools",[id]);};
  const grantSkill=(id:SkillId)=>{if(!run.sheet.skills[id])run.train([id],1);};
  const savingProficiency=(at:number, preferred:AbilityId, alternatives:readonly AbilityId[])=>{
    if(!now(at))return;
    if(!run.sheet.saves.includes(preferred))run.save([preferred]);
    else run.save(run.ask({id:`subclass-save-${subclass}`,title:"Proficiência em resistência da subclasse",max:1,
      options:alternatives.map(id=>({id,name:ABILITY_NAMES[id],summary:"",...(run.sheet.saves.includes(id)?{locked:"Já é proficiente"}:{})}))}) as AbilityId[]);
  };
  if(subclass==="hb-s-warlock-genie")pickOne(3,"genie-kind","Tipo de gênio");
  if(subclass==="hb-s-barbarian-storm-herald"){
    const original=listOf(run.sheet,"options").find(o=>o.startsWith("storm-aura:"));
    if(!original)pickOne(3,"storm-aura","Ambiente da tempestade");
    else if(before>=3){
      const [next]=run.ask({id:"storm-aura-swap",title:"Trocar ambiente da tempestade",min:0,max:1,options:Object.keys(OPTIONS).filter(o=>o.startsWith("storm-aura:")&&o!==original).map(optionCard)});
      if(next)run.set("options",listOf(run.sheet,"options").map(o=>o===original?next:o));
    }
  }
  if(now(3)){
    if(subclass==="hb-s-bard-swords"){
      const choices=[{id:"bard-style:dueling",name:"Duelo",summary:"+2 de dano com arma corpo a corpo em uma mão e sem outra arma; controle manual."},{id:"two-weapon-fighting",name:"Combate com Duas Armas",summary:"Some o modificador ao ataque adicional; controle manual."}];
      run.add("styles",run.ask({id:"swords-style",title:"Estilo de luta do Colégio das Espadas",max:1,options:choices.map(c=>({...c,...(run.has("styles",c.id)||c.id==="bard-style:dueling"&&(run.has("styles","dueling")||run.has("styles","bh-style:dueling"))?{locked:"Já possui este estilo"}:{})}))}));
    }
    if(subclass==="hb-s-fighter-cavalier"){
      const selected=run.ask({id:"cavalier-proficiency",title:"Treinamento do Cavaleiro",max:1,options:[
        ...run.skillOptions(["animalHandling","history","insight","performance","persuasion"]),
        ...Object.entries(LANGUAGE_NAMES).map(([id,name])=>({id:"lang:"+id,name,summary:"Idioma",...(run.has("languages",id)?{locked:"Já conhece"}:{})}))
      ]});
      for(const id of selected)if(id.startsWith("lang:"))run.add("languages",[id.slice(5)]);else run.train([id],1);
    }
    if(subclass==="hb-s-rogue-mastermind"){
      grantTool("disguise-kit");grantTool("forgery-kit");
      run.add("tools",run.ask({id:"mastermind-game",title:"Jogo do Mentor",max:1,options:GAMING_SETS.map(id=>({id,name:TOOL_NAMES[id]!,summary:"",...(run.has("tools",id)?{locked:"Já é proficiente"}:{})}))}));
      languages(3,2);
    }
    if(subclass==="hb-s-fighter-arcane-archer"){
      const already=["arcana","nature"].filter(id=>!!run.sheet.skills[id as SkillId]).length;
      grantSkill("arcana");grantSkill("nature");
      if(already)run.train(run.ask({id:"arcane-archer-skills",title:"Perícias alternativas do Arqueiro Arcano",max:already,options:run.skillOptions(table.skills.from)}),1);
    }
    if(subclass==="hb-s-rogue-assassin"){grantTool("disguise-kit");grantTool("poisoners-kit");}
    if(subclass==="hb-s-monk-mercy"){grantSkill("insight");grantSkill("medicine");grantTool("herbalism-kit");}
    if(subclass==="hb-s-cleric-forge")grantTool("smiths-tools");
    if(subclass==="hb-s-fighter-rune-knight"){grantTool("smiths-tools");if(!run.has("languages","giant"))run.add("languages",["giant"]);}
    if(subclass==="hb-s-monk-drunken-master"){grantSkill("performance");grantTool("brewers-supplies");}
    if(subclass==="hb-s-rogue-scout"){grantSkill("nature");grantSkill("survival");run.train(["nature","survival"],2);}
    const divineSkill:Partial<Record<string,readonly SkillId[]>>={
      "hb-s-cleric-nature":["animalHandling","nature","survival"],"hb-s-cleric-order":["intimidation","persuasion"],"hb-s-cleric-peace":["insight","performance","persuasion"]
    };
    if(divineSkill[subclass])run.train(run.ask({id:"subclass-divine-skill",title:"Perícia da subclasse",max:1,options:run.skillOptions(divineSkill[subclass])}),1);
    const envoy=subclass==="hb-s-fighter-banneret",samurai=subclass==="hb-s-fighter-samurai";
    if(envoy||samurai){
      const selected=run.ask({id:"subclass-social-proficiency",title:"Treinamento social da subclasse",max:1,options:[
        ...run.skillOptions(envoy?["insight","intimidation","persuasion","performance"]:["history","insight","performance","persuasion"]),
        ...(!envoy?Object.entries(LANGUAGE_NAMES).map(([id,name])=>({id:`lang:${id}`,name,summary:"Idioma",...(run.has("languages",id)?{locked:"Já conhece"}:{})})):[])
      ]});
      for(const id of selected)if(id.startsWith("lang:"))run.add("languages",[id.slice(5)]);else run.train([id],1);
      if(envoy)run.add("languages",run.ask({id:"banneret-language",title:"Idioma do Emissário",max:1,options:Object.entries(LANGUAGE_NAMES).map(([id,name])=>({id,name,summary:"",...(run.has("languages",id)?{locked:"Já conhece"}:{})}))}));
    }
    if(subclass==="hb-s-fighter-battle-master"){
      run.train(run.ask({id:"battle-master-skill",title:"Estudioso da Guerra: perícia",max:1,options:run.skillOptions(table.skills.from)}),1);
      run.add("tools",run.ask({id:"battle-master-tool",title:"Estudioso da Guerra: ferramenta de artesão",max:1,options:ARTISAN_TOOLS.map(id=>({id,name:TOOL_NAMES[id]!,summary:"",...(run.has("tools",id)?{locked:"Já é proficiente"}:{})}))}));
    }
  }
  if(subclass==="hb-s-fighter-battle-master"){
    let have=listOf(run.sheet,"options").filter(id=>id.startsWith("bm-maneuver:"));
    if([7,10,15].some(now)&&have.length){
      const [out]=run.ask({id:"battle-master-maneuver-out",title:"Trocar uma manobra",min:0,max:1,options:have.map(id=>({id,name:BATTLE_MASTER_MANEUVERS.find(m=>`bm-maneuver:${m.id}`===id)?.name??id,summary:""}))});
      if(out){
        const [next]=run.ask({id:"battle-master-maneuver-in",title:"Nova manobra",max:1,options:BATTLE_MASTER_MANEUVERS.map(m=>({...m,id:`bm-maneuver:${m.id}`,...(have.includes(`bm-maneuver:${m.id}`)?{locked:"Já conhece"}:{})}))});
        if(next){run.set("options",listOf(run.sheet,"options").map(id=>id===out?next:id));have=have.map(id=>id===out?next:id);}
      }
    }
    const wanted=battleMasterManeuversKnown(level), due=Math.max(0,wanted-battleMasterManeuversKnown(before));
    if(wanted>have.length)run.add("options",run.ask({id:"battle-master-maneuvers",title:"Manobras do Mestre de Batalha",min:Math.min(due,wanted-have.length),max:wanted-have.length,options:BATTLE_MASTER_MANEUVERS.map(m=>({...m,id:`bm-maneuver:${m.id}`,...(have.includes(`bm-maneuver:${m.id}`)?{locked:"Já conhece"}:{})}))}));
  }
  if(subclass==="hb-s-fighter-samurai")savingProficiency(7,"wis",["int","cha"]);
  if(subclass==="hb-s-ranger-gloom-stalker")savingProficiency(7,"wis",["int","cha"]);
  if(subclass==="hb-s-cleric-knowledge")savingProficiency(6,"int",ABILITY_IDS.filter(id=>id!=="int"));
  switch (classId) {
    case "artificer":
      if(now(3)&&subclass){
        for(const tool of ARTIFICER_SUBCLASS_TOOLS[subclass]??[]){
          if(!run.has("tools",tool))run.add("tools",[tool]);
          else {
            const [replacement]=run.ask({id:`artisan-replacement-${tool}`,title:"Ferramenta adicional de artesão",max:1,options:ARTISAN_TOOLS.map(id=>({id,name:TOOL_NAMES[id]!,summary:"",...(run.has("tools",id)?{locked:"Já é proficiente"}:{})}))});
            if(replacement)run.add("tools",[replacement]);
          }
        }
      }
      break;
    case "blood-hunter": {
      const choose=(prefix:string,title:string,wanted:number,options:readonly {id:string;name:string}[])=>{
        const existing=listOf(run.sheet,"options").filter(o=>o.startsWith(prefix+":"));
        const count=Math.max(0,wanted-existing.length);
        if(count)run.add("options",run.ask({id:prefix,title,max:count,options:options.map(o=>({id:`${prefix}:${o.id}`,name:o.name,summary:"Aplicação manual dos efeitos.",...(existing.includes(`${prefix}:${o.id}`)?{locked:"Já escolhido"}:{})}))}));
      };
      choose("bh-curse","Maldições de sangue",Number(table.resources.blood_curses_known?.[level-1]??0),BLOOD_HUNTER_CURSES.map(([id,name])=>({id,name})));
      choose("bh-rite","Ritos carmesins",Number(table.resources.crimson_rites_known?.[level-1]??0),BLOOD_HUNTER_RITES.filter(r=>r.level<=level));
      if(subclass==="hb-s-blood-hunter-profane-soul")choose("bh-patron","Patrono da Alma Profana",1,BLOOD_HUNTER_PATRONS.map(([id,name])=>({id,name})));
      if(subclass==="hb-s-blood-hunter-mutant")choose("bh-mutagen","Fórmulas mutagênicas",BLOOD_HUNTER_MUTAGEN_FORMULAS[level-1]??0,BLOOD_HUNTER_MUTAGENS.filter(r=>r.level<=level));
      if(now(2)){
        const choices=[{id:"archery",name:"Arquearia",summary:"+2 em ataques com arma à distância."},{id:"bh-style:dueling",name:"Duelo",summary:"Bônus de dano condicional; aplicação manual."},{id:"bh-style:great-weapon-fighting",name:"Combate com Armas Grandes (2022)",summary:"Regra antiga de rerrolagem; aplicação manual."},{id:"two-weapon-fighting",name:"Combate com Duas Armas",summary:"Aplicação manual no ataque adicional."}];
        const [style]=run.ask({id:"style-blood-hunter",title:"Estilo de luta do Caçador de Sangue",max:1,options:choices.map(c=>({...c,...(run.has("styles",c.id)?{locked:"Já possui este estilo"}:{})}))});
        if(style)run.add("styles",[style]);
      }
      break;
    }
    case "barbarian":
      if (now(3)) run.train(run.ask({ id: "primal-knowledge", title: "Conhecimento Primitivo: perícia", max: 1, options: run.skillOptions(table.skills.from) }), 1);
      if (now(20)) { run.raise("str", 4, 25); run.raise("con", 4, 25); }
      break;
    case "bard": {
      if (now(3) && subclass === "college-of-lore") run.train(run.ask({ id: "lore-skills", title: "Colégio do Conhecimento: perícias", max: 3, options: run.skillOptions() }), 1);
      expertise(2, 2); expertise(9, 2);
      const discoveries = () => spellOptions(run, s => s.classes.some(c => ["cleric", "druid", "wizard"].includes(c)), topSlot(run.sheet));
      const extra = listOf(run.sheet, "options").filter(o => o.startsWith("lore-discovery:")).map(o => o.slice("lore-discovery:".length));
      if (before >= 6 && subclass === "college-of-lore" && extra.length) {
        const [out] = run.ask({ id: "discovery-out", title: "Descobertas Mágicas: trocar uma", hint: "Opcional, a cada nível.", min: 0, max: 1, options: extra.map(id => ({ id, name: spellNamePt(id), summary: "" })) });
        const [next] = out ? run.ask({ id: "discovery-in", title: "Descobertas Mágicas: a nova", max: 1, options: discoveries() }) : [];
        if (out && next) {
          const retained = touchedFeatGrants(run.sheet).some(g=>g.spellId===out)||listOf(run.sheet, "options").some(o => (/^(magic-initiate-spell|magic-initiate-cantrip):/.test(o) && o.endsWith(`:${out}`)) || o === `legacy-extra:${out}`);
          for (const list of ["extraCantrips", "extraSpells"] as const) {
            const previous = listOf(run.sheet, list).filter(id => retained || id !== out);
            run.set(list, [...new Set([...previous, ...(!!SPELLS.get(next)!.level === (list === "extraSpells") ? [next] : [])])]);
          }
          run.set("options", listOf(run.sheet, "options").map(o => o === `lore-discovery:${out}` ? `lore-discovery:${next}` : o));
        }
      }
      if (now(6) && subclass === "college-of-lore") {
        const found = run.ask({ id: "discoveries", title: "Descobertas Mágicas", hint: "De clérigo, druida ou mago. Ficam sempre preparadas.", max: 2, options: discoveries() });
        run.add("options", found.map(id => `lore-discovery:${id}`));
        run.add("extraCantrips", found.filter(id => !SPELLS.get(id)!.level && !run.has("extraCantrips", id))); run.add("extraSpells", found.filter(id => SPELLS.get(id)!.level && !run.has("extraSpells", id)));
      }
      break;
    }
    case "cleric":
      if (pickOne(1, "divine-order", "Ordem Divina") === "divine-order:thaumaturge") run.fresh.add("bonus-cantrips");
      pickOne(7, "blessed-strikes", "Golpes Abençoados");
      break;
    case "druid": {
      if (pickOne(1, "primal-order", "Ordem Primitiva") === "primal-order:magician") run.fresh.add("bonus-cantrips");
      pickOne(7, "elemental-fury", "Fúria Elemental");
      const { min, max } = shortage(FORMS, level, before, listOf(run.sheet, "forms").length);
      run.add("forms",run.ask({id:"forms",title:"Formas de Forma Selvagem",hint:"Uma forma pode ser trocada a cada descanso longo.",min,max,
        options:max?wildShapeOptions(level,subclass,listOf(run.sheet,"forms")):[]}));
      break;
    }
    case "fighter":
      if (before) run.swap("styles", "style", "Trocar estilo de luta", "Opcional, a cada nível de guerreiro.", id => existingFeatOption(run, id), () => featOptions(run, "fighting-style"));
      style(1 + Number(subclass === "champion" && level >= 7));
      break;
    case "monk":
      if (now(14)) run.save(ABILITY_IDS);
      if (now(20)) { run.raise("dex", 4, 25); run.raise("wis", 4, 25); }
      break;
    case "paladin": style(1, "blessed-warrior"); break;
    case "ranger":
      if(now(3)&&subclass==="hb-s-ranger-fey-wanderer")run.train(run.ask({id:"fey-wanderer-skill",title:"Perícia do Andarilho Feérico",max:1,options:run.skillOptions(["deception","performance","persuasion"])}),1);
      style(1, "druidic-warrior"); expertise(2, 1); languages(2, 2); expertise(9, 2);
      if (subclass === "hunter") { pickOne(3, "hunters-prey", "Presa do Caçador", "Pode ser trocada em qualquer descanso."); pickOne(7, "defensive-tactics", "Táticas Defensivas", "Pode ser trocada em qualquer descanso."); }
      break;
    case "rogue":
      expertise(1, 2); expertise(6, 2); languages(1, 1);
      if (now(15)) run.save(["wis", "cha"]);
      break;
    case "sorcerer": {
      const option = (id: string): Option => ({ id, name: METAMAGIC[id]![0], summary: METAMAGIC[id]![1] });
      const options = () => Object.keys(METAMAGIC).map(id => ({ ...option(id), ...(run.has("metamagic", id) ? { locked: "Você já tem esta opção" } : {}) }));
      if (before) run.swap("metamagic", "metamagic", "Trocar uma Metamagia", "Opcional, a cada nível.", option, options);
      const { min, max } = shortage(METAMAGIC_KNOWN, level, before, listOf(run.sheet, "metamagic").length);
      run.add("metamagic", run.ask({ id: "metamagic", title: "Metamagia", hint: "Jeitos de moldar suas magias com Pontos de Feitiçaria.", min, max, options: max ? options() : [] }));
      if (subclass === "draconic-sorcery") pickOne(6, "elemental-affinity", "Afinidade Elemental");
      break;
    }
    case "warlock": {
      const arcanum = (spell: number) => spellOptions(run, s => s.level === spell && s.classes.includes("warlock"));
      if (before) run.swap("arcanum", "arcanum", "Trocar um Arcano Místico", "Opcional, por outra magia do mesmo nível.", id => ({ id, name: spellNamePt(id), summary: `Nível ${SPELLS.get(id)!.level}` }), out => arcanum(SPELLS.get(out)!.level));
      for (const [at, spell] of [[11, 6], [13, 7], [15, 8], [17, 9]] as const) {
        if (level < at || listOf(run.sheet, "arcanum").some(id => SPELLS.get(id)!.level === spell)) continue;
        run.add("arcanum", run.ask({ id: `arcanum-${spell}`, title: `Arcano Místico de nível ${spell}`, min: now(at) ? 1 : 0, max: 1, options: arcanum(spell) }));
      }
      break;
    }
    case "wizard": expertise(2, 1, STUDY); break;
  }
}
