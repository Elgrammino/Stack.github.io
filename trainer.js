import {STACK, label, name} from './logic.js';
import {cardChoices,positionKeys,applyPositionKey} from './controls.js';
import {parseCard, parsePosition, makeRound, score, summarize} from './training-logic.js';

import {HINT_AFTER_MS,elapsedHint,hintFor} from './memory-hints.js';
import {installNotes} from './notes-editor.js';
import {watchForUpdates} from './pwa-update.js';
import {openBuilder} from './builder.js';

const root=document.querySelector('#training');
const notes=installNotes();
const hintSlot='<p class="memory-hint" id="memory-hint" role="status" hidden></p>';
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
const key='stack-training-v1';
function read(key) {try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}}
const stored=read(key);
const prior=stored&&typeof stored==='object'&&!Array.isArray(stored)?stored:{};
if(read('stack-state').theme==='light'){
  document.documentElement.dataset.theme='light';
  document.querySelector('meta[name=theme-color]').content='#f0f3f6';
}
let round=null, index=0, attempts=[], direction='to-card', size=10, preferred='buttons', practice=false;
let active=null, mic=null;
const voiceSupported=Boolean(Recognition && window.isSecureContext);
const sec=ms=>`${(ms/1000).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})} с`;
const titles={'to-card':'Число → карта','to-position':'Карта → число'};
function heading(){root.querySelector('[data-focus]')?.focus({preventScroll:true})}
function setup(){
  if(active)pauseHint(active);
  active=null; cancelMic();
  root.innerHTML=`<h1 tabindex="-1" data-focus>Тренировка</h1>
   <p class="muted">Порядок Мнемоники Тамариза, сверху от 1 до 52.</p>
   <form class="setup-form">
    <div class="setup-fields">
    <fieldset><legend>Направление</legend>
     <div class="option-grid direction-options">${Object.entries(titles).map(([v,t])=>`<label class="choice"><input type="radio" name="direction" value="${v}" ${direction===v?'checked':''}><span>${t}</span></label>`).join('')}</div>
    </fieldset>
    <fieldset id="input-choice"><legend>Как отвечать</legend>
     <div class="option-grid method-options"><label class="choice"><input type="radio" name="method" value="buttons" ${preferred==='buttons'?'checked':''}><span>Кнопками</span></label>
     <label class="choice" data-voice><input type="radio" name="method" value="voice" ${preferred==='voice'?'checked':''}><span>Голосом</span></label>
     <label class="choice"><input type="radio" name="method" value="text" ${preferred==='text'?'checked':''}><span>Текстом</span></label></div>
     <p class="field-note" data-voice-note hidden>Речь распознаёт браузер. Ему может понадобиться интернет; приложение не сохраняет аудио.</p>
    </fieldset>
    <div class="round-field"><label for="round-size">Размер раунда</label>
    <select id="round-size" name="size"><option value="10" ${size===10?'selected':''}>10 вопросов</option><option value="52" ${size===52?'selected':''}>Вся колода (52)</option></select></div>
    </div>
    <div class="setup-actions">
    <button class="primary" type="submit">Начать</button>
    <button id="open-builder" type="button">Сборка колоды</button>
    <button id="open-notes" type="button">Заметки к картам</button>
    </div>
   </form>`;
  root.querySelector('#open-notes').onclick=()=>notes.open();
  root.querySelector('#open-builder').onclick=()=>openBuilder(root,setup);
  const form=root.querySelector('form');
  const methods=()=>{
    const available=voiceSupported&&form.elements.direction.value==='to-card';
    root.querySelectorAll('[data-voice]').forEach(node=>node.hidden=!available);
    if(!available&&form.elements.method.value==='voice')form.elements.method.value='buttons';
    root.querySelector('.method-options').dataset.count=available?'3':'2';
    root.querySelector('[data-voice-note]').hidden=!available||form.elements.method.value!=='voice';
  };
  methods(); form.addEventListener('change',methods);
  form.onsubmit=e=>{
    e.preventDefault();
    direction=form.elements.direction.value;
    size=Number(form.elements.size.value);
    preferred=form.elements.method.value;
    begin(makeRound(size),false);
  };
  heading();
}
function begin(positions, review){
  round=positions; index=0; attempts=[]; practice=review;
  next();
}
function next(){
  cancelMic();
  if(index>=round.length){finish();return}
  active={position:round[index], started:null, seen:false, interrupted:false, draft:null, hint:null, clock:{elapsed:0,since:null}, hintTimer:null, voiceAnswered:false};
  if(direction==='to-card'&&preferred==='voice') waitForVoice(active);
  else if(preferred==='buttons') buttonQuestion(active);
  else question(active);
}
function base(topic){
  return `<p class="muted progress-meta">${practice?'Повтор ошибок · ':''}${index+1} из ${round.length} · ${titles[direction]}</p>
    <h1 data-focus tabindex="-1">${topic}</h1>`;
}
function waitForVoice(turn){
  root.innerHTML=`<div class="voice-ready">`+base('Готов назвать карту?')+`<p class="muted voice-explainer">Позиция появится после включения микрофона</p><div class="controls">
    <button type="button" class="primary" id="listen">Открыть вопрос и ответить голосом</button>
    <button type="button" id="manual">Ответить текстом</button>
    <button type="button" id="voice-off">Дальше только текстом</button>
    <p class="muted" id="status" role="status"></p></div></div>`;
  root.querySelector('#listen').onclick=()=>listen(turn);
  root.querySelector('#manual').onclick=()=>{cancelMic();question(turn)};
  root.querySelector('#voice-off').onclick=()=>{preferred='text';cancelMic();question(turn)};
  heading();
}
function buttonQuestion(turn){
  const isCard=direction==='to-card', card=STACK[turn.position-1];
  let suit='S',selected=null,entry='';
  root.innerHTML=`<div class="button-question ${isCard?'number-prompt':'card-prompt'}">`+
    base(isCard?'Назови карту':'Введи позицию')+
    `<div class="prompt">${isCard?`<strong>${turn.position}</strong>`:
        `<img alt="${name(card)}" src="./cards/${card}.webp" width="701" height="1000"><b>${label(card)}</b>`}</div>
      ${hintSlot}
      <div class="answer-preview"><span>Твой ответ</span><output id="button-answer" aria-label="${isCard?'Выбранная карта':'Выбранная позиция'}" aria-live="polite">—</output></div>
      ${isCard?cardChoices(suit,selected):positionKeys()+'<p class="error" id="key-error" role="alert"></p>'}
      <div class="pair"><button class="primary" type="button" id="button-check" disabled>Проверить</button><button type="button" id="skip">Не помню</button></div>
    </div>`;
  const panel=root.firstElementChild, output=panel.querySelector('#button-answer'), check=panel.querySelector('#button-check');
  const getAnswer=()=>isCard?selected:parsePosition(entry);
  panel.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button||active!==turn)return;
    const {card,suit:nextSuit,key}=button.dataset;
    if(nextSuit){
      suit=nextSuit;
      if(selected)selected=selected.slice(0,-1)+suit;
      panel.querySelectorAll('[data-suit]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.suit===suit)));
      panel.querySelectorAll('[data-card]').forEach(b=>b.dataset.card=b.dataset.card.slice(0,-1)+suit);
    }
    if(card)selected=card;
    if(card||nextSuit){
      panel.querySelectorAll('[data-card]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.card===selected)));
      output.textContent=selected?label(selected):'—';
    }
    if(key){
      const updated=applyPositionKey(entry,key);
      entry=updated.entry;
      output.textContent=entry||'—';
      panel.querySelector('#key-error').textContent=updated.error;
    }
    check.disabled=getAnswer()===null;
    if(button.id==='button-check'&&getAnswer()!==null){
      submit(turn,getAnswer(),turn.interrupted?null:performance.now()-turn.started,'buttons');
    }else if(button.id==='skip'){
      submit(turn,null,null,null);
    }
  });
  turn.seen=true;
  turn.started=performance.now();
  resumeHint(turn);
  heading();
}

function question(turn, listening=false, note=''){
  if(active!==turn)return;
  const isCard=direction==='to-card', card=STACK[turn.position-1];
  root.innerHTML=`<div class="text-question ${isCard?'number-prompt':'card-prompt'}">`+base(isCard?'Назови карту':'Введи позицию')+
   `<div class="prompt">${isCard?`<strong>${turn.position}</strong>`:
    `<img alt="${name(card)}" src="./cards/${card}.webp" width="701" height="1000"><b>${label(card)}</b>`}</div>
    ${hintSlot}
    <p class="muted" id="status" role="status"></p>
    <form novalidate>
     <label for="answer">${isCard?'Твой ответ: значение и масть':'Позиция сверху (1–52)'}</label>
     <input id="answer" ${isCard?'inputmode="text" maxlength="64" placeholder="Например: туз пик"':'inputmode="numeric" placeholder="1–52"'} autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="hint">
     <p id="hint" class="error" role="alert"></p>
     <div class="pair"><button class="primary" type="submit">Проверить</button><button type="button" id="skip">Не помню</button></div>
    </form></div>`;
  const form=root.querySelector('form'), input=root.querySelector('#answer'), msg=root.querySelector('#status');
  msg.textContent=note||(listening?'Слушаю…':'');
  if(!turn.seen){turn.seen=true;turn.started=performance.now()}
  resumeHint(turn);
  heading();
  input.addEventListener('input',()=>{
    if(mic){cancelMic();msg.textContent='Микрофон выключен.'}
    if(turn.draft){turn.draft=null;turn.voiceAnswered=false;resumeHint(turn);msg.textContent='Ответ изменён вручную.'}
    root.querySelector('#hint').textContent='';
    input.removeAttribute('aria-invalid');
  });
  form.onsubmit=e=>{
    e.preventDefault();
    const answer=(isCard?parseCard:parsePosition)(input.value);
    if(answer===null){
      input.setAttribute('aria-invalid','true');
      root.querySelector('#hint').textContent=isCard?'Укажи обе части, например: «валет бубен» или J♦.':'Нужно целое число от 1 до 52.';
      input.focus();return;
    }
    const draft=turn.draft;
    const method=draft&&draft.card===answer?'voice':'text';
    const elapsed=method==='voice'?draft.elapsed:(turn.started===null||turn.interrupted?null:performance.now()-turn.started);
    submit(turn,answer,elapsed,method);
  };
  root.querySelector('#skip').onclick=()=>submit(turn,null,null,null);
}

function paintHint(turn){
  const node=root.querySelector('#memory-hint');
  if(node&&turn.hint){
    node.hidden=false;
    node.textContent='';
    const title=document.createElement('strong');
    title.textContent=turn.hint.type==='anchor'?'Якорь: ':'Подсказка: ';
    node.append(title,document.createTextNode(turn.hint.text));
  }
}
function pauseHint(turn){
  if(turn.hintTimer!==null){clearTimeout(turn.hintTimer);turn.hintTimer=null}
  turn.clock.elapsed=elapsedHint(turn.clock,performance.now());
  turn.clock.since=null;
}
function resumeHint(turn){
  if(turn!==active||!turn.seen||document.hidden)return;
  if(turn.hint){paintHint(turn);return}
  if(turn.voiceAnswered||turn.hintTimer!==null)return;
  const hint=hintFor(notes.read(),turn.position,direction);
  if(!hint)return;
  const now=performance.now();
  if(turn.clock.since===null)turn.clock.since=now;
  const remaining=HINT_AFTER_MS-elapsedHint(turn.clock,now);
  if(remaining>0){
    turn.hintTimer=setTimeout(()=>{turn.hintTimer=null;resumeHint(turn)},Math.ceil(remaining));
  }else{
    pauseHint(turn);
    turn.hint=hint;
    paintHint(turn);
  }
}
function cancelMic(){
  if(!mic)return;
  const session=mic; mic=null;
  try {session.abort()}catch{}
}
function listen(turn){
  if(mic || active!==turn || !voiceSupported)return;
  let recognition;
  const fallback=(message)=>{
    cancelMic();
    turn.interrupted=turn.seen;
    question(turn,false,message);
  };
  try {recognition=new Recognition()}catch{fallback('Микрофон недоступен. Введи карту вручную.');return}
  mic=recognition;
  let speechMs=null, gotFinal=false;
  const current=()=>mic===recognition&&active===turn&&!document.hidden;
  recognition.lang='ru-RU';recognition.continuous=false;recognition.interimResults=false;recognition.maxAlternatives=1;
  recognition.onaudiostart=()=>{if(current())question(turn,true)};
  recognition.onspeechstart=()=>{if(current()&&turn.started!==null&&speechMs===null)speechMs=performance.now()-turn.started};
  recognition.onresult=e=>{
    if(!current())return;
    const result=e.results[e.resultIndex];
    if(!result?.isFinal)return;
    gotFinal=true;
    const transcript=String(result[0]?.transcript??'').slice(0,64);
    const card=parseCard(transcript);
    if(!turn.seen)question(turn,true);
    const input=root.querySelector('#answer'), msg=root.querySelector('#status');
    turn.interrupted=true;
    input.value=transcript;
    turn.draft=card?{card,elapsed:speechMs}:null;
    if(card){turn.voiceAnswered=true;pauseHint(turn)}
    msg.textContent=card?'Проверь, что браузер услышал тебя правильно, и подтверди.':'Не удалось разобрать карту. Исправь ответ вручную.';
  };
  recognition.onerror=()=>{if(current()&&!gotFinal)fallback('Распознавание недоступно. Введи карту вручную.')};
  recognition.onend=()=>{
    if(!current())return;
    mic=null;
    if(!gotFinal)fallback('Не услышал ответа. Введи карту вручную.');
  };
  try{
    recognition.start();
    if(!turn.seen){
      root.querySelector('#listen').disabled=true;
      root.querySelector('#status').textContent='Включаю микрофон…';
    }
  }catch{fallback('Микрофон недоступен. Введи карту вручную.')}
}

function submit(turn, answer, elapsed, method){
  if(active!==turn || document.hidden)return;
  pauseHint(turn);
  cancelMic(); active=null;
  const result=score(direction,turn.position,answer,turn.hint?null:elapsed,method,Boolean(turn.hint));
  attempts.push(result);
  const title=result.correct?'Верно':answer===null?'Пропущено':'Не совпало';
  const show=z=>typeof z==='number'?String(z):label(z);
  const card=STACK[turn.position-1];
  root.innerHTML=`<div class="answer-screen"><p class="muted progress-meta">${index+1} из ${round.length}</p>
   <h1 tabindex="-1" data-focus>${title}</h1>
   <div class="result-box answer-result"><img src="./cards/${card}.webp" alt="${name(card)}" width="701" height="1000"><div class="answer-result-copy"><p class="result-link"><strong>${turn.position} ↔ ${label(card)}</strong></p>
    ${!result.correct&&answer!==null?`<p>Твой ответ: ${show(answer)}</p>`:''}
    ${result.elapsedMs!==null?`<p class="muted">${sec(result.elapsedMs)} · ${method==='voice'?'до начала речи':method==='buttons'?'до подтверждения кнопками':'до отправки'}</p>`:''}
    ${result.hinted?'<p class="muted">С подсказкой · без замера</p>':''}
   </div></div><div class="answer-actions"><button class="primary" id="next">${index+1===round.length?'Итоги':'Следующий вопрос'}</button>
   <button id="edit-note">Заметка к этой карте</button></div></div>`;
  root.querySelector('#edit-note').onclick=()=>notes.open(turn.position);
  root.querySelector('#next').onclick=()=>{index++;next()};
  heading();
}

function finish(){
  const stats=summarize(attempts), id=direction+'-'+size;
  const last=practice?null:prior[id];
  const previous=last&&Number.isInteger(last.correct)&&last.correct>=0&&last.correct<=size?last.correct:null;
  if(!practice){
    prior[id]=stats;
    try{localStorage.setItem(key,JSON.stringify(prior))}catch{}
  }
  root.innerHTML=`<div class="summary-screen"><h1 tabindex="-1" data-focus>${practice?'Итоги повтора':'Итоги раунда'}</h1>
   <div class="result-box summary-result"><h2>${stats.correct} из ${stats.total}</h2>
   <p>Точность: ${Math.round(stats.correct/stats.total*100)}%</p>
   ${stats.hinted?`<p>Без подсказки: ${stats.correct-stats.hintedCorrect} из ${stats.total}. С подсказкой: ${stats.hintedCorrect} из ${stats.hinted}.</p>`:''}
   ${previous!==null?`<p class="muted">Прошлый такой раунд: ${previous} из ${size}</p>`:''}
   ${['buttons','text','voice'].filter(m=>stats[m].count).map(m=>`<p>${m==='voice'?'До начала речи':m==='buttons'?'Кнопками':'До отправки текста'}: ${sec(stats[m].median)} <span class="muted">(медиана, n = ${stats[m].count})</span></p>`).join('')}
   ${!stats.buttons.count&&!stats.text.count&&!stats.voice.count?'<p class="muted">Нет правильных ответов с замером.</p>':''}</div>
   <div class="summary-actions">${stats.missed.length?`<button class="primary" id="repeat">Повторить ошибки и пропуски (${stats.missed.length})</button>`:''}
   <button id="restart">Новый раунд</button></div></div>`;
  root.querySelector('#repeat')?.addEventListener('click',()=>begin(makeRound(stats.missed.length,stats.missed),true));
  root.querySelector('#restart').onclick=setup;
  heading();
}
window.addEventListener('pagehide',()=>{if(active)pauseHint(active);cancelMic()});
window.addEventListener('pageshow',()=>{if(active)resumeHint(active)});
document.addEventListener('visibilitychange',()=>{
  if(!active)return;
  if(document.hidden){
    pauseHint(active);
    if(active.seen)active.interrupted=true;
    if(active.draft)active.draft.elapsed=null;
    if(mic){cancelMic();active.wasListening=true}
  }else if(active.wasListening){
    active.wasListening=false;
    if(active.seen){active.draft=null;active.voiceAnswered=false;question(active,false,'Микрофон отключён. Введи карту вручную.');}
    else waitForVoice(active);
  }else resumeHint(active);
});
if(location.hash==='#build')openBuilder(root,setup);else setup();
watchForUpdates();
