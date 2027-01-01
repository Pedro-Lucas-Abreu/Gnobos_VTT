/** Material descriptions of the licensed SRD 5.2 snapshot in Portuguese.
 * Display only; use the explicit reviewed requirements in spell-components.ts
 * for automation. Conditional or multi-part costs never imply an inventory debit. */
import type {Spell} from "./spells.ts";

const ROWS = `
acid-arrow|Folha de ruibarbo em pó.
aid|Tira de tecido branco.
alarm|Sino e fio de prata.
animal-friendship|Porção de comida.
animal-messenger|Porção de comida.
animate-dead|Gota de sangue, pedaço de carne e pitada de pó de osso.
antimagic-field|Limalhas de ferro.
antipathy-sympathy|Mistura de vinagre e mel.
arcane-eye|Um pouco de pelo de morcego.
arcane-hand|Casca de ovo e luva.
arcane-lock|Pó de ouro de no mínimo 25 PO, consumido.
arcane-sword|Espada em miniatura de no mínimo 250 PO.
arcanists-magic-aura|Pequeno quadrado de seda.
astral-projection|Para cada alvo, jacinto de 1.000 PO ou mais e barra de prata de 100 PO ou mais; ambos consumidos.
augury|Varetas, ossos, cartas ou outros instrumentos de adivinhação marcados, de no mínimo 25 PO.
awaken|Ágata de no mínimo 1.000 PO, consumida.
bane|Gota de sangue.
banishment|Pentáculo.
barkskin|Punhado de casca de árvore.
befuddlement|Chaveiro sem chaves.
black-tentacles|Tentáculo.
bless|Símbolo sagrado de no mínimo 5 PO.
chain-lightning|Três alfinetes de prata.
chromatic-orb|Diamante de no mínimo 50 PO.
circle-of-death|Pó de pérola negra de no mínimo 500 PO.
clairvoyance|Foco de 100 PO ou mais: chifre ornamentado para ouvir ou olho de vidro para ver.
clone|Diamante de 1.000 PO ou mais, consumido; recipiente selável de 2.000 PO ou mais que comporte o corpo.
color-spray|Pitada de areia colorida.
commune|Incenso.
comprehend-languages|Pitada de fuligem e sal.
cone-of-cold|Pequeno cone de cristal ou vidro.
confusion|Três cascas de nozes.
contingency|Estatueta própria cravejada de gemas de no mínimo 1.500 PO.
continual-flame|Pó de rubi de no mínimo 50 PO, consumido.
control-water|Mistura de água e poeira.
control-weather|Incenso aceso.
create-or-destroy-water|Mistura de água e areia.
create-undead|Uma pedra de ônix negro de 150 PO ou mais por cadáver.
creation|Pincel.
dancing-lights|Um pouco de fósforo.
darkness|Pelo de morcego e pedaço de carvão.
darkvision|Cenoura seca.
delayed-blast-fireball|Bola de guano de morcego e enxofre.
detect-poison-and-disease|Folha de teixo.
detect-thoughts|Uma peça de cobre.
disintegrate|Ímã natural e poeira.
dispel-evil-and-good|Prata e ferro em pó.
divination|Incenso de no mínimo 25 PO, consumido.
dragons-breath|Pimenta ardida.
dream|Punhado de areia.
earthquake|Pedra rachada.
enhance-ability|Pelo ou pena.
enlarge-reduce|Pitada de ferro em pó.
faithful-hound|Apito de prata.
false-life|Gota de álcool.
fear|Pena branca.
feather-fall|Pequena pena ou penugem.
find-familiar|Incenso aceso de no mínimo 10 PO, consumido.
find-the-path|Conjunto de ferramentas de adivinhação de 100 PO ou mais, como cartas ou runas.
fireball|Bola de guano de morcego e enxofre.
fire-shield|Um pouco de fósforo ou um vaga-lume.
flame-blade|Folha de sumagre.
flame-strike|Pitada de enxofre.
flaming-sphere|Bola de cera.
flesh-to-stone|Pena de cocatriz.
floating-disk|Gota de mercúrio.
fly|Pena.
forbiddance|Pó de rubi de no mínimo 1.000 PO.
forcecage|Pó de rubi de no mínimo 1.500 PO, consumido.
foresight|Pena de beija-flor.
freedom-of-movement|Tira de couro.
freezing-sphere|Esfera de cristal em miniatura.
gaseous-form|Um pouco de gaze.
gate|Diamante de no mínimo 5.000 PO.
gentle-repose|Duas peças de cobre, consumidas.
globe-of-invulnerability|Conta de vidro.
glyph-of-warding|Diamante em pó de no mínimo 200 PO, consumido.
goodberry|Ramo de visco.
grease|Um pouco de pele suína ou manteiga.
greater-restoration|Pó de diamante de no mínimo 100 PO, consumido.
guards-and-wards|Haste de prata de no mínimo 10 PO.
gust-of-wind|Semente de leguminosa.
hallow|Incenso de no mínimo 1.000 PO, consumido.
hallucinatory-terrain|Cogumelo.
haste|Lasca de raiz de alcaçuz.
heat-metal|Pedaço de ferro e chama.
heroes-feast|Tigela cravejada de gemas de no mínimo 1.000 PO, consumida.
hex|Olho petrificado de salamandra.
hideous-laughter|Torta e pena.
hold-monster|Pedaço reto de ferro.
hold-person|Pedaço reto de ferro.
holy-aura|Relicário de no mínimo 1.000 PO.
hypnotic-pattern|Pitada de confete.
ice-knife|Gota de água ou pedaço de gelo.
ice-storm|Luva.
identify|Pérola de no mínimo 100 PO.
illusory-script|Tinta de no mínimo 10 PO, consumida.
imprisonment|Estatueta do alvo de no mínimo 5.000 PO.
insect-plague|Gafanhoto.
instant-summons|Safira de no mínimo 1.000 PO.
invisibility|Cílio envolto em goma arábica.
jump|Pata traseira de gafanhoto.
legend-lore|Incenso de 250 PO ou mais, consumido; quatro tiras de marfim de 50 PO ou mais cada.
levitate|Mola metálica.
light|Vaga-lume ou musgo fosforescente.
lightning-bolt|Um pouco de pelo e haste de cristal.
locate-animals-or-plants|Pelo de cão farejador.
locate-creature|Pelo de cão farejador.
locate-object|Galho bifurcado.
longstrider|Pitada de terra.
mage-armor|Pedaço de couro curtido.
magic-circle|Sal e prata em pó de no mínimo 100 PO, consumidos.
magic-jar|Gema, cristal ou relicário de no mínimo 500 PO.
magic-mouth|Pó de jade de no mínimo 10 PO, consumido.
magnificent-mansion|Porta em miniatura de no mínimo 15 PO.
major-image|Um pouco de lã.
mass-suggestion|Língua de serpente.
mending|Dois ímãs naturais.
message|Fio de cobre.
minor-illusion|Um pouco de lã.
moonbeam|Folha de semente-da-lua.
move-earth|Pá em miniatura.
nondetection|Pitada de pó de diamante de no mínimo 25 PO, consumida.
passwall|Pitada de sementes de gergelim.
pass-without-trace|Cinzas de visco queimado.
phantasmal-force|Um pouco de lã.
planar-binding|Joia de no mínimo 1.000 PO, consumida.
plane-shift|Haste de metal bifurcada de 250 PO ou mais, sintonizada com um plano.
polymorph|Casulo de lagarta.
private-sanctum|Fina folha de chumbo.
programmed-illusion|Pó de jade de no mínimo 25 PO.
project-image|Estatueta própria de no mínimo 5 PO.
protection-from-evil-and-good|Frasco de água benta de no mínimo 25 PO, consumido.
raise-dead|Diamante de no mínimo 500 PO, consumido.
regenerate|Roda de oração.
reincarnate|Óleos raros de no mínimo 1.000 PO, consumidos.
resilient-sphere|Esfera de vidro.
resurrection|Diamante de no mínimo 1.000 PO, consumido.
reverse-gravity|Ímã natural e limalhas de ferro.
revivify|Diamante de no mínimo 300 PO, consumido.
rope-trick|Segmento de corda.
sanctuary|Fragmento de espelho.
scrying|Foco de 1.000 PO ou mais, como bola de cristal, espelho ou fonte com água.
secret-chest|Baú de materiais raros de 5.000 PO ou mais (0,9 × 0,6 × 0,6 m / 3 × 2 × 2 pés), mais réplica minúscula dos mesmos materiais de 50 PO ou mais.
see-invisibility|Pitada de talco.
sending|Fio de cobre.
sequester|Pó de gemas de no mínimo 5.000 PO, consumido.
shapechange|Diadema de jade de no mínimo 1.500 PO.
shatter|Lasca de mica.
shield-of-faith|Pergaminho de oração.
shillelagh|Visco.
silent-image|Um pouco de lã.
simulacrum|Rubi em pó de no mínimo 1.500 PO, consumido.
sleep|Pitada de areia ou pétalas de rosa.
sleet-storm|Guarda-chuva em miniatura.
slow|Gota de melado.
speak-with-dead|Incenso aceso.
spider-climb|Gota de betume e aranha.
spike-growth|Sete espinhos.
spirit-guardians|Pergaminho de oração.
stinking-cloud|Ovo podre.
stone-shape|Argila macia.
stoneskin|Pó de diamante de no mínimo 100 PO, consumido.
suggestion|Gota de mel.
summon-dragon|Objeto gravado com imagem de um dragão de no mínimo 500 PO.
sunbeam|Lupa.
sunburst|Pedaço de pedra-do-sol.
symbol|Diamante em pó de no mínimo 1.000 PO, consumido.
telepathic-bond|Dois ovos.
teleportation-circle|Tintas raras de no mínimo 50 PO, consumidas.
tiny-hut|Conta de cristal.
tongues|Zigurate em miniatura.
true-polymorph|Gota de mercúrio, porção de goma arábica e fio de fumaça.
true-resurrection|Diamantes de no mínimo 25.000 PO, consumidos.
true-seeing|Pó de cogumelo de no mínimo 25 PO, consumido.
true-strike|Uma arma com a qual seja proficiente, de no mínimo 1 PC.
unseen-servant|Um pouco de barbante e madeira.
vitriolic-sphere|Gota de bile.
wall-of-fire|Pedaço de carvão vegetal.
wall-of-force|Fragmento de vidro.
wall-of-ice|Pedaço de quartzo.
wall-of-stone|Cubo de granito.
wall-of-thorns|Punhado de espinhos.
warding-bond|Par de anéis de platina de no mínimo 50 PO cada; conjurador e alvo devem usá-los enquanto a magia durar.
water-breathing|Junco curto.
water-walk|Pedaço de cortiça.
web|Um pouco de teia de aranha.
wind-walk|Vela.
wind-wall|Leque e pena.
`.trim().split("\n");
const PT = new Map(ROWS.map(row => { const [id,material] = row.split("|");return [id!,material!] as const; }));
export function spellMaterialPt(spell:Pick<Spell,"source">):string|undefined {
  return spell.source.kind==="srd"&&spell.source.document==="srd-2024"?PT.get(spell.source.recordKey):undefined;
}
