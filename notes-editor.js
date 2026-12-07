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
      <h2 id="memory-editor-title" tabindex="-1">Заметки к картам</h2>
      <p class="muted">Свои ассоциации для карт Мнемоники</p>
      <div class="memory-field">
        <label for="memory-card">Карта и позиция</label>
        <select id="memory-card">${STACK.map((card,i)=>`<option value="${card}">${i+1} · ${label(card)}${isAnchor(i+1)?' · якорь':''}</option>`).join('')}</select>
      </div>
      <div class="memory-card-preview" aria-live="polite">
        <img id="memory-preview-image" src="./cards/${STACK[0]}.webp" alt="" width="701" height="1000">
        <div><span id="memory-preview-position">Позиция 1</span><strong id="memory-preview-card">${label(STACK[0])}</strong></div>
      </div>
      <div class="memory-field">
        <label for="memory-note">Ассоциация карты</label>
        <textarea id="memory-note" rows="3" maxlength="${NOTE_LIMIT}" placeholder="Например: ВАЗ-2106"></textarea>
      </div>
      <div id="anchor-field">
        <label for="memory-anchor">Якорь позиции</label>
        <input id="memory-anchor" type="text" maxlength="${ANCHOR_LIMIT}" placeholder="Например: Пятнашка">
      </div>
      <p class="field-note">Якорь можно задать для каждой третьей позиции. Заметки хранятся на этом устройстве и появляются как подсказки через минуту тренировки.</p>
      <p id="memory-saved" role="status" class="field-note"></p>
      <form method="dialog">
        <div class="memory-navigation" role="group" aria-label="Переключение карт">
          <button id="memory-prev" type="button">Предыдущая</button>
          <button id="memory-next" type="button">Следующая</button>
        </div>
        <button class="primary" type="submit">Готово</button>
      </form>
    </div>`;
  document.body.append(dialog);
  const select=dialog.querySelector('#memory-card'), note=dialog.querySelector('#memory-note'), anchor=dialog.querySelector('#memory-anchor');
  const status=dialog.querySelector('#memory-saved'), group=dialog.querySelector('#anchor-field');
  const previewImage=dialog.querySelector('#memory-preview-image');
  const previewPosition=dialog.querySelector('#memory-preview-position');
  const previewCard=dialog.querySelector('#memory-preview-card');
  const previous=dialog.querySelector('#memory-prev');
  const next=dialog.querySelector('#memory-next');
  function loadFields(){
    const saved=notes[select.value];
    const position=STACK.indexOf(select.value)+1;
    previous.disabled=position===1;
    next.disabled=position===STACK.length;
    group.hidden=!isAnchor(position);
    previewImage.src=`./cards/${select.value}.webp`;
    previewPosition.textContent=`Позиция ${position}`;
    previewCard.textContent=label(select.value);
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
  previous.onclick=()=>{select.value=STACK[STACK.indexOf(select.value)-1];loadFields()};
  next.onclick=()=>{select.value=STACK[STACK.indexOf(select.value)+1];loadFields()};
  note.oninput=anchor.oninput=save;
  return {read:()=>notes, open(position){
    if(position)select.value=STACK[position-1];
    loadFields();
    if(!dialog.open)dialog.showModal();
    dialog.querySelector('#memory-editor-title').focus({preventScroll:true});
  }};
}
