import {STACK,SUITS} from './logic.js';

const ranks={A:'Туз',J:'Валет',Q:'Дама',K:'Король',2:'Двойка',3:'Тройка',4:'Четвёрка',5:'Пятёрка',6:'Шестёрка',7:'Семёрка',8:'Восьмёрка',9:'Девятка',10:'Десятка'};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const cardName=card=>`${ranks[card.slice(0,-1)]} ${SUITS[card.at(-1)][1]}`;

export function openBuilder(root,onExit){
  let index=0,gesture=null,moving=false;
  root.innerHTML=`<div class="builder-screen">
    <div class="builder-top"><h1 tabindex="-1" data-focus>Собрать мнемонику</h1><p class="muted">Клади карты лицом вверх одну на другую в этом порядке. Когда закончишь, переверни стопку — 4♣ окажется сверху.</p></div>
    <div class="builder-progress"><span id="builder-count"></span><progress id="builder-progress" max="52" value="1"></progress></div>
    <div class="builder-stage" id="builder-stage" tabindex="0" role="group" aria-label="Карточка для сборки. Проведи влево к следующей карте, вправо к предыдущей">
      <img id="builder-card" draggable="false" width="701" height="1000" alt="">
    </div>
    <div class="builder-bottom"><strong id="builder-name"></strong><p id="builder-hint" class="muted">Проведи карту влево, чтобы увидеть следующую.</p>
      <div class="pair"><button id="builder-prev" type="button">← Предыдущая</button><button id="builder-next" class="primary" type="button">Следующая →</button></div>
      <button id="builder-exit" type="button">К тренировке</button>
    </div>
  </div>`;
  const stage=root.querySelector('#builder-stage'),card=root.querySelector('#builder-card');
  const count=root.querySelector('#builder-count'),progress=root.querySelector('#builder-progress');
  const title=root.querySelector('#builder-name'),hint=root.querySelector('#builder-hint');
  const prev=root.querySelector('#builder-prev'),next=root.querySelector('#builder-next');
  const paint=()=>{
    const finished=index===STACK.length;
    count.textContent=finished?'Колода собрана':`${index+1} из ${STACK.length}`;
    progress.value=finished?STACK.length:index+1;
    stage.hidden=finished;
    card.style.transform='';card.style.opacity='';
    if(finished){
      title.textContent='Все 52 карты на месте';
      hint.textContent='Колода собрана в порядке Мнемоники Тамариза.';
      next.textContent='Собрать заново';
    }else{
      card.src=`./cards/${STACK[index]}.webp`;
      card.alt=cardName(STACK[index]);
      title.textContent=cardName(STACK[index]);
      hint.textContent=index===0?'Начни с этой карты. Проведи влево, чтобы увидеть следующую.':index===51?'Последняя карта. Проведи влево, чтобы завершить.':'Проведи влево — следующая, вправо — предыдущая.';
      next.textContent='Следующая →';
    }
    prev.disabled=index===0;
  };
  const change=(step,from=0)=>{
    if(moving)return;
    const target=index+step;
    if(target<0||target>STACK.length)return;
    if(reduced.matches||!stage.animate||index===STACK.length){index=target===STACK.length?0:target;paint();return}
    moving=true;
    const direction=step>0?-1:1,width=stage.clientWidth;
    const out=card.animate([{transform:`translateX(${from}px)`,opacity:1},{transform:`translateX(${direction*width}px)`,opacity:0}],{duration:180,easing:'ease-in',fill:'forwards'});
    out.finished.then(()=>{
      out.cancel();index=target;paint();
      if(index===STACK.length){moving=false;return}
      card.animate([{transform:`translateX(${-direction*width*.55}px)`,opacity:.45},{transform:'translateX(0)',opacity:1}],{duration:220,easing:'cubic-bezier(.2,.8,.2,1)'}).finished.finally(()=>{moving=false});
    }).catch(()=>{moving=false});
  };
  prev.onclick=()=>change(-1);
  next.onclick=()=>change(index===STACK.length?-STACK.length:1);
  root.querySelector('#builder-exit').onclick=onExit;
  stage.onkeydown=event=>{
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
      event.preventDefault();change(event.key==='ArrowLeft'?1:-1);
    }
  };
  stage.onpointerdown=event=>{
    if(moving||!event.isPrimary||event.button!==0)return;
    gesture={id:event.pointerId,x:event.clientX,y:event.clientY,dx:0,active:false};
    stage.setPointerCapture(event.pointerId);
  };
  stage.onpointermove=event=>{
    const g=gesture;
    if(!g||g.id!==event.pointerId)return;
    const dx=event.clientX-g.x,dy=event.clientY-g.y;
    if(!g.active){
      if(Math.abs(dy)>Math.abs(dx)&&Math.abs(dy)>10){gesture=null;return}
      if(Math.abs(dx)<8)return;
      g.active=true;
    }
    g.dx=dx;
    const edge=(dx>0&&index===0)?dx*.2:dx;
    card.style.transform=`translateX(${edge}px) rotate(${edge/32}deg)`;
    card.style.opacity=String(Math.max(.45,1-Math.abs(edge)/stage.clientWidth*.55));
  };
  const release=event=>{
    const g=gesture;
    if(!g||g.id!==event.pointerId)return;
    gesture=null;
    if(event.type==='pointerup'&&g.active&&Math.abs(g.dx)>Math.min(70,stage.clientWidth*.22)){
      const step=g.dx<0?1:-1;
      if(index+step>=0&&index+step<=STACK.length){change(step,g.dx);return}
    }
    card.style.transform='';card.style.opacity='';
  };
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=release;
  paint();root.querySelector('[data-focus]').focus({preventScroll:true});
}
