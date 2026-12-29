// Serializable declaration schema. No scripts, expressions, callbacks or implicit event chaining.
export type Point = Readonly<{x:number;y:number}>;
export type Visibility = "public" | "hidden";
export type PoiKind = "chest" | "door" | "npc" | "sign" | "puzzle";
export type Condition =
  | Readonly<{type:"hasItem";itemId:string}>
  | Readonly<{type:"flag";flagId:string}>
  | Readonly<{type:"answer";value:string}>
  | Readonly<{type:"all"|"any";conditions:readonly Condition[]}>;
export type Action =
  | Readonly<{type:"grantItem"|"consumeItem";itemId:string}>
  | Readonly<{type:"setFlag";flagId:string}>
  | Readonly<{type:"reveal"|"open";poiId:string}>
  | Readonly<{type:"message";text:string}>;
export type Poi = Readonly<{
  id:string; kind:PoiKind; position:Point; range:number; visibility:Visibility;
  label:string; publicText:string; gmNotes:string;
  // The trigger is a click interaction; an optional condition determines success.
  condition?:Condition; actions:readonly Action[]; once:boolean;
}>;
export type PoiScene = Readonly<{schemaVersion:1;id:string;points:readonly Poi[]}>;
export type PoiRuntime = Readonly<{id:string;revealed:boolean;open:boolean;used:boolean}>;
export type ActorInventory = Readonly<{actorId:string;items:readonly string[]}>;
export type PoiState = Readonly<{
  revision:number; points:readonly PoiRuntime[]; inventories:readonly ActorInventory[]; flags:readonly string[];
}>;
export type TrustedActor = Readonly<{id:string;role:"gm"|"player";position:Point;hex?:boolean}>;
export type PublicPoi = Readonly<{
  id:string;kind:PoiKind;position:Point;range:number;label:string;text:string;open:boolean;used:boolean;
}>;
export type PublicView = Readonly<{revision:number;points:readonly PublicPoi[];items:readonly string[]}>;
