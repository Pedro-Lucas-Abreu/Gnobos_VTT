/** The licensed talent catalogue and its implemented rules are separate. A description is not an effect. */
import { ABILITY_IDS, type AbilityId, type DamageKind, type Sheet } from "../../../protocol/src/index.ts";
import { SPELLS } from "./catalog.ts";

type Status = "automatic" | "partial" | "manual";
export type FeatAutomation = Readonly<{ status: Status; label: string; detail: string }>;
const LABEL: Record<Status, string> = { automatic: "Automático", partial: "Parcialmente automático", manual: "Aplicação manual" };
const automation = (status: Status, detail: string): FeatAutomation => ({ status, label: LABEL[status], detail });

export const FEAT_AUTOMATION: Readonly<Record<string, FeatAutomation>> = {
  "tough": automation("automatic","A ficha e o combate recalculam os PV máximos por nível total."),
  "resilient": automation("automatic","Aplica o ponto e a proficiência de resistência escolhidos; a rolagem usa o novo modificador."),
  "skill-expert": automation("automatic","A escolha de atributo, proficiência e especialização altera todas as rolagens aplicáveis."),
  "speedy": automation("partial","A ficha e o combate recalculam o deslocamento. Terreno difícil durante Disparada e ataques de oportunidade são conferidos pela mesa."),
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
  "boon-of-spell-recall": automation("partial", "Aplica +1 ao atributo (até 30). Ao conjurar pela ficha ou no combate, rola 1d4 para tentar conservar o espaço de nível 1 a 4. Usos fora desse fluxo precisam de conferência."),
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
