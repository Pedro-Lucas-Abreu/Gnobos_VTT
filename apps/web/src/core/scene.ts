import { demoTerrain } from "@gnobos/world/demo";
import type {SceneViewV1} from "@gnobos/protocol";

// Local public fixture; a future MAP integration will supply an authorized scene.
// Keep a stable object per scene revision so the Phaser canvas is not recreated on each player patch.
export const DEMO_SCENE:SceneViewV1 = {
  schemaVersion:1, id:"demo-crypt", title:"Cripta dos viajantes", grid:demoTerrain(),
};
