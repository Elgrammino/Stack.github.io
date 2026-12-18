const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const origin=process.env.STACK_TEST_URL||'http://127.0.0.1:8766/';
(async()=>{
 const {STACK}=await import('../logic.js');
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  const context=await browser.newContext({...devices['iPhone SE'],viewport:{width:360,height:640},hasTouch:false});
  const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(origin);
  await page.getByRole('link',{name:'Сборка колоды',exact:true}).click();
  await page.getByRole('heading',{name:'Собрать мнемонику'}).waitFor();
  const src=()=>page.locator('#builder-card').getAttribute('src');
  assert.match(await src(),/cards\/4C\.webp$/);
  assert.equal(await page.locator('#builder-count').textContent(),'1 из 52');
  // свайп влево мышью по карте → следующая
  const box=await page.locator('#builder-stage').boundingBox();
  await page.mouse.move(box.x+box.width*.8,box.y+box.height/2);
  await page.mouse.down();await page.mouse.move(box.x+box.width*.2,box.y+box.height/2,{steps:8});await page.mouse.up();
  await page.waitForFunction(()=>document.querySelector('#builder-count').textContent==='2 из 52');
  await page.waitForTimeout(350);
  assert.match(await src(),/cards\/2H\.webp$/);
  // кнопки и клавиши проходят всю колоду
  await page.locator('#builder-stage').focus();
  for(let i=2;i<52;i++){await page.keyboard.press('ArrowLeft');await page.waitForTimeout(450);
    assert.match(await src(),new RegExp('cards/'+STACK[i]+'\\.webp$'));}
  assert.equal(await page.locator('#builder-count').textContent(),'52 из 52');
  assert.match(await src(),/cards\/9D\.webp$/);
  await page.keyboard.press('ArrowLeft');await page.waitForTimeout(450);
  await page.getByText('Все 52 карты на месте').waitFor();
  await page.getByRole('button',{name:'Собрать заново'}).click();
  await page.waitForFunction(()=>document.querySelector('#builder-count').textContent==='1 из 52');
  await page.getByRole('button',{name:'К тренировке'}).click();
  await page.getByRole('heading',{name:'Тренировка'}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),360);
  assert.deepEqual(errors,[]);
  console.log('builder OK');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
