import {STACK,label} from './logic.js';
import {NOTES_KEY,NOTE_LIMIT,ANCHOR_LIMIT,isAnchor,sanitizeNotes} from './memory-hints.js';

export function installNotes() {
  let notes;
  try {notes=sanitizeNotes(JSON.parse(localStorage.getItem(NOTES_KEY)))}catch{notes=sanitizeNotes(null)}
  const dialog=document.createElement('dialog');
  dialog.className='memory-editor';
  dialog.setAttribute('aria-labelledby','memory-editor-title');
  dialog.innerHTML=`
    <div class="memory-editor-body">
      <h2 id="memory-editor-title">Заметки к картам</h2>
      <p class="muted">Заметки есть у всех карт. Якорь можно задать для каждой третьей: 3, 6, 9… 51.</p>
      <label for="memory-card">Карта и позиция</label>
      <select id="memory-card">${STACK.map((card,i)=>`<option value="${card}">${i+1} · ${label(card)}${isAnchor(i+1)?' · якорь':''}</option>`).join('')}</select>
      <label for="memory-note">Ассоциация карты</label>
      <textarea id="memory-note" rows="3" maxlength="${NOTE_LIMIT}" placeholder="Например: ВАЗ-2106"></textarea>
      <div id="anchor-field">
        <label for="memory-anchor">Якорь позиции</label>
        <input id="memory-anchor" type="text" maxlength="${ANCHOR_LIMIT}" placeholder="Например: Пятнашка">
      </div>
      <p class="field-note">Хранятся на этом устройстве. После минуты тренировки появляются как подсказки.</p>
      <p id="memory-saved" role="status" class="field-note"></p>
      <form method="dialog"><button class="primary" type="submit">Готово</button></form>
    </div>`;
  document.body.append(dialog);
  const select=dialog.querySelector('#memory-card'), note=dialog.querySelector('#memory-note'), anchor=dialog.querySelector('#memory-anchor');
  const status=dialog.querySelector('#memory-saved'), group=dialog.querySelector('#anchor-field');
  function loadFields(){
    const saved=notes[select.value];
    group.hidden=!isAnchor(STACK.indexOf(select.value)+1);
    note.value=saved?.note||'';
    anchor.value=saved?.anchor||'';
    status.textContent='';
  }
  function save(){
    const entry={note:note.value,anchor:group.hidden?'':anchor.value};
    notes={...notes,[select.value]:entry};
    if(!entry.note.trim()&&!entry.anchor.trim())delete notes[select.value];
    try{
      localStorage.setItem(NOTES_KEY,JSON.stringify(notes));
      status.textContent='Сохранено на этом устройстве.';
    }catch{status.textContent='Не удалось сохранить. Заметка доступна только до перезагрузки.'}
  }
  select.onchange=loadFields;
  note.oninput=anchor.oninput=save;
  return {read:()=>notes, open(position){
    if(position)select.value=STACK[position-1];
    loadFields();
    if(!dialog.open)dialog.showModal();
  }};
}
