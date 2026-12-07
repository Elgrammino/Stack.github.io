import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyPositionKey} from '../controls.js';
import {STACK, label, calculate} from '../logic.js';
import {parseCard, parsePosition, makeRound, score, summarize} from '../training-logic.js';

test('single canonical deck; all 52 positions checked in both directions',()=>{
  assert.equal(new Set(STACK).size,52);
  assert.deepEqual([STACK[0],STACK[14],STACK[17],STACK[23],STACK[51]],['4C','6S','KC','10C','9D']);
  for (const [i,card] of STACK.entries()){
    assert.equal(parseCard(label(card)),card);
    assert.ok(score('to-card',i+1,card,1200,'text').correct);
    assert.ok(score('to-position',i+1,i+1,750,'text').correct);
    assert.equal(calculate('9D',card,i+1).cut,0);
  }
});
test('accepted Russian names and notation',()=>{
  const answers={'Король крестей.':'KC','Шестёрка пик':'6S','четыре треф':'4C','9 бубен':'9D','пиковая дама':'QS','туз червей':'AH','В п':'JS','10d':'10D','К♥':'KH','J ♣':'JC'};
  for (const [typed,card] of Object.entries(answers))assert.equal(parseCard(typed),card,typed);
});
test('ambiguous and malformed values are rejected',()=>{
  for(const s of ['9','червей','1 пики','от двух до пяти','туз пик и дама червей','11D'])assert.equal(parseCard(s),null,s);
  for(const s of ['0','53','52.0','+4','02','1e1','', '520'])assert.equal(parsePosition(s),null,s);
  assert.equal(parsePosition(' 52 '),52);
});
test('a random round is sampled without replacement; review only uses missed positions',()=>{
  const sample=makeRound(10,null,()=>0.5);
  assert.equal(new Set(sample).size,10);
  assert.ok(sample.every(x=>x>=1&&x<=52));
  assert.equal(new Set(makeRound(52)).size,52);
  assert.deepEqual(makeRound(10,[15,24,15,0,53]).sort((a,b)=>a-b),[15,24]);
});
test('wrong answers, skips, and unmeasured answers do not pollute speed',()=>{
  const stats=summarize([
    score('to-card',15,'6S',800,'text'),score('to-card',18,'KC',1200,'text'),
    score('to-card',24,'10C',600,'voice'),score('to-position',1,1,null,'text'),
    score('to-position',26,27,50,'text'),score('to-position',52,null,null,null),
  ]);
  assert.deepEqual(stats,{correct:4,total:6,hinted:0,hintedCorrect:0,missed:[26,52],buttons:{count:0,median:null},text:{count:2,median:1000},voice:{count:1,median:600}});
});

test('the keypad shared with ACAAN accepts 52, rejects 53, and supports reset/backspace',()=>{
  let state={entry:'',error:''};
  for(const key of ['5','2','delete','3'])state=applyPositionKey(state.entry,key);
  assert.equal(state.entry,'0');assert.match(state.error,/53/);
  assert.deepEqual(applyPositionKey(state.entry,'2'),{entry:'2',error:''});
  assert.deepEqual(applyPositionKey('52','delete'),{entry:'5',error:''});
  assert.deepEqual(applyPositionKey('52','clear'),{entry:'',error:''});
});
