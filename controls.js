import {RANKS, SUITS} from './logic.js';

export function cardChoices(activeSuit, selected) {
  return `<div class="card-choices" aria-label="Выбор карты">${RANKS.map(r=>{
    const card=r+activeSuit;
    return `<button type="button" class="rank ${r==='K'?'last-rank':''}" data-card="${card}" aria-pressed="${card===selected}">${r}</button>`;
  }).join('')}${['S','H','C','D'].map(s=>
    `<button type="button" class="suit ${s==='H'||s==='D'?'red':''}" data-suit="${s}" aria-label="${SUITS[s][1]}" aria-pressed="${s===activeSuit}">${SUITS[s][0]}</button>`
  ).join('')}</div>`;
}

export function positionKeys() {
  return `<div class="keypad" aria-label="Клавиатура позиции">${['1','2','3','4','5','6','7','8','9','clear','0','delete'].map(key=>
    `<button type="button" class="key" data-key="${key}" aria-label="${key==='clear'?'Очистить':key==='delete'?'Удалить последнюю цифру':key}">${key==='clear'?'Сброс':key==='delete'?'←':key}</button>`
  ).join('')}</div>`;
}

export function applyPositionKey(entry,key) {
  if(key==='clear')return {entry:'',error:''};
  if(key==='delete')return {entry:entry==='0'?'':entry.slice(0,-1),error:''};
  if(!/^[0-9]$/.test(key))return {entry,error:''};
  const next=(entry==='0'?'':entry)+key;
  if(Number(next)>52)return {entry:'0',error:`Введи число от 1 до 52. ${next} не в диапазоне`};
  return {entry:next.length<=2?next:entry,error:''};
}
