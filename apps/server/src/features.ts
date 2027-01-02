import { steps } from "../../../packages/world/src/hex.ts";
import { createHash, randomUUID } from "node:crypto";
import type { Client, Room } from "@colyseus/core";
import {
  DICE_GET, DICE_HISTORY, DICE_RESULT, DICE_ROLL, NOTICE, POI_GET, POI_GM, POI_INTERACT, POI_OVERRIDE, POI_SAVE, POI_VIEW,
  SPELL_CAST, SPELL_EFFECT, SPRITE_DATA, SPRITE_GET, SPRITE_RESULT, SPRITE_SET,
  parseTableCommand, spellCells, ITEM_PHOTO_GET, ITEM_PHOTO_DATA, ITEM_PHOTO_ID, MAX_ITEM_PHOTOS, isAudioData, exhaustionPenalty, MUSIC, AMBIENCE, EFFECTS, MAX_AUDIO_FILES, SILENCE, AUDIO_GET, AUDIO_STATE, AUDIO_PLAY, AUDIO_QUEUE, AUDIO_NEXT, AUDIO_SFX, AUDIO_ADD, AUDIO_REMOVE, AUDIO_FILE, AUDIO_DATA, type AudioState, earn, SELL_ASK, SELL_PRICE, SELL_ACCEPT, SELL_DROP, SELL_OFFERS, MAX_OFFERS_EACH, type Offer, isTokenImage, MAX_TOKEN_IMAGES, TOKEN_LIST, TOKEN_IMAGE, TOKEN_SET, TOKEN_ENTRIES, TOKEN_DATA, type TokenEntry, parseArt, MAX_ART, ART_LIST, ART_IMAGE, ART_ADD, ART_REMOVE, ART_SHOW, ART_ENTRIES, ART_DATA, ART_SHOWN, type ArtKind, type ArtEntry, parseExtra, POI_BUY, pay, type Ware, POI_EXTRA, POI_IMAGE, POI_IMAGE_DATA, POI_SHOW, POI_FOUND, MAX_IMAGES, MAX_ITEMS, type Loot, type Found, type ExtraInfo, type Discovery, NOTE_DELETE, NOTE_GET, NOTE_SAVE, NOTE_VIEW, MAX_NOTES, parseNote, type Note, INV_GET, INV_GIVE, INV_PARTY, INV_SAVE, INV_VIEW, emptyInventory, parseGift, parseInventory, receive, type Inventory, CHAT_GET, CHAT_HISTORY, CHAT_SEND, type ChatMessage, MARK, MARK_KINDS, MARK_SHOWN, squares, type ShownMark, type SpellEffect, type TableCommand,
  CHECK_KINDS, SHEET_CREATE, SHEET_GET, SHEET_LEVELUP, SHEET_PREPARE, PREPARATION_VIEW, isPreparationTicket, SHEET_PARTY, SHEET_ROLL, SHEET_SAVE, SHEET_VIEW, parseSheet, resolveCheck, type Build, type CheckKind, type Sheet, type StatBlock, type SlotChoice, type CustomView,
} from "@gnobos/protocol";
import { validateAppearance, type SpriteAppearance } from "@gnobos/world/characters/appearance";
import { initialPoiState, interact, overridePoi, projectPoi } from "@gnobos/world/interactions/engine";
import { validatePoiScene } from "@gnobos/world/interactions/validate";
import type { PoiScene, PoiState, TrustedActor } from "@gnobos/world/interactions/model";
import type { Grid } from "@gnobos/world/terrain";
import { RollLedger, canView, type RollRecord, type RollRequest } from "../../../packages/rules/src/dice/roller.ts";
import { advanceStats, buildOf, combatStats } from "../../../packages/rules/src/progression/derive.ts";
import { applyCreation, attackRange } from "../../../packages/rules/src/progression/create.ts";
import { buildSupplementalCatalog } from "../../../packages/rules/src/progression/supplemental.ts";
import { applyLevelUp } from "../../../packages/rules/src/progression/level-up.ts";
import { sheetCheckAdvantage } from "../../../packages/rules/src/progression/checks.ts";
import { applyRestPreparation, planRestPreparation } from "../../../packages/rules/src/progression/rest-preparation.ts";
import { resolveCastingSource, ritualCastingSources } from "../../../packages/rules/src/progression/casting-sources.ts";
import { inventoryComponentPlan, consumeSpellMaterials } from "../../../packages/rules/src/cast-inventory.ts";
import { spellRecordKey, type Spell } from "../../../packages/rules/src/spells.ts";
import { catalogSpells } from "../../../packages/rules/src/spell-catalog-2024.ts";
import { materialInventoryLabel } from "../../../packages/rules/src/spell-components.ts";
import { mayExecute } from "./access.ts";
import { reachedCells } from "../../../packages/world/src/maps/lighting.ts";
import { validatePublishedPng } from "./png.ts";

type Actor = { name: string; role: string; x: number; y: number; connected: boolean; appearanceId: string };
type Host = {
  state: () => { players: { get(id: string): Actor | undefined }; paused: boolean };
  hostId: () => string | undefined;
  grid: () => Grid;
  /** Stable identity of a session, which survives leaving and coming back. */
  memberOf: (sessionId: string) => string;
  /** Players only learn about points in places the party has explored. */
  explored: (cell: { x: number; y: number }) => boolean;
  changed: () => void;
  custom: () => CustomView;
  /** Combatants as this session is allowed to see them, and every player session. */
  fighters: (sessionId: string) => readonly { id: string; kind: string }[];
  players: () => readonly string[];
  /** Uploaded sounds live in their own files, too large to rewrite with every step. */
  audio: { put: (id: string, data: string) => void; get: (id: string) => string | undefined; remove: (id: string) => void };
  /** Combat numbers move along with the sheet. */
  combat: {
    fighting: () => boolean;
    known: (memberId: string) => boolean;
    exhaustion: (memberId: string) => number;
    useSlot: (memberId: string, slot: SlotChoice, min: number) => "spent"|"retained"|undefined;
    useFreeSpell: (memberId:string,key:string,spellId:string)=>boolean;
    conditions: (memberId:string)=>readonly string[];
    follow: (memberId: string, build: Build | undefined, next: (stats: StatBlock) => StatBlock, fresh?: boolean) => void;
  };
};
/** to is null for the whole table, "gm" for the master, or the member it was whispered to. */
type StoredChat = { id: string; at: number; from: string; fromName: string; to: string | null; toName?: string; text: string };
const MAX_HISTORY = 100;
let castCatalog: Map<string, Spell> | undefined;
function officialSpell(id: string) {
  castCatalog ??= new Map(catalogSpells.map(spell => [spell.id, spell]));
  return castCatalog.get(id);
}
type StoredNote = { id: string; title: string; text: string; by: string; author: string; shared: boolean; updatedAt: number };
type NamedRoll = RollRecord & { actorName: string; label?: string };
export type FeatureSnapshot = {
  sprites: [string, { id: string; sprite: SpriteAppearance }][];
  scene: PoiScene; poi: PoiState; rolls: NamedRoll[];
  /** Absent in tables saved before character sheets existed. */
  sheets?: [string, Sheet][];
  /** Private, unspent post-rest permissions; never included in PartySheet. */
  preparation?: [string,string][];
  chat?: StoredChat[];
  notes?: StoredNote[];
  inventories?: [string, Inventory][];
  poiExtras?: [string, Extra][];
  itemPhotos?: [string, string][];
  art?: Art[];
  audio?: AudioState;
  tokens?: [string, TokenArt][];
  poiSeen?: [string, [string, string[]][]][];
};
/** The points of one map, with what has happened to them and the pictures they use. */
export type SceneStash = {
  scene: PoiScene; poi: PoiState; extras: [string, Extra][]; seen: [string, [string, string[]][]][];
  photos: [string, string][]; tokens: [string, TokenArt][];
};
export const emptyStash = (): SceneStash => ({ scene: emptyScene(), poi: initialPoiState(emptyScene()), extras: [], seen: [], photos: [], tokens: [] });
type Extra = { items: Loot[]; gold: number; taken: boolean; image?: string; shop?: Ware[]; open?: boolean };
type TokenArt = { hash: string; image: string };
type Art = { id: string; name: string; kind: ArtKind; shown: boolean; image: string };
type Handler<K extends TableCommand["type"]> = (client: Client, actor: Actor, command: Extract<TableCommand, { type: K }>) => void;

const emptyScene = (): PoiScene => ({ schemaVersion: 1, id: "mesa", points: [] });

/** Sprites, spell announcements and points of interest. State is handed to the room to be saved. */
export class TableFeatures {
  private sprites = new Map<string, { id: string; sprite: SpriteAppearance }>();
  private scene = emptyScene();
  private poi: PoiState = initialPoiState(emptyScene());
  private last = new Map<string, number>();
  private sheets = new Map<string, Sheet>();
  private preparation = new Map<string,string>();
  private chat: StoredChat[] = [];
  private notes: StoredNote[] = [];
  private bags = new Map<string, Inventory>();
  private labels = new Map<string, string>();
  private extras = new Map<string, Extra>();
  private itemPhotos = new Map<string, string>();
  private art: Art[] = [];
  private sound: AudioState = SILENCE;
  /** Open haggling. Not saved: a price named on the spot does not outlive the session. */
  private offers: { id: string; member: string; poiId: string; item: string; price: number | null }[] = [];
  /** Keyed by member id for characters and by foe id for foes. */
  private tokens = new Map<string, TokenArt>();
  /** member -> point -> messages they got there. Only these points may show them a photo. */
  private seen = new Map<string, Map<string, string[]>>();
  private ledger = new RollLedger();
  // Kept per roll, so history still reads well after the roller leaves.
  private rollers = new Map<string, string>();
  /** Rolls made before this table was reopened, newest first. */
  private past: NamedRoll[] = [];
  private room: Room;
  private host: Host;

  constructor(room: Room, host: Host) { this.room = room; this.host = host; }

  register() {
    this.on(DICE_ROLL, 500, (client, actor, command) => {
      try {
        // Identity comes from the session; the prefix keeps one player's ids from colliding with another's.
        const record = this.ledger.resolve({
          id: `${this.host.memberOf(client.sessionId)}_${command.id}`, actorId: this.host.memberOf(client.sessionId), expression: command.expression,
          advantage: command.advantage, purpose: command.purpose, visibility: command.visibility,
        } as RollRequest);
        this.rollers.set(record.id, actor.name);
        this.announce(client, command.id, record.id);
      } catch (error) {
        client.send(DICE_RESULT, { id: command.id, error: error instanceof Error ? error.message : "Rolagem inválida." });
      }
    }, { throttled: client => this.notice(client, false, "Aguarde um instante para rolar de novo.") });
    this.on(DICE_GET, 200, client => this.sendDice(client));
    this.on(INV_GET, 200, client => this.sendBag(client));
    this.on(INV_SAVE, 50, (client, _actor, command) => {
      const next = parseInventory(command.inventory), id = this.host.memberOf(client.sessionId);
      if (!next) { this.sendBag(client); return this.notice(client, false, "Inventário inválido."); }
      if (next.revision !== (this.bags.get(id)?.revision ?? 0)) { this.sendBag(client); return this.notice(client, false, "O inventário mudou. Confira e refaça a alteração."); }
      this.bags.set(id, { ...next, revision: next.revision + 1 });
      this.host.changed();
      this.sendBag(client);
      this.sendBags();
    }, { throttled: client => { this.sendBag(client); this.notice(client, false, "Aguarde um instante e refaça a alteração."); } });
    this.on(INV_GIVE, 200, (client, _actor, command) => {
      const gift = parseGift(command.gift);
      const target = gift && this.room.clients.find(c => c.sessionId === gift.to && c !== client);
      if (!gift || !target) return this.notice(client, false, "Escolha um jogador e o que entregar.");
      const id = this.host.memberOf(target.sessionId), photo = this.keepPhoto(gift.photo);
      const next = receive(this.bags.get(id) ?? emptyInventory(), { ...gift, photo });
      if (!next) return this.notice(client, false, "A mochila desse jogador está cheia.");
      this.bags.set(id, next);
      this.host.changed();
      this.sendBag(target);
      this.sendBags();
      this.notice(client, true, "Entregue.");
      this.notice(target, true, "O mestre entregou algo: veja o inventário.");
    });
    this.on(NOTE_GET, 200, client => this.sendNotes(client));
    this.on(NOTE_SAVE, 200, (client, actor, command) => {
      const draft = parseNote(command.note), by = this.host.memberOf(client.sessionId), gm = client.sessionId === this.host.hostId();
      if (!draft) return this.notice(client, false, "A anotação precisa de um título.");
      const old = this.notes.find(n => n.id === draft.id);
      // The same answer for a note that does not exist and one that may not be touched.
      if (draft.id && (!old || (!gm && (old.by !== by || !old.shared)))) return this.notice(client, false, "Anotação indisponível.");
      if (!old && this.notes.length >= MAX_NOTES) return this.notice(client, false, "O diário está cheio.");
      const note: StoredNote = {
        id: old?.id ?? randomUUID(), title: draft.title, text: draft.text, updatedAt: Date.now(),
        by: old?.by ?? by, author: old?.author ?? actor.name,
        // Only the master keeps secrets here; what a player writes belongs to the party.
        shared: gm ? draft.shared : old?.shared ?? true,
      };
      this.notes = [note, ...this.notes.filter(n => n.id !== note.id)];
      this.host.changed();
      for (const other of this.room.clients) this.sendNotes(other);
      this.notice(client, true, "Anotação salva.");
    }, { throttled: client => this.notice(client, false, "Aguarde um instante e salve de novo.") });
    this.on(NOTE_DELETE, 200, (client, _actor, command) => {
      const by = this.host.memberOf(client.sessionId), gm = client.sessionId === this.host.hostId();
      const found = this.notes.find(n => n.id === command.id);
      if (!found || (!gm && (found.by !== by || !found.shared))) return this.notice(client, false, "Anotação indisponível.");
      this.notes = this.notes.filter(n => n !== found);
      this.host.changed();
      for (const other of this.room.clients) this.sendNotes(other);
    });
    this.on(CHAT_GET, 200, client => this.sendChat(client));
    this.on(CHAT_SEND, 500, (client, actor, command) => {
      const gm = client.sessionId === this.host.hostId();
      let to: string | null = null, toName: string | undefined;
      if (command.to === "gm" && !gm) { to = "gm"; toName = "Mestre"; }
      else if (command.to !== "all") {
        // Only the master picks a particular person.
        const target = this.host.state().players.get(command.to);
        if (!gm || !target || command.to === client.sessionId) return this.notice(client, false, "Destinatário indisponível.");
        to = this.host.memberOf(command.to); toName = target.name;
      }
      this.chat = [...this.chat, { id: randomUUID(), at: Date.now(), from: this.host.memberOf(client.sessionId), fromName: actor.name, to, ...(toName ? { toName } : {}), text: command.text }].slice(-MAX_HISTORY);
      for (const other of this.room.clients) this.sendChat(other);
      this.host.changed();
    }, { throttled: client => this.notice(client, false, "Aguarde um instante e envie de novo.") });
    this.on(MARK, 250, (client, actor, command) => {
      const grid = this.host.grid(), kind = MARK_KINDS.find(k => k === command.kind);
      const from = { x: command.x, y: command.y }, to = { x: command.toX, y: command.toY };
      if (!kind || [from, to].some(c => c.x >= grid.width || c.y >= grid.height) || squares(from, to) > 40) return;
      const mark: ShownMark = { kind, from, to, by: client.sessionId, name: actor.name };
      // The master may be measuring towards something hidden, so theirs is shown only on request.
      if (client.sessionId === this.host.hostId() && !command.show) client.send(MARK_SHOWN, mark);
      else this.room.broadcast(MARK_SHOWN, mark);
    }, { throttled: client => this.notice(client, false, "Aguarde um instante e tente de novo.") });
    this.on(SHEET_GET, 200, client => this.sendSheet(client));
    this.on(SHEET_SAVE, 300, (client, _actor, command) => {
      const sheet = parseSheet(command.sheet);
      if (!sheet) return this.notice(client, false, "Ficha inválida. Confira os valores e os ataques.");
      const memberId = this.host.memberOf(client.sessionId), previous = this.sheets.get(memberId), hero = previous?.hero;
      if (hero && previous && (previous.level !== sheet.level || previous.classId !== sheet.classId)) {
        this.sendSheet(client);
        return this.notice(client, false, "Use a progressão guiada para alterar classe ou nível.");
      }
      // Guided choices only originate from server-validated creation/level-up.
      const { hero: _untrusted, ...manual } = sheet;
      const next = hero ? { ...manual, hero } : manual;
      this.storeSheet(client, next);
      if (hero && previous && client.sessionId !== this.host.hostId() && !this.host.combat.fighting()) {
        this.host.combat.follow(memberId, buildOf(next), stats => this.host.combat.known(memberId) ? advanceStats(stats, previous, next) : combatStats(next, attackRange(next)));
      }
      this.notice(client, true, "Ficha salva.");
    }, { throttled: client => this.notice(client, false, "Aguarde um instante e salve de novo.") });
    this.on(SHEET_CREATE, 700, (client, _actor, command) => {
      if (this.host.combat.fighting()) return this.notice(client, false, "Termine o combate antes de criar um personagem.");
      const result = applyCreation(command.creation,buildSupplementalCatalog(this.host.custom()));
      if ("error" in result) return this.notice(client, false, result.error);
      const { sheet } = result;
      this.preparation.delete(this.host.memberOf(client.sessionId));
      this.storeSheet(client, sheet);
      // A new character starts whole, whatever the previous one had been through.
      if (client.sessionId !== this.host.hostId()) this.host.combat.follow(this.host.memberOf(client.sessionId), buildOf(sheet), () => combatStats(sheet, attackRange(sheet)), true);
      this.notice(client, true, "Personagem criado!");
    }, { throttled: client => this.notice(client, false, "Aguarde um instante e tente de novo.") });
    this.on(SHEET_LEVELUP, 700, (client, _actor, command) => {
      const memberId = this.host.memberOf(client.sessionId), before = this.sheets.get(memberId);
      if (!before) return this.notice(client, false, "Salve a ficha antes de subir de nível.");
      if (before.level !== command.from) { this.sendSheet(client); return this.notice(client, false, "A ficha mudou. Confira o nível e tente de novo."); }
      if (this.host.combat.fighting()) return this.notice(client, false, "Termine o combate antes de subir de nível.");
      // The new sheet is computed here from the stored one; the client only sent what it picked.
      const result = applyLevelUp(before, command.picks, command.classId,buildSupplementalCatalog(this.host.custom()));
      if ("error" in result) return this.notice(client, false, result.error);
      const after = result.sheet;
      this.preparation.delete(memberId);
      this.storeSheet(client, after);
      if (client.sessionId !== this.host.hostId()) this.host.combat.follow(memberId, buildOf(after), stats =>
        this.host.combat.known(memberId) ? advanceStats(stats, before, after) : combatStats(after, attackRange(after)));
      this.notice(client, true, `Nível ${after.level} alcançado!`);
    }, { throttled: client => this.notice(client, false, "Aguarde um instante e tente de novo.") });
    this.on(SHEET_PREPARE,700,(client,_actor,command)=>{
      const memberId=this.host.memberOf(client.sessionId),before=this.sheets.get(memberId);
      if(!before?.hero||this.host.combat.fighting()||this.preparation.get(memberId)!==command.ticket){
        this.sendPreparation(client);return this.notice(client,false,"A preparação deste descanso não está mais disponível.");
      }
      const result=applyRestPreparation(before,command.picks);
      if("error" in result)return this.notice(client,false,result.error);
      this.preparation.delete(memberId);
      this.storeSheet(client,result.sheet);
      if(client.sessionId!==this.host.hostId())this.host.combat.follow(memberId,buildOf(result.sheet),stats=>stats);
      this.notice(client,true,"Magias preparadas para este descanso longo.");
    },{throttled:client=>this.notice(client,false,"Aguarde um instante e tente novamente.")});
    // Rolls answer on the dice channel, so they share the history and its visibility rules.
    this.on(SHEET_ROLL, 500, (client, actor, command) => {
      try {
        const memberId = this.host.memberOf(client.sessionId), sheet = this.sheets.get(memberId);
        if (!sheet) throw new Error("Salve a ficha antes de rolar.");
        const kind = CHECK_KINDS.find(k => k === command.kind);
        const tired = this.host.combat.exhaustion(memberId);
        const check = kind && resolveCheck(sheet, { kind: kind as CheckKind, key: command.key }, exhaustionPenalty(tired));
        if (!check) throw new Error("Teste desconhecido.");
        const damage = check.purpose === "damage";
        const mode=sheetCheckAdvantage(sheet,kind as CheckKind,command.advantage);
        const record = this.ledger.resolve({
          id: `${memberId}_${command.id}`, actorId: memberId, expression: check.expression,
          // Advantage only ever applies to the d20.
          advantage: damage ? "normal" : mode, purpose: check.purpose, visibility: command.visibility,
        } as RollRequest);
        this.rollers.set(record.id, actor.name);
        this.labels.set(record.id, tired && !damage ? `${check.label} (exaustão −${exhaustionPenalty(tired)})` : check.label);
        this.announce(client, command.id, record.id);
      } catch (error) {
        client.send(DICE_RESULT, { id: command.id, error: error instanceof Error ? error.message : "Rolagem inválida." });
      }
    }, { throttled: client => this.notice(client, false, "Aguarde um instante para rolar de novo.") });
    this.on(SPRITE_SET, 3000, (client, actor, command) => {
      try {
        const value = validateAppearance(command.sprite);
        if (value.kind !== "sprite") throw new Error("Sprite inválido.");
        const dataUrl = validatePublishedPng(value.image.dataUrl, value.image.width, value.image.height);
        const sprite = { ...value, image: { ...value.image, dataUrl } };
        const id = "sprite:" + createHash("sha256").update(JSON.stringify(sprite)).digest("hex").slice(0, 32);
        this.sprites.set(this.host.memberOf(client.sessionId), { id, sprite });
        actor.appearanceId = id;
        this.host.changed();
        client.send(SPRITE_RESULT, { ok: true });
      } catch (error) {
        client.send(SPRITE_RESULT, { ok: false, error: error instanceof Error ? error.message : "Sprite inválido." });
      }
    }, { throttled: client => client.send(SPRITE_RESULT, { ok: false, error: "Aguarde alguns segundos e tente de novo." }) });
    // Limited per requested sprite, so joining a table with several sprites is not throttled.
    this.on(SPRITE_GET, 2000, (client, _actor, command) => {
      const found = [...this.sprites.values()].find(entry => entry.id === command.id);
      if (found) client.send(SPRITE_DATA, found);
      // Unknown ids get no rate-limit slot: the client chooses them, so they would grow without bound.
    }, { key: command => [...this.sprites.values()].some(entry => entry.id === command.id) ? command.id : undefined });
    this.on(SPELL_CAST, 1000, (client, actor, command) => {
      const { spell } = command, grid = this.host.grid();
      if (this.host.state().paused && client.sessionId !== this.host.hostId()) return this.notice(client, false, "A mesa está pausada.");
      if (spell.x >= grid.width || spell.y >= grid.height) return this.notice(client, false, "Alvo fora do mapa.");
      const member = this.host.memberOf(client.sessionId);
      const official = spell.spellId ? officialSpell(spell.spellId) : undefined;
      let nextBag: Inventory | undefined;
      const bag = this.bags.get(member) ?? emptyInventory(), messages: string[] = [];
      const sheet=this.sheets.get(member),spellKey=official && spellRecordKey(official);
      const source=sheet&&spellKey?(spell.ritual&&official?.ritual?ritualCastingSources(sheet,spellKey).find(s=>s.id===spell.sourceId):resolveCastingSource(sheet,spellKey,spell.sourceId,spell.freeUse)):undefined;
      if(spell.ritual){
        if(!official?.ritual||!sheet?.hero||!source||this.host.combat.fighting())return this.notice(client,false,"Ritual indisponível: confira o grimório, a preparação e o tempo fora de combate.");
        messages.push("Ritual: 10 minutos adicionais; nenhum espaço de magia gasto.");
      }
      if((spell.sourceId||spell.freeUse)&&!source)return this.notice(client,false,"Origem de conjuração inválida para essa magia.");
      if (spell.componentMode === "inventory") {
        if (!official) return this.notice(client, false, "Magia sem componentes oficiais verificados; resolva manualmente.");
        const plan = inventoryComponentPlan(official, sheet, bag,this.host.combat.conditions(member),source?.id,spell.ritual);
        nextBag = consumeSpellMaterials(bag, spell.inventoryRevision!, plan.proposedCharges);
        if (!nextBag) { this.sendBag(client); return this.notice(client, false, "Inventário mudou. Confira os componentes e conjure novamente."); }
        messages.push(...plan.proposedCharges.map(c => `Consumido: ${c.quantity} × ${materialInventoryLabel(c.itemId)}.`), ...plan.warnings.map(w => w.message));
        if (!messages.length) messages.push("Componentes conferidos.");
      } else if (spell.componentMode === "manual") {
        messages.push("Materiais resolvidos manualmente: nenhum item debitado.");
      }
      if (spell.slot || spell.freeUse) {
        if (this.host.combat.fighting()) return this.notice(client, false, "Durante o combate, use o painel de combate ou combine uma resolução manual com o mestre.");
        if (!official || !sheet?.hero || official.level === 0 || !source || !spellKey)
          return this.notice(client, false, "A magia não está disponível na ficha para registrar o uso automaticamente.");
        if(spell.freeUse){
          if(!this.host.combat.useFreeSpell(member,spell.freeUse,spellKey))return this.notice(client,false,"Uso gratuito indisponível.");
          messages.push("Conjuração sem espaço registrada.");
        }else if(spell.slot){
          if(source.slotAllowed===false)return this.notice(client,false,"Arcano Místico tem uso próprio, não usa espaços de magia.");
          const result=this.host.combat.useSlot(member, spell.slot, official.level);
          if(!result)return this.notice(client, false, "Espaço de magia indisponível ou abaixo do círculo da magia.");
          messages.push(result==="retained"?"A Dádiva da Recordação de Magia preservou o espaço.":`Espaço de ${spell.slot.level}º círculo (${spell.slot.pool === "pact" ? "Pacto" : "normal"}) utilizado.`);
        }
      }
      if (nextBag && nextBag !== bag) {
        this.bags.set(member, nextBag); this.sendBag(client); this.sendBags(); this.host.changed();
      }
      this.closeRestPreparation(member);
      if (messages.length) this.notice(client, true, messages.join(" "));
      // Cosmetic effect only; damage/healing remain separate from resource accounting.
      const { spellId: _id, componentMode: _mode, inventoryRevision: _revision, slot: _slot, sourceId:_source, freeUse:_free, ritual:_ritual, ...visual } = spell;
      const from = { x: actor.x, y: actor.y }, area = visual.area;
      // A sphere and a thrown cube burst at the target; everything else starts at the caster. Walls cut the rest off.
      const cells = area && reachedCells(grid, area.shape === "sphere" || area.shape === "cube" ? visual : from, spellCells(area, from, visual, grid.hex));
      const effect: SpellEffect = { ...visual, caster: actor.name, from, ...(cells ? { cells, shape: area!.shape, ...(visual.hit ? { manual: true as const } : {}) } : {}) };
      this.room.broadcast(SPELL_EFFECT, effect);
    }, { throttled: client => this.notice(client, false, "Aguarde um instante e tente de novo.") });
    this.on(POI_GET, 200, client => { this.sendPoi(client); this.sendOffers(client); });
    // Host only, and a save dropped silently would lose the edit, so the limit is short.
    this.on(POI_SAVE, 50, (client, _actor, command) => {
      try {
        const next = validatePoiScene(command.scene);
        const grid = this.host.grid(), cells = new Set<string>();
        for (const point of next.points) {
          const { x, y } = point.position;
          if (x >= grid.width || y >= grid.height) throw new Error("Há um ponto fora do mapa.");
          if (cells.has(`${x},${y}`)) throw new Error("Já existe um ponto nessa casa.");
          cells.add(`${x},${y}`);
        }
        // Editing a point must not undo what happened to it: a used chest stays used.
        const before = new Map(this.scene.points.map(p => [p.id, p]));
        const points = initialPoiState(next).points.map((runtime, i) => {
          const old = this.poi.points.find(r => r.id === runtime.id);
          if (!old) return runtime;
          const visibilityChanged = before.get(runtime.id)?.visibility !== next.points[i]!.visibility;
          return visibilityChanged ? { ...old, revealed: runtime.revealed } : old;
        });
        this.scene = next;
        // What belonged to a deleted point must not reappear on a new one with the same id.
        const alive = new Set(next.points.map(p => p.id));
        for (const id of this.extras.keys()) if (!alive.has(id)) this.extras.delete(id);
        for (const found of this.seen.values()) for (const id of found.keys()) if (!alive.has(id)) found.delete(id);
        this.poi = { ...this.poi, revision: this.poi.revision + 1, points };
        this.publishPoi();
        this.host.changed();
        this.notice(client, true, "Pontos de interesse salvos.");
      } catch (error) {
        this.notice(client, false, error instanceof Error ? error.message : "Pontos inválidos.");
      }
    });
    this.on(POI_INTERACT, 700, (client, actor, command) => {
      const target = this.scene.points.find(p => p.id === command.poiId);
      // Ids are easy to guess, so a point the party has not found cannot be used.
      if (target && client.sessionId !== this.host.hostId() && !this.host.explored(target.position)) return this.notice(client, false, "Nada acontece.");
      if (this.host.state().paused) return this.notice(client, false, "A mesa está pausada.");
      const member = this.host.memberOf(client.sessionId), extra = this.extras.get(command.poiId);
      const loot = extra && !extra.taken ? extra.items : [], gold = extra && !extra.taken ? extra.gold : 0;
      const result = interact(this.scene, this.poi, this.trusted(client.sessionId, actor), command);
      if (!result.ok) {
        this.sendPoi(client);
        return this.notice(client, false, result.reason === "stale" ? "Algo mudou. Tente de novo." : "Nada acontece.");
      }
      let bag = this.bags.get(member) ?? emptyInventory();
      if (bag.items.length + loot.length > MAX_ITEMS) return this.notice(client, false, "Sua mochila está cheia.");
      for (const item of loot) bag = receive(bag, { to: "", name: item.name, qty: item.qty, coin: "gp", amount: 0, photo: item.photo })!;
      if (gold) bag = receive(bag, { to: "", name: "", qty: 1, coin: "gp", amount: gold })!;
      this.poi = result.state;
      if (loot.length || gold) { extra!.taken = true; this.bags.set(member, bag); this.sendBag(client); this.sendBags(); }
      const messages = [...result.messages];
      this.learn(member, command.poiId, messages);
      this.publishPoi();
      this.host.changed();
      client.send(POI_FOUND, this.found(command.poiId, messages, loot, gold));
      this.notice(client, true, result.messages.join(" ") || "Feito.");
    }, { throttled: client => this.notice(client, false, "Aguarde um instante e tente de novo.") });
    this.on(POI_EXTRA, 200, (client, _actor, command) => {
      const draft = parseExtra(command.extra);
      if (!draft || !this.scene.points.some(p => p.id === draft.poiId)) return this.notice(client, false, "Não foi possível guardar. Confira os itens e a foto.");
      const old = this.extras.get(draft.poiId);
      const image = draft.image === "" ? old?.image : draft.image ?? undefined;
      if (image && !old?.image && [...this.extras.values()].filter(e => e.image).length >= MAX_IMAGES) return this.notice(client, false, `A mesa guarda no máximo ${MAX_IMAGES} fotos.`);
      // New treasure can be picked up again; changing only the photo does not refill the chest.
      const same = !!old && old.gold === draft.gold && JSON.stringify(old.items) === JSON.stringify(draft.items);
      const stored = <T extends { photo?: string }>({ photo, ...thing }: T) => { const id = this.keepPhoto(photo); return { ...thing, ...(id ? { photo: id } : {}) }; };
      this.extras.set(draft.poiId, { items: draft.items.map(stored) as Loot[], gold: draft.gold, taken: same && old.taken, shop: draft.shop.map(stored) as Ware[], open: draft.open, ...(image ? { image } : {}) });
      this.host.changed();
      this.publishPoi();
      this.notice(client, true, "Guardado.");
    }, { throttled: client => this.notice(client, false, "Aguarde um instante e salve de novo.") });
    this.on(POI_IMAGE, 100, (client, _actor, command) => {
      const image = this.extras.get(command.poiId)?.image;
      const point = this.scene.points.find(p => p.id === command.poiId);
      const inSight = !!this.extras.get(command.poiId)?.open && !!point && !!this.poi.points.find(r => r.id === point.id)?.revealed && this.host.explored(point.position);
      const allowed = client.sessionId === this.host.hostId() || inSight || this.seen.get(this.host.memberOf(client.sessionId))?.has(command.poiId);
      if (image && allowed) client.send(POI_IMAGE_DATA, { poiId: command.poiId, image });
    }, { key: command => command.poiId.slice(0, 64) });
    // The master hands a card to everyone at the table, without putting the point on their map.
    this.on(POI_SHOW, 500, (client, _actor, command) => {
      if (!this.scene.points.some(p => p.id === command.poiId)) return;
      for (const other of this.room.clients) {
        if (other === client || !this.host.state().players.get(other.sessionId)) continue;
        const member = this.host.memberOf(other.sessionId), messages = this.seen.get(member)?.get(command.poiId) ?? [];
        this.learn(member, command.poiId, messages);
        other.send(POI_FOUND, this.found(command.poiId, messages, [], 0));
      }
      this.publishPoi();
      this.host.changed();
      this.notice(client, true, "Mostrado aos jogadores.");
    });
    this.on(POI_BUY, 300, (client, actor, command) => {
      const point = this.scene.points.find(p => p.id === command.poiId), member = this.host.memberOf(client.sessionId);
      // Only someone who has already met the seller, and is still standing there.
      const known = this.seen.get(member)?.has(command.poiId) && this.poi.points.find(r => r.id === command.poiId)?.revealed;
      if (!point || !known || steps(this.host.grid().hex, actor, point.position) > point.range) return this.notice(client, false, "Chegue mais perto para comprar.");
      if (this.host.state().paused) return this.notice(client, false, "A mesa está pausada.");
      const extra = this.extras.get(command.poiId), ware = extra?.shop?.[command.index];
      // Name and price must still be what the buyer saw.
      if (!ware || ware.name !== command.name || ware.price !== command.price) { this.sendPoi(client); return this.notice(client, false, "A loja mudou. Confira de novo."); }
      if (!ware.qty) return this.notice(client, false, "Esgotado.");
      const bag = this.bags.get(member) ?? emptyInventory(), coins = pay(bag.coins, ware.price);
      if (!coins) return this.notice(client, false, "Dinheiro insuficiente.");
      const owned = bag.items.findIndex(i => i.name === ware.name && i.photo === ware.photo && !i.slot && !i.attuned && !i.note && i.qty < 999);
      if (owned < 0 && bag.items.length >= MAX_ITEMS) return this.notice(client, false, "Sua mochila está cheia.");
      const items = owned < 0 ? [...bag.items, { name: ware.name, qty: 1, note: "", slot: "" as const, attuned: false, ...(ware.photo ? { photo: ware.photo } : {}) }]
        : bag.items.map((item, i) => i === owned ? { ...item, qty: item.qty + 1 } : item);
      this.bags.set(member, { revision: bag.revision + 1, items, coins });
      extra!.shop = extra!.shop!.map((w, i) => i === command.index ? { ...w, qty: w.qty - 1 } : w);
      this.host.changed();
      this.sendBag(client);
      this.sendBags();
      this.publishPoi();
      this.notice(client, true, `Comprado: ${ware.name}.`);
    }, { throttled: client => this.notice(client, false, "Aguarde um instante e tente de novo.") });
    // A picture reaches only the master, whoever carries the thing, or someone who has met the seller.
    this.on(ITEM_PHOTO_GET, 30, (client, _actor, command) => {
      const image = this.itemPhotos.get(command.id), member = this.host.memberOf(client.sessionId);
      if (!image) return;
      const has = (list: readonly { photo?: string }[] | undefined) => !!list?.some(i => i.photo === command.id);
      const allowed = client.sessionId === this.host.hostId() || has(this.bags.get(member)?.items)
        || [...(this.seen.get(member)?.keys() ?? [])].some(id => has(this.extras.get(id)?.shop));
      if (allowed) client.send(ITEM_PHOTO_DATA, { id: command.id, image });
    }, { key: command => ITEM_PHOTO_ID.test(command.id) ? command.id : undefined });
    this.on(SELL_ASK, 300, (client, actor, command) => {
      const member = this.host.memberOf(client.sessionId), point = this.nearVendor(client, actor, command.poiId);
      if (!point) return;
      const item = this.bags.get(member)?.items[command.index];
      if (!item || item.name !== command.name) return this.notice(client, false, "Sua mochila mudou. Confira de novo.");
      if (this.offers.some(o => o.member === member && o.poiId === point.id && o.item === item.name)) return this.notice(client, false, "Você já ofereceu isso.");
      if (this.offers.filter(o => o.member === member).length >= MAX_OFFERS_EACH) return this.notice(client, false, "Resolva as ofertas abertas antes.");
      this.offers.push({ id: randomUUID(), member, poiId: point.id, item: item.name, price: null });
      this.sendOffers();
      this.notice(client, true, "Oferta feita. Aguarde o preço.");
    }, { throttled: client => this.notice(client, false, "Aguarde um instante e tente de novo.") });
    this.on(SELL_PRICE, 100, (_client, _actor, command) => {
      const offer = this.offers.find(o => o.id === command.id);
      if (offer) offer.price = command.price;
      this.sendOffers();
    });
    // The master refuses, or the player gives up.
    this.on(SELL_DROP, 100, (client, _actor, command) => {
      const gm = client.sessionId === this.host.hostId(), member = this.host.memberOf(client.sessionId);
      this.offers = this.offers.filter(o => o.id !== command.id || (!gm && o.member !== member));
      this.sendOffers();
    });
    this.on(SELL_ACCEPT, 300, (client, actor, command) => {
      const member = this.host.memberOf(client.sessionId), offer = this.offers.find(o => o.id === command.id && o.member === member);
      // The price accepted must be the one still on the table.
      if (!offer || offer.price === null || offer.price !== command.price) { this.sendOffers(); return this.notice(client, false, "A oferta mudou. Confira de novo."); }
      if (!this.nearVendor(client, actor, offer.poiId)) return;
      const bag = this.bags.get(member) ?? emptyInventory();
      // What is worn or attuned is given up last.
      const spare = bag.items.findIndex(i => i.name === offer.item && !i.slot && !i.attuned);
      const at = spare >= 0 ? spare : bag.items.findIndex(i => i.name === offer.item);
      this.offers = this.offers.filter(o => o !== offer);
      this.sendOffers();
      if (at < 0) return this.notice(client, false, "Você não tem mais esse item.");
      const items = bag.items.flatMap((item, i) => i !== at ? [item] : item.qty > 1 ? [{ ...item, qty: item.qty - 1 }] : []);
      this.bags.set(member, { revision: bag.revision + 1, items, coins: earn(bag.coins, offer.price) });
      this.host.changed();
      this.sendBag(client);
      this.sendBags();
      this.notice(client, true, `Vendido: ${offer.item}.`);
    }, { throttled: client => this.notice(client, false, "Aguarde um instante e tente de novo.") });
    const isMusic = (id: string) => Object.hasOwn(MUSIC, id) || this.sound.files.some(f => f.id === id && f.kind === "music");
    this.on(AUDIO_GET, 200, client => client.send(AUDIO_STATE, this.sound));
    this.on(AUDIO_PLAY, 100, (_client, _actor, command) => {
      const { channel, id } = command;
      if (channel === "music" && (id === null || isMusic(id))) this.setSound({ music: id, turn: this.sound.turn + 1 });
      if (channel === "ambience" && (id === null || Object.hasOwn(AMBIENCE, id))) this.setSound({ ambience: id });
    }, { key: command => command.channel.slice(0, 10) });
    this.on(AUDIO_QUEUE, 50, (_client, _actor, command) => this.setSound({ queue: [...new Set(command.queue)].filter(isMusic), shuffle: command.shuffle }));
    // The master's browser says a track has ended; the turn number makes a repeat harmless.
    this.on(AUDIO_NEXT, 500, (_client, _actor, command) => {
      const { music, queue, shuffle } = this.sound;
      if (command.turn !== this.sound.turn || !music) return;
      const others = queue.filter(id => id !== music);
      const next = shuffle ? others[Math.floor(Math.random() * others.length)] : queue[(queue.indexOf(music) + 1) % queue.length];
      this.setSound({ music: next ?? music, turn: this.sound.turn + 1 });
    });
    this.on(AUDIO_SFX, 200, (_client, _actor, command) => {
      if (!Object.hasOwn(EFFECTS, command.id) && !this.sound.files.some(f => f.id === command.id && f.kind === "effect")) return;
      for (const other of this.room.clients) other.send(AUDIO_SFX, { id: command.id });
    });
    this.on(AUDIO_ADD, 1000, (client, _actor, command) => {
      const name = command.name.trim();
      if (!name || (command.kind !== "music" && command.kind !== "effect") || !isAudioData(command.data)) return this.notice(client, false, "Use um áudio (mp3, ogg, wav ou m4a) de até 5 MB.");
      if (this.sound.files.length >= MAX_AUDIO_FILES) return this.notice(client, false, `A mesa guarda no máximo ${MAX_AUDIO_FILES} áudios.`);
      const id = `audio-${randomUUID().replaceAll("-", "")}`, kind = command.kind;
      try { this.host.audio.put(id, command.data); }
      catch { return this.notice(client, false, "Não foi possível guardar o áudio no computador do mestre."); }
      this.setSound({ files: [...this.sound.files, { id, name, kind }], ...(kind === "music" ? { queue: [...this.sound.queue, id] } : {}) });
      this.notice(client, true, "Áudio adicionado.");
    }, { throttled: client => this.notice(client, false, "Aguarde um instante e envie de novo.") });
    this.on(AUDIO_REMOVE, 100, (_client, _actor, command) => {
      if (!this.sound.files.some(f => f.id === command.id)) return;
      this.host.audio.remove(command.id);
      const { music } = this.sound;
      this.setSound({ files: this.sound.files.filter(f => f.id !== command.id), queue: this.sound.queue.filter(q => q !== command.id), music: music === command.id ? null : music });
    });
    this.on(AUDIO_FILE, 200, (client, _actor, command) => {
      const data = this.sound.files.some(f => f.id === command.id) ? this.host.audio.get(command.id) : undefined;
      if (data) client.send(AUDIO_DATA, { id: command.id, data });
    }, { key: command => this.sound.files.some(f => f.id === command.id) ? command.id : undefined });
    this.on(TOKEN_LIST, 200, client => this.sendTokens(client));
    this.on(TOKEN_IMAGE, 30, (client, _actor, command) => {
      // Only a token this session can see right now.
      const entry = this.tokenEntries(client.sessionId).find(e => e.hash === command.hash);
      const found = entry && this.tokens.get(entry.fighter);
      if (found) client.send(TOKEN_DATA, { hash: found.hash, image: found.image });
    }, { key: command => /^[0-9a-f]{32}$/.test(command.hash) ? command.hash : undefined });
    this.on(TOKEN_SET, 300, (client, _actor, command) => {
      const gm = client.sessionId === this.host.hostId();
      const fighters = this.host.fighters(client.sessionId);
      // The master changes any token; a player only their own.
      if (!fighters.some(f => f.id === command.id) || (!gm && command.id !== this.host.memberOf(client.sessionId))) return this.notice(client, false, "Esse token não é seu.");
      if (command.image === null) this.tokens.delete(command.id);
      else {
        if (!isTokenImage(command.image)) return this.notice(client, false, "Não consegui usar essa foto.");
        // Make room by forgetting tokens that are no longer in the fight list.
        if (!this.tokens.has(command.id) && this.tokens.size >= MAX_TOKEN_IMAGES) {
          const alive = new Set(this.host.fighters(this.host.hostId() ?? "").map(f => f.id));
          for (const key of this.tokens.keys()) if (!alive.has(key)) this.tokens.delete(key);
          if (this.tokens.size >= MAX_TOKEN_IMAGES) return this.notice(client, false, "A mesa não comporta mais imagens de token.");
        }
        this.tokens.set(command.id, { hash: randomUUID().replaceAll("-", ""), image: command.image });
      }
      this.host.changed();
      this.publishTokens();
    }, { throttled: client => this.notice(client, false, "Aguarde um instante e tente de novo.") });
    this.on(ART_LIST, 200, client => this.sendArt(client));
    this.on(ART_ADD, 300, (client, _actor, command) => {
      const draft = parseArt(command.art);
      if (!draft) return this.notice(client, false, "Dê um nome e escolha uma foto.");
      if (this.art.length >= MAX_ART) return this.notice(client, false, `O álbum guarda no máximo ${MAX_ART} fotos.`);
      this.art = [...this.art, { id: randomUUID(), ...draft, shown: false }];
      this.artChanged();
      this.notice(client, true, "Foto guardada no álbum.");
    }, { throttled: client => this.notice(client, false, "Aguarde um instante e salve de novo.") });
    this.on(ART_REMOVE, 100, (_client, _actor, command) => {
      this.art = this.art.filter(a => a.id !== command.id);
      this.artChanged();
    });
    this.on(ART_SHOW, 500, (client, _actor, command) => {
      const found = this.art.find(a => a.id === command.id);
      if (!found) return;
      found.shown = true;
      this.artChanged();
      for (const other of this.room.clients) {
        if (other === client || !this.host.state().players.get(other.sessionId)) continue;
        other.send(ART_SHOWN, { id: found.id, name: found.name, image: found.image });
      }
      this.notice(client, true, "Mostrado aos jogadores.");
    });
    // Unshown pictures answer only to the master.
    this.on(ART_IMAGE, 30, (client, _actor, command) => {
      const found = this.art.find(a => a.id === command.id);
      if (found && (found.shown || client.sessionId === this.host.hostId())) client.send(ART_DATA, { id: found.id, image: found.image });
    }, { key: command => this.art.some(a => a.id === command.id) ? command.id : undefined });
    this.on(POI_OVERRIDE, 200, (client, actor, command) => {
      const result = overridePoi(this.scene, this.poi, this.trusted(client.sessionId, actor), command.poiId, command.operation, command.expectedRevision);
      if (!result.ok) { this.sendPoi(client); return this.notice(client, false, "Operação indisponível."); }
      this.poi = result.state;
      this.publishPoi();
      this.host.changed();
    });
  }

  private announce(client: Client, requestId: string, recordId: string) {
    const visible = this.ledger.get(recordId, this.viewer(client));
    client.send(DICE_RESULT, { id: requestId, ...(visible ? { record: this.named(visible) } : {}) });
    for (const other of this.room.clients) this.sendDice(other);
    this.host.changed();
  }
  private sendBag(client: Client) {
    client.send(INV_VIEW, this.bags.get(this.host.memberOf(client.sessionId)) ?? emptyInventory());
    if (client.sessionId === this.host.hostId()) this.sendBags();
  }
  /** Other people's belongings leave the server only towards the host. */
  private sendBags() {
    const gm = this.room.clients.find(c => c.sessionId === this.host.hostId());
    if (!gm) return;
    gm.send(INV_PARTY, this.room.clients.flatMap(client => {
      const actor = this.host.state().players.get(client.sessionId);
      return client !== gm && actor ? [{ id: client.sessionId, name: actor.name, inventory: this.bags.get(this.host.memberOf(client.sessionId)) ?? emptyInventory() }] : [];
    }));
  }
  /** A character can only trade with a seller they have met and are standing by. */
  private nearVendor(client: Client, actor: Actor, poiId: string) {
    const point = this.scene.points.find(p => p.id === poiId);
    const known = point?.kind === "npc" && this.seen.get(this.host.memberOf(client.sessionId))?.has(poiId) && this.poi.points.find(r => r.id === poiId)?.revealed;
    if (!point || !known || steps(this.host.grid().hex, actor, point.position) > point.range) return void this.notice(client, false, "Chegue mais perto do vendedor.");
    if (this.host.state().paused) return void this.notice(client, false, "A mesa está pausada.");
    return point;
  }
  sendOffers(only?: Client) {
    for (const client of only ? [only] : this.room.clients) {
      const gm = client.sessionId === this.host.hostId(), member = this.host.memberOf(client.sessionId);
      const names = new Map(this.host.players().map(id => [this.host.memberOf(id), this.host.state().players.get(id)?.name ?? "Jogador"]));
      client.send(SELL_OFFERS, this.offers.filter(o => gm || o.member === member).map((o): Offer => ({
        id: o.id, poiId: o.poiId, item: o.item, price: o.price, mine: o.member === member,
        seller: names.get(o.member) ?? "Jogador ausente", vendor: this.scene.points.find(p => p.id === o.poiId)?.label ?? "Vendedor",
      })));
    }
  }
  private setSound(patch: Partial<AudioState>) {
    this.sound = { ...this.sound, ...patch };
    this.host.changed();
    for (const client of this.room.clients) client.send(AUDIO_STATE, this.sound);
  }
  private tokenEntries(sessionId: string): TokenEntry[] {
    const visible = this.host.fighters(sessionId), foes = visible.filter(f => f.kind === "npc").map(f => [f.id, f.id] as const);
    const heroes = this.host.players().map(id => [id, this.host.memberOf(id)] as const);
    return [...foes, ...heroes].flatMap(([id, fighter]) => { const art = this.tokens.get(fighter); return art ? [{ id, fighter, hash: art.hash }] : []; });
  }
  sendTokens(client: Client) { client.send(TOKEN_ENTRIES, this.tokenEntries(client.sessionId)); }
  publishTokens() { for (const client of this.room.clients) this.sendTokens(client); }
  private sendArt(client: Client) {
    const gm = client.sessionId === this.host.hostId();
    client.send(ART_ENTRIES, this.art.filter(a => gm || a.shown).map(({ image: _, ...entry }): ArtEntry => entry));
  }
  private artChanged() {
    this.host.changed();
    for (const client of this.room.clients) this.sendArt(client);
  }
  private usedPhotos() {
    const things = [...this.bags.values()].flatMap(b => b.items as readonly { photo?: string }[])
      .concat([...this.extras.values()].flatMap(e => [...e.items, ...(e.shop ?? [])]));
    return new Set(things.map(t => t.photo));
  }
  /** Returns the id to store, or undefined when there is no picture or no room for another. */
  private keepPhoto(ref: string | undefined) {
    if (!ref) return;
    if (ITEM_PHOTO_ID.test(ref)) return this.itemPhotos.has(ref) ? ref : undefined;
    const same = [...this.itemPhotos].find(([, image]) => image === ref);
    if (same) return same[0];
    if (this.itemPhotos.size >= MAX_ITEM_PHOTOS) {
      const used = this.usedPhotos();
      for (const id of this.itemPhotos.keys()) if (!used.has(id)) this.itemPhotos.delete(id);
      if (this.itemPhotos.size >= MAX_ITEM_PHOTOS) return;
    }
    const id = `foto:${randomUUID().replaceAll("-", "")}`;
    this.itemPhotos.set(id, ref);
    return id;
  }
  private learn(member: string, poiId: string, messages: string[]) {
    const found = this.seen.get(member) ?? new Map<string, string[]>();
    found.set(poiId, messages);
    this.seen.set(member, found);
  }
  private found(poiId: string, messages: readonly string[], items: readonly Loot[], gold: number): Found {
    const point = this.scene.points.find(p => p.id === poiId)!, image = this.extras.get(poiId)?.image;
    return { poiId, title: point.label, text: point.publicText, messages, items, gold, ...(image ? { image } : {}) };
  }
  private sendNotes(client: Client) {
    const viewer = this.host.memberOf(client.sessionId), gm = client.sessionId === this.host.hostId();
    client.send(NOTE_VIEW, this.notes.filter(n => gm || n.shared)
      .map(({ by, ...note }): Note => ({ ...note, editable: gm || by === viewer })));
  }
  private sendChat(client: Client) {
    const viewer = this.host.memberOf(client.sessionId), gm = client.sessionId === this.host.hostId();
    client.send(CHAT_HISTORY, this.chat.filter(m => gm || m.to === null || m.from === viewer || m.to === viewer)
      .map(({ from, to: _to, ...message }): ChatMessage => ({ ...message, mine: from === viewer })));
  }
  sheetOf(memberId: string): Sheet | undefined { return this.sheets.get(memberId); }

  /** Called only after the master completes a long rest outside combat. */
  openRestPreparation(){
    this.preparation.clear();
    for(const [id,sheet] of this.sheets)if(sheet.hero&&planRestPreparation(sheet).classes.length) this.preparation.set(id,randomUUID());
    for(const client of this.room.clients)this.sendPreparation(client);
    this.host.changed();
  }
  /** Close the window before further adventuring; never reveal another member's token. */
  closeRestPreparation(memberId?:string){
    if(memberId!==undefined){
      if(!this.preparation.delete(memberId))return;
      for(const client of this.room.clients)if(this.host.memberOf(client.sessionId)===memberId)this.sendPreparation(client);
    }else{
      if(!this.preparation.size)return;
      this.preparation.clear();
      for(const client of this.room.clients)this.sendPreparation(client);
    }
    this.host.changed();
  }
  private sendPreparation(client:Client){
    const ticket=this.preparation.get(this.host.memberOf(client.sessionId));
    client.send(PREPARATION_VIEW,ticket?{ticket}:null);
  }

  private storeSheet(client: Client, sheet: Sheet) {
    this.sheets.set(this.host.memberOf(client.sessionId), sheet);
    this.host.changed();
    this.sendSheet(client);
    this.sendParty();
  }
  private sendSheet(client: Client) {
    client.send(SHEET_VIEW, this.sheets.get(this.host.memberOf(client.sessionId)) ?? null);
    this.sendPreparation(client);
    if (client.sessionId === this.host.hostId()) this.sendParty();
  }
  /** Other people's sheets leave the server only towards the host. */
  private sendParty() {
    const gm = this.room.clients.find(c => c.sessionId === this.host.hostId());
    if (!gm) return;
    gm.send(SHEET_PARTY, this.room.clients.flatMap(client => {
      const id = this.host.memberOf(client.sessionId), sheet = this.sheets.get(id), actor = this.host.state().players.get(client.sessionId);
      return client !== gm && sheet && actor ? [{ id, name: actor.name, sheet }] : [];
    }));
  }

  forgetSprite(sessionId: string) { this.sprites.delete(this.host.memberOf(sessionId)); }
  /** A remembered member keeps sprite and items for next time; a guest does not. */
  remove(sessionId: string, remembered: boolean) {
    if (!remembered) {
      this.forgetSprite(sessionId);
      this.sheets.delete(this.host.memberOf(sessionId));
      this.preparation.delete(this.host.memberOf(sessionId));
      this.bags.delete(this.host.memberOf(sessionId));
      this.seen.delete(this.host.memberOf(sessionId));
      this.returnItems(this.host.memberOf(sessionId));
    }
    for (const key of this.last.keys()) if (key.startsWith(sessionId + " ")) this.last.delete(key);
  }
  forget(memberId: string) {
    this.sprites.delete(memberId);
    this.sheets.delete(memberId);
    this.preparation.delete(memberId);
    this.bags.delete(memberId);
    this.seen.delete(memberId);
    this.returnItems(memberId);
  }
  snapshot(members: ReadonlySet<string>): FeatureSnapshot {
    const rolls = this.ledger.history({ actorId: "", isGM: true }, 100).map(record => this.named(record));
    return {
      sprites: [...this.sprites].filter(([id]) => members.has(id)),
      sheets: [...this.sheets].filter(([id]) => members.has(id)),
      preparation:[...this.preparation].filter(([id])=>members.has(id)),
      chat: this.chat,
      notes: this.notes,
      inventories: [...this.bags].filter(([id]) => members.has(id)),
      art: this.art,
      audio: this.sound,
      tokens: [...this.tokens],
      poiExtras: [...this.extras],
      itemPhotos: [...this.itemPhotos].filter(([id]) => this.usedPhotos().has(id)),
      poiSeen: [...this.seen].filter(([id]) => members.has(id)).map(([id, found]) => [id, [...found]]),
      scene: this.scene, poi: this.poi, rolls: [...rolls, ...this.past].slice(0, 100),
    };
  }
  restore(saved: FeatureSnapshot) {
    this.sprites = new Map(saved.sprites);
    this.scene = validatePoiScene(saved.scene);
    this.poi = saved.poi;
    this.past = saved.rolls;
    this.chat = saved.chat ?? [];
    this.notes = saved.notes ?? [];
    this.bags = new Map(saved.inventories ?? []);
    this.sheets = new Map(saved.sheets ?? []);
    this.preparation = new Map(Array.isArray(saved.preparation)?saved.preparation.slice(0,32).filter((pair):pair is [string,string]=>Array.isArray(pair)&&pair.length===2&&typeof pair[0]==="string"&&this.sheets.has(pair[0])&&isPreparationTicket(pair[1])):[]);
    this.extras = new Map(saved.poiExtras ?? []);
    this.itemPhotos = new Map(saved.itemPhotos ?? []);
    this.art = saved.art ?? [];
    this.sound = saved.audio ?? SILENCE;
    this.tokens = new Map(saved.tokens ?? []);
    this.seen = new Map((saved.poiSeen ?? []).map(([id, found]) => [id, new Map(found)]));
  }
  /** A guest cannot come back to the same inventory, so
   *  their items go back to the points that granted them. */
  private returnItems(memberId: string) {
    const items = this.poi.inventories.find(i => i.actorId === memberId)?.items;
    if (!items?.length) return;
    const sources = new Set(this.scene.points.filter(p => p.actions.some(a => a.type === "grantItem" && items.includes(a.itemId))).map(p => p.id));
    this.poi = {
      ...this.poi, revision: this.poi.revision + 1,
      inventories: this.poi.inventories.filter(i => i.actorId !== memberId),
      points: this.poi.points.map(r => sources.has(r.id) ? { ...r, used: false } : r),
    };
    this.publishPoi();
  }
  stashScene(foes: readonly string[]): SceneStash {
    const used = new Set([...this.extras.values()].flatMap(e => [...e.items, ...e.shop ?? []]).map(i => (i as { photo?: string }).photo));
    return {
      scene: this.scene, poi: { ...this.poi, inventories: [] }, extras: [...this.extras],
      seen: [...this.seen].map(([id, found]) => [id, [...found]]),
      photos: [...this.itemPhotos].filter(([id]) => used.has(id)),
      tokens: foes.flatMap((id): [string, TokenArt][] => { const art = this.tokens.get(id); this.tokens.delete(id); return art ? [[id, art]] : []; }),
    };
  }
  /** Brings a place's points back. What each character carries stays with the character. */
  loadScene(saved: SceneStash) {
    this.offers = [];
    this.sendOffers();
    this.scene = validatePoiScene(saved.scene);
    this.extras = new Map(saved.extras);
    this.seen = new Map(saved.seen.map(([id, found]) => [id, new Map(found)]));
    for (const [id, photo] of saved.photos) this.itemPhotos.set(id, photo);
    for (const [id, art] of saved.tokens) this.tokens.set(id, art);
    this.poi = { ...saved.poi, inventories: this.poi.inventories, revision: this.poi.revision + 1 };
    this.publishPoi();
  }
  /** A new map makes old positions meaningless. */
  resetScene() {
    this.offers = [];
    this.sendOffers();
    this.scene = emptyScene();
    this.extras.clear();
    this.seen.clear();
    this.poi = { ...initialPoiState(this.scene), revision: this.poi.revision + 1 };
    this.publishPoi();
  }

  private on<K extends TableCommand["type"]>(type: K, cooldown: number, handler: Handler<K>, options: {
    key?: (command: Extract<TableCommand, { type: K }>) => string | undefined;
    throttled?: (client: Client) => void;
  } = {}) {
    this.room.onMessage(type, (client: Client, message: unknown) => {
      const command = parseTableCommand(type, message);
      const actor = this.host.state().players.get(client.sessionId);
      if (command?.type !== type || !actor || !mayExecute(command, client.sessionId, this.host.hostId(), actor.connected)) return;
      const typed = command as Extract<TableCommand, { type: K }>;
      const key = options.key ? options.key(typed) : "";
      if (key === undefined) return;
      const slot = `${client.sessionId} ${type} ${key}`, now = Date.now();
      if (now - (this.last.get(slot) ?? 0) < cooldown) return options.throttled?.(client);
      this.last.set(slot, now);
      handler(client, actor, typed);
    });
  }
  private trusted(id: string, actor: Actor): TrustedActor {
    return { id: this.host.memberOf(id), role: id === this.host.hostId() ? "gm" : "player", position: { x: actor.x, y: actor.y }, hex: this.host.grid().hex };
  }
  private viewer(client: Client) { return { actorId: this.host.memberOf(client.sessionId), isGM: client.sessionId === this.host.hostId() }; }
  private named(record: RollRecord) { const label = this.labels.get(record.id);
    return { ...record, actorName: this.rollers.get(record.id) ?? "Aventureiro", ...(label ? { label } : {}) } as NamedRoll; }
  private sendDice(client: Client) {
    const viewer = this.viewer(client);
    const rolls = [...this.ledger.history(viewer, 30).map(record => this.named(record)), ...this.past.filter(record => canView(record, viewer))];
    client.send(DICE_HISTORY, rolls.slice(0, 30));
  }
  private notice(client: Client, ok: boolean, text: string) { client.send(NOTICE, { ok, text }); }
  /** Each client gets only its own projection; the full scene goes to the host alone. */
  private sendPoi(client: Client) {
    const member = this.host.memberOf(client.sessionId);
    const view = projectPoi(this.scene, this.poi, member);
    const gm = client.sessionId === this.host.hostId();
    const points = gm ? view.points : view.points.filter(p => this.host.explored(p.position));
    const cards: Record<string, Discovery> = {};
    for (const point of points) {
      const messages = this.seen.get(member)?.get(point.id);
      const extra = this.extras.get(point.id), hasImage = !!extra?.image;
      if (messages || gm || (extra?.open && hasImage)) cards[point.id] = { messages: messages ?? [], hasImage, shop: messages || gm ? extra?.shop ?? [] : [] };
    }
    client.send(POI_VIEW, { ...view, points, cards });
    if (!gm) return;
    const extras: Record<string, ExtraInfo> = Object.fromEntries([...this.extras].map(([id, e]) => [id, { items: e.items, gold: e.gold, taken: e.taken, hasImage: !!e.image, shop: e.shop ?? [], open: !!e.open }]));
    client.send(POI_GM, { scene: this.scene, state: this.poi, extras });
  }
  publishPoi() { for (const client of this.room.clients) this.sendPoi(client); }
}
