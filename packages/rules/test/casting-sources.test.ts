import { test } from "node:test";
import assert from "node:assert/strict";
import { emptySheet, type Sheet } from "../../protocol/src/index.ts";
import { NO_HERO } from "../src/progression/choices.ts";
import { castingSourcesFor, resolveCastingSource } from "../src/progression/casting-sources.ts";

/** Every independently gained source of the same spell keeps its own attribute. */
const sheet: Sheet = {
  ...emptySheet(), classId:"wizard",level:4,
  abilities:{str:10,dex:10,con:12,int:18,wis:14,cha:16},
  hero:{...NO_HERO,species:"elf",lineage:"elven-lineage-high-elf",
    classHistory:["wizard","wizard","cleric","cleric"],
    classProgress:{wizard:{subclass:"",lists:{spells:["detect-magic"],book:["detect-magic","shield"]}},cleric:{subclass:"",lists:{spells:["detect-magic"]}}},
    lists:{feats:["magic-initiate"],spells:["detect-magic"],book:["detect-magic","shield"],extraSpells:["detect-magic"],extraCantrips:["guidance"],options:[
      "magic-initiate:druid","magic-initiate-druid:cha","magic-initiate-spell:druid:detect-magic","magic-initiate-cantrip:druid:guidance","species-casting:wis",
    ]},
  },
};

test("multiclass, feat and species spell sources keep separate attributes and free uses", () => {
  const found=castingSourcesFor(sheet,"detect-magic");
  assert.deepEqual(found.map(s=>[s.id,s.ability,s.modifier,s.freeUseKey]),[
    ["class:wizard","int",4,undefined], ["class:cleric","wis",2,undefined],
    ["feat:magic-initiate:druid","cha",3,"magic-initiate:druid"], ["species","wis",2,undefined],
  ]);
  assert.equal(resolveCastingSource(sheet,"detect-magic")?.id,"class:wizard");
  assert.equal(resolveCastingSource(sheet,"detect-magic","class:cleric")?.modifier,2);
  assert.equal(resolveCastingSource(sheet,"detect-magic","feat:magic-initiate:druid","magic-initiate:druid")?.modifier,3);
  assert.equal(resolveCastingSource(sheet,"detect-magic",undefined,"magic-initiate:druid")?.id,"feat:magic-initiate:druid");
});

test("source selection refuses forged grants, mismatched free-use keys, and unprepared spellbook-only entries", () => {
  assert.equal(resolveCastingSource(sheet,"detect-magic","class:warlock"),undefined);
  assert.equal(resolveCastingSource(sheet,"detect-magic","class:cleric","magic-initiate:druid"),undefined);
  assert.equal(resolveCastingSource(sheet,"detect-magic",undefined,"magic-initiate:wizard"),undefined);
  assert.equal(resolveCastingSource(sheet,"guidance",undefined,"magic-initiate:druid"),undefined);
  assert.equal(resolveCastingSource(sheet,"guidance")?.ability,"cha");
  assert.equal(resolveCastingSource(sheet,"shield"),undefined);
  const legacy:Sheet={...sheet,hero:{...sheet.hero!,lists:{...sheet.hero!.lists,options:["magic-initiate:druid","magic-initiate-druid:cha","species-casting:wis"]}}};
  assert.ok(!castingSourcesFor(legacy,"detect-magic").some(s=>s.freeUseKey));
  assert.equal(resolveCastingSource(legacy,"guidance"),undefined);
});
