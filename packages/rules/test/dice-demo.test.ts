import test from 'node:test';
import assert from 'node:assert/strict';
import {RollLedger,type RollRequest} from '../src/dice/roller.ts';
import {ACTORS,defaults,getViewer,readPreferences,resolveDemo,savePreferences} from '../../../apps/web/src/features/rules/dice/demo.ts';
test('preferences are independently persisted and malformed storage falls back safely',()=>{
 const store=new Map<string,string>();
 const storage={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v);}};
 assert.deepEqual(readPreferences(storage),defaults);
 const prefs={...defaults,aren:'instant' as const};assert.equal(savePreferences(storage,prefs),true);
 assert.deepEqual(readPreferences(storage),prefs);assert.equal(readPreferences(storage).lyria,defaults.lyria);
 for(const key of store.keys())store.set(key,'{"aren":"bogus","lyria":"virtual"}');
 assert.deepEqual(readPreferences(storage),{...defaults,lyria:'virtual'});
 assert.equal(savePreferences(undefined,prefs),false);
});
test('fixture identity, hidden receipt, independent viewer histories and same random result on replay',()=>{
 const ledger=new RollLedger(()=>9,()=>1);
 const req:RollRequest={id:'roll',actorId:'aren',expression:'d20+3',advantage:'normal',purpose:'skill',visibility:'gm-only'};
 const blind=resolveDemo(ledger,ACTORS[0],req);
 assert.equal(blind.record,undefined);
 assert.equal(ledger.history(getViewer(ACTORS[1])).length,0);
 assert.equal(ledger.history(getViewer(ACTORS[2]))[0]?.result.total,13);
 assert.throws(()=>resolveDemo(ledger,ACTORS[1],req));
 resolveDemo(ledger,ACTORS[0],req);assert.equal(ledger.history(getViewer(ACTORS[2])).length,1);
 const visible=resolveDemo(ledger,ACTORS[1],{...req,id:'public',actorId:'lyria',visibility:'public'});
 assert.equal(visible.record?.result.total,13);
 assert.equal(ledger.history(getViewer(ACTORS[0])).length,1);
});
