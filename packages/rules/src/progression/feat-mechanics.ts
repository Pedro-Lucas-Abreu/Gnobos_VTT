/** The licensed talent catalogue and its implemented rules are separate. A description is not an effect. */
import { ABILITY_IDS, type AbilityId, type DamageKind, type Sheet, type SkillId } from "../../../protocol/src/index.ts";
import { SPELLS, type SpellRef } from "./catalog.ts";

type Status = "automatic" | "partial" | "manual";
export type FeatAutomation = Readonly<{ status: Status; label: string; detail: string }>;
const LABEL: Record<Status, string> = { automatic: "Automático", partial: "Parcialmente automático", manual: "Aplicação manual" };
const automation = (status: Status, detail: string): FeatAutomation => ({ status, label: LABEL[status], detail });

export const FEAT_AUTOMATION: Readonly<Record<string, FeatAutomation>> = {
  "tough": automation("automatic","A ficha e o combate recalculam os PV máximos por nível total."),
  "resilient": automation("automatic","Aplica o ponto e a proficiência de resistência escolhidos; a rolagem usa o novo modificador."),
  "skill-expert": automation("automatic","A escolha de atributo, proficiência e especialização altera todas as rolagens aplicáveis."),
  "speedy": automation("partial","A ficha e o combate recalculam o deslocamento. Terreno difícil durante Disparada e ataques de oportunidade são conferidos pela mesa."),
  "hb-f-war-caster": automation("partial","Aplica o ponto escolhido em atributo mental (até 20). Vantagem em testes de resistência de concentração validados pelo servidor; componentes somáticos e magia em ataque de oportunidade dependem da mesa. Registros manuais antigos exigem conferência."),
  "hb-f-fey-touched": automation("partial","Aplica o ponto escolhido (até 20) e registra as duas magias sempre preparadas, com um uso gratuito independente por magia por descanso longo. Efeitos narrativos são conferidos pela mesa; registros manuais antigos não recebem magias retroativas."),
  "hb-f-shadow-touched": automation("partial","Aplica o ponto escolhido (até 20) e registra as duas magias sempre preparadas, com um uso gratuito independente por magia por descanso longo. Efeitos narrativos são conferidos pela mesa; registros manuais antigos não recebem magias retroativas."),
  "hb-f-great-weapon-master": automation("partial","Aplica +1 em Força (até 20) e soma o bônus de proficiência ao dano de um acerto com arma Pesada na ação de Ataque do turno próprio. Ataque bônus após crítico ou derrubar alvo depende da mesa."),
  "hb-f-observant": automation("partial","Registra +1 no atributo escolhido e proficiência ou especialização na perícia. Busca como ação bônus continua manual."),
  "hb-f-keen-mind": automation("partial","Registra +1 em Inteligência e proficiência ou especialização na perícia de conhecimento. Estudo como ação bônus continua manual."),
  "hb-f-athlete": automation("partial","Registra +1 no atributo escolhido. Escalada, levantar-se e saltos continuam manuais."),
  "hb-f-actor": automation("partial","Registra +1 em Carisma. Vantagem apenas em interpretação de identidade disfarçada; imitação de sons e sua CD continuam manuais."),
  "hb-f-durable": automation("partial","Registra +1 em Constituição e recalcula modificador, resistências e PV. Vantagem nos testes de morte e ação bônus de recuperação precisam ser controladas pela mesa."),
  "hb-f-mage-slayer": automation("partial","Registra +1 no atributo escolhido. Desvantagem para manter a concentração de alvo atingido e sucesso automático em resistência mental escolhida dependem da mesa."),
  "boon-of-skill": automation("automatic","Aplica o atributo e as proficiências de perícias, preservando especializações existentes."),
  "alert": automation("partial", "A proficiência entra na iniciativa; a troca de posição com um aliado fica a critério da mesa."),
  "magic-initiate": automation("partial", "Escolhas de lista, atributo e magias ficam na ficha. A troca ao subir de nível e o uso gratuito por descanso longo são controlados para origens registradas; fichas antigas precisam de conferência. Efeitos narrativos das magias são manuais."),
  "savage-attacker": automation("partial", "O primeiro acerto com arma de cada turno pode aproveitar a melhor de duas rolagens no combate; usos fora desse fluxo precisam de controle da mesa."),
  "skilled": automation("automatic", "As três proficiências escolhidas são somadas à ficha."),
  "ability-score-improvement": automation("automatic", "Aplica os pontos aos atributos e respeita o limite de 20."),
  "grappler": automation("partial", "Aplica +1 ao atributo; agarrar, vantagem e movimento dependem da situação e da mesa."),
  "archery": automation("automatic", "O ataque com arma à distância recebe +2 no combate."),
  "defense": automation("automatic", "A CA calculada recebe +1 quando há armadura vestida (escudo sozinho não conta)."),
  "great-weapon-fighting": automation("partial", "No ataque principal elegível, dados de dano 1 ou 2 contam como 3. O uso real de armas versáteis com duas mãos deve ser conferido."),
  "two-weapon-fighting": automation("manual", "A mesa identifica o ataque extra com arma leve e aplica seu modificador, sem somá-lo duas vezes."),
  "boon-of-combat-prowess": automation("partial", "Aplica +1 ao atributo (até 30). Converter um erro em acerto fica a critério da mesa."),
  "boon-of-dimensional-travel": automation("partial", "Aplica +1 ao atributo (até 30). Escolha de teleportar e destino ficam a critério da mesa."),
  "boon-of-fate": automation("partial", "Aplica +1 ao atributo (até 30). O ajuste de 2d4 e seu limite de uso são manuais."),
  "boon-of-irresistible-offense": automation("partial", "Aplica +1 ao atributo (até 30), ignora resistência a dano físico no ataque com arma e registra o atributo para o dano adicional no 20 natural. Outros tipos de ataque exigem conferência."),
  "boon-of-spell-recall": automation("partial", "Aplica +1 ao atributo mental escolhido (até 30). Ao conjurar pela ficha ou no combate, rola 1d4 para tentar conservar o espaço de nível 1 a 4. Usos fora desse fluxo precisam de conferência."),
  "boon-of-the-night-spirit": automation("partial", "Aplica +1 ao atributo (até 30). Invisibilidade e resistências dependem da iluminação e são manuais."),
  "boon-of-truesight": automation("partial", "Aplica +1 ao atributo (até 30). A mesa controla o benefício de visão verdadeira (18 m / 60 pés)."),
};
export function featAutomation(id: string): FeatAutomation {
  return FEAT_AUTOMATION[id] ?? automation("manual", "Sem efeito automático registrado; consulte as regras da mesa.");
}

export const PHYSICAL_DAMAGE: readonly DamageKind[] = ["bludgeoning", "piercing", "slashing"];
export const BOON_ABILITY_PREFIX = "boon-of-irresistible-offense:ability:";
export const featIsOwned = (sheet: Sheet, id: string) =>
  !!sheet.hero?.lists.feats?.includes(id) || !!sheet.hero?.lists.styles?.includes(id);

/** Read the chosen attribute, never guess it on a legacy sheet missing the record. */
export function irresistibleOffenseAbility(sheet: Sheet): AbilityId | undefined {
  if (!featIsOwned(sheet, "boon-of-irresistible-offense")) return;
  return ABILITY_IDS.find(id => sheet.hero?.lists.options?.includes(BOON_ABILITY_PREFIX + id));
}
export function featModifiers(sheet: Sheet) {
  const ability = irresistibleOffenseAbility(sheet);
  return {
    savageAttacker: featIsOwned(sheet, "savage-attacker"),
    ignoreResistance: featIsOwned(sheet, "boon-of-irresistible-offense") ? PHYSICAL_DAMAGE : [],
    naturalTwentyDamage: ability ? sheet.abilities[ability] : 0,
    truesightFeet: featIsOwned(sheet, "boon-of-truesight") ? 60 : 0,
  };
}

/** New-format Magic Initiate ownership; older records without spell ids are
 * deliberately not guessed, because they may be indistinguishable from class grants. */
export type MagicInitiateGrant = Readonly<{ list: "cleric" | "druid" | "wizard"; spellId: string; level: 0 | 1; ability: "int" | "wis" | "cha"; freeUseKey?: string }>;
export function magicInitiateGrants(sheet: Sheet): readonly MagicInitiateGrant[] {
  if (!featIsOwned(sheet, "magic-initiate")) return [];
  const options = sheet.hero?.lists.options ?? [];
  const found: MagicInitiateGrant[] = [];
  for (const list of ["cleric", "druid", "wizard"] as const) {
    if (!options.includes(`magic-initiate:${list}`)) continue;
    const ability = (["int", "wis", "cha"] as const).find(a => options.includes(`magic-initiate-${list}:${a}`));
    if (!ability) continue;
    for (const [kind, level] of [["cantrip", 0], ["spell", 1]] as const) {
      const prefix = `magic-initiate-${kind}:${list}:`;
      for (const id of new Set(options.filter(o => o.startsWith(prefix)).map(o => o.slice(prefix.length)))) {
        const spell = SPELLS.get(id);
        if (spell?.level === level && spell.classes.includes(list))
          found.push({ list, spellId: id, level, ability, ...(level === 1 ? { freeUseKey: `magic-initiate:${list}` } : {}) });
      }
    }
  }
  return found;
}


/** These feats previously existed as manual metadata with exactly these IDs.
 * Never infer past choices or reapply a historical ability increase. */
export const WAR_CASTER_FEAT = "hb-f-war-caster";
export const FEY_TOUCHED_FEAT = "hb-f-fey-touched";
export const SHADOW_TOUCHED_FEAT = "hb-f-shadow-touched";
export const GREAT_WEAPON_MASTER_FEAT = "hb-f-great-weapon-master";
export const OBSERVANT_FEAT = "hb-f-observant";
export const KEEN_MIND_FEAT = "hb-f-keen-mind";
export const SKILL_FEAT_RULES = {
  [OBSERVANT_FEAT]: {abilities:["int","wis"],skills:["insight","investigation","perception"]},
  [KEEN_MIND_FEAT]: {abilities:["int"],skills:["arcana","history","investigation","nature","religion"]},
} as const satisfies Readonly<Record<string,{abilities:readonly AbilityId[];skills:readonly SkillId[]}>>;
export type SkillFeatId = keyof typeof SKILL_FEAT_RULES;
export const isSkillFeat = (id:string):id is SkillFeatId => Object.hasOwn(SKILL_FEAT_RULES,id);
export const ATTRIBUTE_FEAT_RULES = {
  "hb-f-athlete": {abilities:["str","dex"]},
  "hb-f-actor": {abilities:["cha"]},
  "hb-f-durable": {abilities:["con"]},
  "hb-f-mage-slayer": {abilities:["str","dex"]},
} as const satisfies Readonly<Record<string,{abilities:readonly AbilityId[]}>>;
export type AttributeFeatId = keyof typeof ATTRIBUTE_FEAT_RULES;
export const isAttributeFeat = (id:string):id is AttributeFeatId => Object.hasOwn(ATTRIBUTE_FEAT_RULES,id);
export const MENTAL_ABILITIES = ["int","wis","cha"] as const;
type MentalAbility = (typeof MENTAL_ABILITIES)[number];
export const TOUCHED_RULES = {
  [FEY_TOUCHED_FEAT]:{fixed:"misty-step",schools:["divination","enchantment"],label:"Tocado pelas Fadas"},
  [SHADOW_TOUCHED_FEAT]:{fixed:"invisibility",schools:["illusion","necromancy"],label:"Tocado pelas Sombras"},
} as const;
export type TouchedFeatId = keyof typeof TOUCHED_RULES;
export const isTouchedFeat = (id:string):id is TouchedFeatId => Object.hasOwn(TOUCHED_RULES,id);
export const touchedSpellEligible = (id:TouchedFeatId, spell:SpellRef) => spell.level===1 && (TOUCHED_RULES[id].schools as readonly string[]).includes(spell.school);
export const reviewedFeatAbilityRecord = (id:string, ability:AbilityId) => `reviewed:${id}:ability:${ability}`;
export const touchedFeatSpellRecord = (id:TouchedFeatId, spellId:string) => `reviewed:${id}:spell:${spellId}`;

/** Requires the actual acquisition record; a legacy manual feat by name/ID alone
 * does not prove a choice or an automatically applied benefit. */
function reviewedFeatAbilityFrom<T extends AbilityId>(sheet:Sheet,id:string,allowed:readonly T[]):T|undefined {
  if(!sheet.hero?.lists.feats?.includes(id))return;
  const marked=(sheet.hero.lists.options??[]).filter(o=>o.startsWith(`reviewed:${id}:ability:`));
  if(marked.length!==1)return;
  return allowed.find(a=>marked[0]===reviewedFeatAbilityRecord(id,a));
}
export const reviewedFeatAbility = (sheet:Sheet,id:string):MentalAbility|undefined => reviewedFeatAbilityFrom(sheet,id,MENTAL_ABILITIES);
export const hasReviewedAttributeFeat = (sheet:Sheet,id:AttributeFeatId):boolean => !!reviewedFeatAbilityFrom(sheet,id,ATTRIBUTE_FEAT_RULES[id].abilities);
export const hasGreatWeaponMaster = (sheet:Sheet):boolean => !!reviewedFeatAbilityFrom(sheet,GREAT_WEAPON_MASTER_FEAT,["str"]);
export const reviewedFeatSkillRecord = (id:SkillFeatId, skill:SkillId) => `reviewed:${id}:skill:${skill}`;
export function reviewedFeatSkill(sheet:Sheet,id:SkillFeatId):SkillId|undefined {
  const rule=SKILL_FEAT_RULES[id];
  if(!reviewedFeatAbilityFrom(sheet,id,rule.abilities))return;
  const marked=(sheet.hero?.lists.options??[]).filter(o=>o.startsWith(`reviewed:${id}:skill:`));
  if(marked.length!==1)return;
  return rule.skills.find(skill=>marked[0]===reviewedFeatSkillRecord(id,skill));
}
export const hasWarCaster = (sheet:Sheet):boolean => !!reviewedFeatAbility(sheet,WAR_CASTER_FEAT);
export type TouchedFeatGrant = Readonly<{featId:TouchedFeatId;sourceId:string;label:string;spellId:string;level:1|2;ability:MentalAbility;freeUseKey:string}>;
/** A validated first-circle choice plus the fixed second-circle spell. Their free uses are separate. */
export function touchedFeatGrants(sheet:Sheet):readonly TouchedFeatGrant[] {
  const options=sheet.hero?.lists.options??[], found:TouchedFeatGrant[]=[];
  for(const featId of [FEY_TOUCHED_FEAT,SHADOW_TOUCHED_FEAT] as const){
    const ability=reviewedFeatAbility(sheet,featId);
    if(!ability)continue;
    const prefix=`reviewed:${featId}:spell:`, marked=options.filter(o=>o.startsWith(prefix));
    if(marked.length!==1)continue;
    const chosen=SPELLS.get(marked[0]!.slice(prefix.length)), rule=TOUCHED_RULES[featId], fixed=SPELLS.get(rule.fixed);
    if(!chosen||!touchedSpellEligible(featId,chosen)||fixed?.level!==2)continue;
    for(const [spellId,level] of [[rule.fixed,2],[chosen.id,1]] as const)found.push({
      featId,sourceId:`feat:${featId}`,label:rule.label,spellId,level,ability,freeUseKey:`${featId}:${spellId}`,
    });
  }
  return found;
}
export function reviewedFeatNeedsVerification(sheet:Sheet,id:string):boolean {
  if(!sheet.hero?.lists.feats?.includes(id))return false;
  if(id===GREAT_WEAPON_MASTER_FEAT)return !hasGreatWeaponMaster(sheet);
  if(isAttributeFeat(id))return !hasReviewedAttributeFeat(sheet,id);
  if(isSkillFeat(id))return !reviewedFeatSkill(sheet,id);
  return id===WAR_CASTER_FEAT?!hasWarCaster(sheet):isTouchedFeat(id)&&touchedFeatGrants(sheet).filter(g=>g.featId===id).length!==2;
}
