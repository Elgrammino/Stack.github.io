import {test} from 'node:test';
import assert from 'node:assert/strict';
import {anchorPosition, isAnchor, hintFor, initialNotes, sanitizeNotes, elapsedHint, HINT_AFTER_MS} from '../memory-hints.js';
import {score,summarize} from '../training-logic.js';

test('anchors are every third position and cover its group, with 51 also serving 52',()=>{
 assert.deepEqual(Array.from({length:52},(_,i)=>i+1).filter(isAnchor),[3,6,9,12,15,18,21,24,27,30,33,36,39,42,45,48,51]);
 assert.deepEqual([1,13,14,15,16,50,51,52,53].map(anchorPosition),[3,15,15,15,18,51,51,51,null]);
});
test('15 is the anchor for 13, 14 and 15; no card names are added to the anchor',()=>{
 const notes=initialNotes();
 for(const [position,text] of [[13,'Пятнашка −2'],[14,'Пятнашка −1'],[15,'Пятнашка']])assert.deepEqual(hintFor(notes,position,'to-card'),{type:'anchor',text});
 assert.equal(hintFor(notes,15,'to-position').text,'ВАЗ-2106');
 assert.equal(hintFor(notes,13,'to-position'),null);
 assert.equal(hintFor({'AH':{anchor:'Свой якорь'}},52,'to-card').text,'Свой якорь +1');
});
test('a card note works with no anchor and saved deletion of the example remains deleted',()=>{
 assert.equal(hintFor({'QC':{note:'Сцена 13'}},13,'to-card').text,'Сцена 13');
 assert.deepEqual(sanitizeNotes({}),{});
 assert.deepEqual(sanitizeNotes({'QC':{note:'Сцена 13',anchor:'не по порядку'}}),{'QC':{note:'Сцена 13',anchor:''}});
 assert.equal(hintFor({},15,'to-card'),null);
});
test('hint clock tracks elapsed visible time, not time paused',()=>{
 assert.equal(HINT_AFTER_MS,60000);
 assert.equal(elapsedHint({elapsed:10000,since:null},125000),10000);
 assert.equal(elapsedHint({elapsed:10000,since:125000},175000),60000);
});
test('assisted answers do not enter the speed median and are counted separately',()=>{
 const result=score('to-card',15,'6S',65000,'buttons',true);
 assert.equal(result.elapsedMs,null);
 const summary=summarize([result,score('to-card',15,'6S',4200,'buttons')]);
 assert.equal(summary.hinted,1);
 assert.equal(summary.hintedCorrect,1);
 assert.deepEqual(summary.buttons,{count:1,median:4200});
});
