import {useEffect,useState} from "react";
import {loadSrd2024} from "../../../../../packages/rules/src/srd2024.ts";
import type {SpellTexts} from "./ChoicePanel.tsx";

/** Spell descriptions, fetched only while a screen shows spells. Cards work without them. */
export function useSpellTexts(wanted:boolean):SpellTexts|undefined{
  const [texts,setTexts]=useState<SpellTexts>();
  useEffect(()=>{
    if(!wanted||texts)return;
    let live=true;
    loadSrd2024().then(list=>{if(live)setTexts(new Map(list.flatMap(s=>s.source.kind==="srd"?[[s.source.recordKey,s] as const,[s.id,s] as const]:[])));},()=>{});
    return ()=>{live=false;};
  },[wanted,texts]);
  return texts;
}
