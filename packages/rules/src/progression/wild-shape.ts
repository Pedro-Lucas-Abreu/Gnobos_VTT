import {BEASTS} from "./catalog.ts";
import type {Option} from "./choices.ts";

/** Wild Shape limits are determined by Druid level, never total character level. */
export function wildShapeCr(level:number,subclass:string):number {
  return subclass==="hb-s-druid-moon"&&level>=3?Math.floor(level/3):level>=8?1:level>=4?0.5:0.25;
}
export function wildShapeOptions(level:number,subclass:string,known:readonly string[]=[]):Option[]{
  const cr=wildShapeCr(level,subclass),moon=subclass==="hb-s-druid-moon"&&level>=3;
  return [...BEASTS.values()].sort((a,b)=>a.cr-b.cr).map(b=>({
    id:b.id,name:b.name,summary:b.fly?"Voa":"",group:`ND ${b.cr===0.125?"1/8":b.cr===0.25?"1/4":b.cr===0.5?"1/2":b.cr}`,
    ...(known.includes(b.id)?{locked:"Você já conhece"}:b.cr>cr?{locked:moon?(b.cr>6?"ND acima do limite de Forma Selvagem":`Exige nível ${Math.ceil(b.cr)*3} de Druida da Lua`):b.cr>1?"Forte demais para Forma Selvagem":`Exige nível ${b.cr>0.5?8:4}`}:b.fly&&level<8?{locked:"Formas que voam exigem nível 8"}:{})
  }));
}
