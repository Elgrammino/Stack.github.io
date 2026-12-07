import {STACK} from './logic.js';

const ranks = [
  ['A','туз','т'], ['2','двойка','два'], ['3','тройка','три'],
  ['4','четвёрка','четыре'], ['5','пятёрка','пять'], ['6','шестёрка','шесть'],
  ['7','семёрка','семь'], ['8','восьмёрка','восемь'], ['9','девятка','девять'],
  ['10','десятка','десять'], ['J','валет','в'], ['Q','дама'], ['K','король','к'],
];
const suits = [
  ['C','♣','крести','крест','крестей','крестовая','крестовый','крестов','трефы','треф','трефовая','трефовый','т'],
  ['D','♦','буби','бубны','бубна','бубен','бубновая','бубновый','б'],
  ['H','♥','черви','червей','червы','червовая','червовый','ч'],
  ['S','♠','пики','пик','пика','пиковая','пиковый','п'],
];
const clean = value => String(value ?? '').toLowerCase().replaceAll('ё','е')
  .replace(/[\p{P}\uFE0E\uFE0F]+/gu,' ').trim().replace(/\s+/gu,' ');
const makeMap = groups => new Map(groups.flatMap(([id,...aliases]) => [id,...aliases].map(word => [clean(word),id])));
const rankMap = makeMap(ranks), suitMap = makeMap(suits);

export function parseCard(input) {
  const value = clean(input);
  const two = value.split(' ');
  let rank, suit;
  if (two.length===2) {
    rank=rankMap.get(two[0]); suit=suitMap.get(two[1]);
    if (!rank || !suit) { rank=rankMap.get(two[1]); suit=suitMap.get(two[0]); }
  } else if (two.length===1 && value.length>=2) {
    rank=rankMap.get(value.slice(0,-1)); suit=suitMap.get(value.at(-1));
  }
  return rank && suit ? rank+suit : null;
}

export function parsePosition(input) {
  const value=String(input ?? '').trim();
  return /^(?:[1-9]|[1-4][0-9]|5[0-2])$/.test(value) ? Number(value) : null;
}

export function makeRound(length, subset=null, random=Math.random) {
  const pool=subset ? [...new Set(subset)].filter(n=>Number.isInteger(n) && n>=1 && n<=STACK.length)
    : STACK.map((_,i)=>i+1);
  for (let i=pool.length-1;i>0;i--) {
    const j=Math.floor(random()*(i+1));
    [pool[i],pool[j]]=[pool[j],pool[i]];
  }
  return pool.slice(0,length);
}

export function score(direction, position, answer, elapsedMs, method, hinted=false) {
  const expected=direction==='to-card'?STACK[position-1]:position;
  return {position, expected, answer, correct:expected===answer, method, hinted,
    elapsedMs:!hinted&&Number.isFinite(elapsedMs)&&elapsedMs>=0?elapsedMs:null};
}

export function summarize(attempts) {
  const correct=attempts.filter(a=>a.correct);
  const stats={correct:correct.length, total:attempts.length, hinted:attempts.filter(a=>a.hinted).length, hintedCorrect:correct.filter(a=>a.hinted).length, missed:attempts.filter(a=>!a.correct).map(a=>a.position)};
  for(const method of ['buttons','text','voice']) {
    const times=correct.filter(a=>a.method===method&&a.elapsedMs!==null).map(a=>a.elapsedMs).sort((a,b)=>a-b);
    const mid=Math.floor(times.length/2);
    stats[method]={count:times.length, median:!times.length?null:times.length%2?times[mid]:(times[mid-1]+times[mid])/2};
  }
  return stats;
}
