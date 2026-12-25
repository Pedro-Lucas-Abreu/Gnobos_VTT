/**
 * Network-safe reference to a modular appearance, shaped like CORE's AppearanceRefV1.
 * The id carries only catalog choices and colors: no images, credits or free text.
 */
import {validateAppearance} from "./appearance.ts";
import type {Appearance,ModularAppearance} from "./appearance.ts";

export type AppearanceRef = Readonly<{schemaVersion:1;appearanceId:string}>;
export const MAX_APPEARANCE_ID=96;
const CATALOG="gnobos-original-v1";

export function encodeAppearanceId(appearance:Appearance):string{
  const a=validateAppearance(appearance);
  // Imported sprites need server-side pixel validation and storage before they can be shared.
  if(a.kind!=="modular")throw new Error("Sprites importados ainda não podem ser compartilhados na mesa.");
  const colors=[a.skinColor,a.hairColor,a.outfitColor,a.accentColor].map(c=>c.slice(1));
  return CATALOG+":"+[a.species,a.hair,a.outfit,a.weapon,a.accessory,...colors].join(".");
}

/** Accepts only the canonical form, so equal appearances always have equal ids. */
export function decodeAppearanceId(id:unknown):ModularAppearance{
  const invalid=()=>new Error("Referência de aparência inválida.");
  if(typeof id!=="string"||id.length>MAX_APPEARANCE_ID||!id.startsWith(CATALOG+":"))throw invalid();
  const parts=id.slice(CATALOG.length+1).split(".");
  if(parts.length!==9)throw invalid();
  const [species,hair,outfit,weapon,accessory,skin,hairColor,outfitColor,accent]=parts;
  const a=validateAppearance({
    schemaVersion:1,kind:"modular",catalogId:CATALOG,species,hair,outfit,weapon,accessory,
    skinColor:"#"+skin,hairColor:"#"+hairColor,outfitColor:"#"+outfitColor,accentColor:"#"+accent
  }) as ModularAppearance;
  if(encodeAppearanceId(a)!==id)throw invalid();
  return a;
}

export function toAppearanceRef(appearance:Appearance):AppearanceRef{
  return {schemaVersion:1,appearanceId:encodeAppearanceId(appearance)};
}

/** Parses untrusted input; extra fields are ignored and never returned. */
export function fromAppearanceRef(input:unknown):ModularAppearance{
  const v=input as {schemaVersion?:unknown;appearanceId?:unknown}|null|undefined;
  if(!v||typeof v!=="object"||v.schemaVersion!==1)throw new Error("Referência de aparência inválida.");
  return decodeAppearanceId(v.appearanceId);
}
