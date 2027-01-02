import test from 'node:test';
import assert from 'node:assert/strict';
import {parseExpression,rollExpression,uniformDie,RollLedger,type RollRequest} from '../src/dice/roller.ts';
const sequence=(...values:number[])=>{let index=0;return ()=>{assert.ok(index<values.length,'RNG called too many times');return values[index++]!;};};
test('expression grammar normalizes, groups independently and retains signed modifiers',()=>{
 const r=rollExpression(' 2D6 + d4 - 2 ', 'normal',sequence(5,1,3));
 assert.equal(r.canonical,'2d6+1d4-2');
 assert.deepEqual(r.dice.map(d=>d.values),[[6,2],[4]]);
 assert.equal(r.modifier,-2);assert.equal(r.total,10);
 assert.equal(parseExpression('-3 + d20').canonical,'-3+1d20');
});
test('advantage and disadvantage use same d20 pair, stable tie behavior and keep counts',()=>{
 const a=rollExpression('d20+4','advantage',sequence(2,18));
 const b=rollExpression('d20+4','disadvantage',sequence(2,18));
 assert.equal(a.total,23);assert.equal(b.total,7);
 assert.deepEqual(a.dice[0]!.kept,[1]);assert.deepEqual(b.dice[0]!.kept,[0]);
 const c=rollExpression('4d6kh3','normal',sequence(1,5,5,0));assert.equal(c.total,14);assert.deepEqual(c.dice[0]!.kept,[0,1,2]);
 const d=rollExpression('2d20kl1','normal',sequence(19,19));assert.deepEqual(d.dice[0]!.kept,[0]);
});
test('reject malformed, unsafe, unsupported or unbounded expressions',()=>{
 for(const bad of ['','12','d7','0d6','65d6','32d6+33d4','2d20kh3','d20kl0','d20+10001','d20+9000-2000','d20+','d20++1','d20-1d6','d20*2','d20;alert(1)','d 20','1 2d6','d20 3','d20.4','1e3d6','d20+Infinity','d20'+'+1'.repeat(13)]){
  assert.throws(()=>parseExpression(bad),bad);
 }
 assert.throws(()=>parseExpression('2d20','advantage'));assert.throws(()=>parseExpression('d6','disadvantage'));
});
test('RNG rejects modulo-biased tail, validates source and limits retries',()=>{
 assert.equal(uniformDie(6,sequence(4294967295,4294967294,4)),5);
 assert.equal(uniformDie(100,sequence(4294967295,99)),100);
 assert.throws(()=>uniformDie(6,()=>-1));assert.throws(()=>uniformDie(6,()=>4294967296));assert.throws(()=>uniformDie(6,()=>4294967295));
});
const request:RollRequest={id:'r1',actorId:'aren',expression:'d20+3',advantage:'normal',purpose:'attack',visibility:'whisper'};
test('ledger canonical idempotency, replay cannot reroll or change payload; record copies are isolated',()=>{
 let calls=0;const ledger=new RollLedger(()=>{calls++;return 10},()=>123,2);
 const a=ledger.resolve(request);assert.equal(a.result.total,14);assert.equal(calls,1);
 a.result.dice[0]!.values[0]=99;a.result.total=999;
 assert.equal(ledger.resolve({...request,expression:'1d20 + 3'}).result.total,14);assert.equal(calls,1);
 assert.throws(()=>ledger.resolve({...request,actorId:'other'}));assert.throws(()=>ledger.resolve({...request,purpose:'save'}));
 ledger.resolve({...request,id:'r2'});assert.throws(()=>ledger.resolve({...request,id:'r3'}));
});
test('history and lookup filter private results by verified viewer identity',()=>{
 const ledger=new RollLedger(()=>2,()=>100);
 const publicRoll=ledger.resolve({...request,id:'pub',visibility:'public'});
 ledger.resolve(request);ledger.resolve({...request,id:'secret',visibility:'gm-only'});
 const aren={actorId:'aren',isGM:false},other={actorId:'lyria',isGM:false},gm={actorId:'gm',isGM:true};
 assert.deepEqual(ledger.history(aren).map(x=>x.id),['r1','pub']);
 assert.deepEqual(ledger.history(other).map(x=>x.id),['pub']);
 assert.deepEqual(ledger.history(gm).map(x=>x.id),['secret','r1','pub']);
 assert.equal(ledger.get('secret',aren),undefined);assert.equal(ledger.get('r1',other),undefined);
 assert.equal(ledger.get('pub',other)?.result.total,publicRoll.result.total);
});
