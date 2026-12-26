import test from "node:test";
import assert from "node:assert/strict";
import {createDemoMap} from "../src/maps/document.ts";
import {createAdventure,addScene,selectScene,updateSceneDocument,duplicateScene,deleteScene,serializeAdventure,restoreAdventure,validateAdventure,MAX_SCENES} from "../src/maps/adventure.ts";
test("adventure preserves scenes and independent edits when switching",()=>{
 const initial=createAdventure("a"),added=addScene(initial,"b",{...createDemoMap(),title:"Taverna"});
 const edited=updateSceneDocument(added,"b",{...added.scenes[1]!.document,title:"Taverna do Dragão"});
 const switched=selectScene(edited,"a");
 assert.equal(switched.scenes[1]!.document.title,"Taverna do Dragão");assert.equal(initial.scenes.length,1);
 assert.deepEqual(restoreAdventure(serializeAdventure(switched)),switched);
 const duplicate=duplicateScene(switched,"b","c");assert.equal(duplicate.activeSceneId,"c");
 assert.equal(duplicate.scenes[2]!.document.title,"Taverna do Dragão (cópia)");assert.notEqual(duplicate.scenes[2]!.document.grid,duplicate.scenes[1]!.document.grid);
 assert.equal(deleteScene(duplicate,"c").activeSceneId,"b");
 assert.throws(()=>deleteScene(initial,"a"));
});
test("validation rejects duplicate scene IDs, invalid active scene, version and map corruption",()=>{
 const a=createAdventure("a");assert.throws(()=>validateAdventure({...a,activeSceneId:"missing"}));
 assert.throws(()=>validateAdventure({...a,scenes:[...a.scenes,...a.scenes]}));
 assert.throws(()=>validateAdventure({...a,schemaVersion:9}));
 assert.throws(()=>validateAdventure({...a,scenes:[{id:"a",document:{...createDemoMap(),grid:{width:1,height:1,cells:[0]}}}]}));
 assert.throws(()=>addScene(a,"a",createDemoMap()));
 const full={...a,scenes:Array.from({length:MAX_SCENES},(_,i)=>({id:"s"+i,document:createDemoMap()})),activeSceneId:"s0"};
 assert.throws(()=>addScene(full,"extra",createDemoMap()));
});
