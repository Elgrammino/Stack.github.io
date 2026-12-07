import {STACK} from './logic.js';

export const NOTES_KEY='stack-memory-notes-v1';
export const HINT_AFTER_MS=60_000;
export const NOTE_LIMIT=500;
export const ANCHOR_LIMIT=100;
const duration=t=>Math.max(0,Number.isFinite(t)?t:0);
export const elapsedHint=(clock,now)=>duration(clock.elapsed)+(clock.since===null?0:duration(now-clock.since));
export const isAnchor=n=>Number.isInteger(n)&&n>=3&&n<=51&&n%3===0;
export const anchorPosition=n=>Number.isInteger(n)&&n>=1&&n<=52?Math.min(51,Math.ceil(n/3)*3):null;
export const initialNotes=()=>({'6S':{note:'ВАЗ-2106',anchor:'Пятнашка'}});
const crop=(s,max)=>typeof s==='string'?s.slice(0,max):'';

export function sanitizeNotes(stored) {
  if(!stored||typeof stored!=='object'||Array.isArray(stored))return initialNotes();
  const result={};
  STACK.forEach((card,i)=>{
    const note=crop(stored[card]?.note,NOTE_LIMIT);
    const anchor=isAnchor(i+1)?crop(stored[card]?.anchor,ANCHOR_LIMIT):'';
    if(note.trim()||anchor.trim())result[card]={note,anchor};
  });
  return result;
}

export function hintFor(notes,position,direction) {
  const pos=anchorPosition(position);
  if(pos===null)return null;
  if(direction==='to-card'){
    const anchor=notes[STACK[pos-1]]?.anchor?.trim();
    if(anchor){
      const offset=position-pos;
      return {text:offset<0?`${anchor} −${-offset}`:offset>0?`${anchor} +${offset}`:anchor,type:'anchor'};
    }
  }
  const note=notes[STACK[position-1]]?.note?.trim();
  return note?{text:note,type:'note'}:null;
}
