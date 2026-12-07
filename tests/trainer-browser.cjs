const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const origin=process.env.STACK_TEST_URL||'http://127.0.0.1:8766/';
const link='Тренировка';
(async()=>{
 const {STACK,label}=await import('../logic.js');
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const context=await browser.newContext({...devices['iPhone SE'],defaultBrowserType:'chromium',viewport:{width:320,height:568}});
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror', e=>errors.push(String(e)));
  const click=name=>page.getByRole('button',{name,exact:true}).click();
  const wait=name=>page.getByRole('heading',{name,exact:true}).waitFor();
  await page.goto(origin);
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}))});
  await click('4');
  const before=await page.evaluate(()=>localStorage.getItem('stack-state'));
  await page.getByRole('link',{name:link,exact:true}).click();
  await wait(link);
  await context.setOffline(true);
  await page.reload();await wait(link);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
  if(await page.getByLabel('Текстом',{exact:true}).isVisible())await page.getByLabel('Текстом',{exact:true}).check();
  await click('Начать');
  const observed=new Set();
  let missed;
  for(let i=0;i<10;i++){
    const p=Number(await page.locator('.prompt strong').textContent());
    assert(!observed.has(p));observed.add(p);
    if(i===0){
      missed=p;
      await page.locator('#answer').fill('туз');await click('Проверить');
      assert.equal(await page.locator('#answer').getAttribute('aria-invalid'),'true');
      await click('Не помню');await wait('Пропущено');
    }else{
      await page.locator('#answer').fill(STACK[p-1]);await click('Проверить');await wait('Верно');
    }
    await click(i===9?'Итоги':'Следующий вопрос');
  }
  await wait('Итоги раунда');assert.match(await page.locator('.result-box').innerText(),/9 из 10/);
  await click('Повторить ошибки и пропуски (1)');assert.equal(await page.locator('.prompt strong').textContent(),String(missed));
  await page.locator('#answer').fill(STACK[missed-1]);await click('Проверить');await click('Итоги');await wait('Итоги повтора');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('stack-training-v1'))['to-card-10'].correct),9);
  await click('Новый раунд');await page.getByLabel('Карта → число').check();await click('Начать');
  await page.waitForFunction(()=>document.querySelector('.prompt img')?.naturalWidth>0);
  const card=await page.locator('.prompt b').textContent();
  await page.locator('#answer').fill('520');await click('Проверить');
  assert.equal(await page.locator('#answer').getAttribute('aria-invalid'),'true');
  await page.locator('#answer').fill(String(STACK.findIndex(c=>label(c)===card)+1));await click('Проверить');await wait('Верно');
  await page.getByRole('link',{name:'← Подснятие',exact:true}).click();
  assert.equal(await page.evaluate(()=>localStorage.getItem('stack-state')),before);
  await page.getByRole('button',{name:/Продолжить с/}).click();await click('1');await click('Показать результат');
  await page.getByRole('button',{name:'Начать заново'}).waitFor();
  await click('Начать заново');
  const appCards=await page.locator('.card-choices button').evaluateAll(bs=>bs.map(b=>[b.textContent,b.getAttribute('aria-label')]));
  await page.getByRole('link',{name:link,exact:true}).click();
  assert.equal(await page.getByLabel('Кнопками',{exact:true}).isChecked(),true);
  await click('Начать');
  const rankButtons=page.locator('.card-choices button');
  assert.deepEqual(await rankButtons.evaluateAll(bs=>bs.map(b=>[b.textContent,b.getAttribute('aria-label')])),appCards);
  assert.equal(await page.locator('#button-check').isDisabled(),true);
  const position=Number(await page.locator('.prompt strong').textContent());
  const wanted=STACK[position-1];
  await click(wanted.slice(0,-1));
  await page.locator(`[data-suit="${wanted.at(-1)}"]`).click();
  assert.equal(await page.locator('#button-answer').textContent(),label(wanted));
  assert.equal(await page.locator('.card-choices [data-card][aria-pressed=true]').getAttribute('data-card'),wanted);
  await page.locator('#button-check').click();await wait('Верно');
  assert.match(await page.locator('.result-box').innerText(),/до подтверждения кнопками/);
  await page.getByRole('link',{name:'← Подснятие',exact:true}).click();
  await click('4');await page.getByRole('button',{name:/Продолжить с/}).click();
  const appKeys=await page.locator('.keypad button').evaluateAll(bs=>bs.map(b=>[b.textContent,b.getAttribute('aria-label')]));
  await click('← Назад');
  await page.getByRole('link',{name:link,exact:true}).click();
  await page.getByLabel('Карта → число').check();
  await click('Начать');
  assert.equal(await page.locator('#answer').count(),0);
  assert.deepEqual(await page.locator('.keypad button').evaluateAll(bs=>bs.map(b=>[b.textContent,b.getAttribute('aria-label')])),appKeys);
  await click('5');await click('3');
  assert.match(await page.locator('#key-error').innerText(),/53/);
  assert.equal(await page.locator('#button-check').isDisabled(),true);
  await click('Очистить');
  assert.equal(await page.locator('#button-answer').textContent(),'—');
  const shown=await page.locator('.prompt b').textContent();
  const expected=String(STACK.findIndex(c=>label(c)===shown)+1);
  await click('5');await click('Удалить последнюю цифру');
  assert.equal(await page.locator('#button-answer').textContent(),'—');
  for(const digit of expected)await click(digit);
  assert.equal(await page.locator('#button-answer').textContent(),expected);
  await page.locator('#button-check').click();await wait('Верно');
  assert.deepEqual(errors,[]);
  console.log('PASS: identical card/key layouts, button entry is default in both directions, suit switching, reset/delete/invalid value, offline taps.');
  console.log('PASS: offline reload, both directions, 10 unique prompts, input validation, missed-card review, local stats, preserved ACAAN state and result.');

  const voice=await browser.newPage();
  await voice.addInitScript(()=>{
    window.SpeechRecognition=class {
      start(){window.fakeMic=this;setTimeout(()=>this.onaudiostart?.(),10)}
      abort(){this.aborted=true}
    };
  });
  await voice.goto(origin+'trainer.html');
  await voice.getByLabel('Голосом',{exact:true}).check();
  await voice.getByRole('button',{name:'Начать',exact:true}).click();
  await voice.getByRole('button',{name:'Открыть вопрос и ответить голосом'}).click();
  await voice.getByRole('heading',{name:'Назови карту',exact:true}).waitFor();
  await voice.evaluate(text=>{
    const mic=window.fakeMic;
    if(mic.lang!=='ru-RU')throw Error('wrong speech locale');
    mic.onspeechstart();
    mic.onresult({resultIndex:0,results:[{0:{transcript:text},isFinal:true}]});
    mic.onend();
  },STACK[Number(await voice.locator('.prompt strong').textContent())-1]);
  await voice.getByRole('button',{name:'Проверить',exact:true}).click();
  assert.match(await voice.locator('.result-box').innerText(),/до начала речи/);
  await voice.getByRole('button',{name:'Следующий вопрос'}).click();
  await voice.getByRole('button',{name:'Открыть вопрос и ответить голосом'}).click();
  await voice.getByRole('heading',{name:'Назови карту',exact:true}).waitFor();
  await voice.evaluate(()=>window.fakeMic.onerror({error:'not-allowed'}));
  await voice.getByRole('status').getByText(/Введи карту вручную/).waitFor();
  const fallback=STACK[Number(await voice.locator('.prompt strong').textContent())-1];
  await voice.locator('#answer').fill(fallback);
  await voice.getByRole('button',{name:'Проверить',exact:true}).click();
  await voice.getByRole('heading',{name:'Верно',exact:true}).waitFor();
  assert.doesNotMatch(await voice.locator('.result-box').innerText(),/до отправки/);
  console.log('PASS: simulated voice start/transcript/confirmation and permission-failure fallback; physical microphone not tested.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
