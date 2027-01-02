import assert from "node:assert/strict";
import test from "node:test";
import { COMBAT_SPELLS } from "../../../packages/protocol/src/index.ts";
import { spellSound } from "../../web/src/core/spell-sound.ts";

test("every combat spell sounds like its element", () => {
  const sounds = Object.fromEntries(COMBAT_SPELLS.map(s => [s.id, spellSound(s)]));
  assert.deepEqual(sounds, {
    "fire-bolt": "fire", "ray-of-frost": "cold", "sacred-flame": "radiant", "magic-missile": "force",
    "guiding-bolt": "radiant", "cure-wounds": "heal", "healing-word": "heal",
  });
  assert.equal(spellSound({ color: "#d5b575", visual: "burst" }), "burst");
});
