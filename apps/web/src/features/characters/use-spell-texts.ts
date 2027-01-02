import {useEffect,useState} from "react";
import {spellRecordKey} from "../../../../../packages/rules/src/spells.ts";
import {loadSpellCatalog2024} from "../../../../../packages/rules/src/srd2024.ts";
import type {SpellTexts} from "./ChoicePanel.tsx";

/** Spell descriptions, fetched only while a screen shows spells. Cards work without them. */
export function useSpellTexts(wanted:boolean):SpellTexts|undefined{
  const [texts,setTexts]=useState<SpellTexts>();
  useEffect(()=>{
    if(!wanted||texts)return;
    let live=true;
    loadSpellCatalog2024().then(list => {
      if (!live) return;
      setTexts(new Map(list.flatMap(s => [[spellRecordKey(s), s] as const, [s.id, s] as const])));
    }, () => {});
    return ()=>{live=false;};
  },[wanted,texts]);
  return texts;
}
