const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');

const root=path.resolve(__dirname,'..');
const worker=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const cacheName=worker.match(/const CACHE='([^']+)'/)?.[1];
if(!cacheName)throw new Error('Service worker cache name not found');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.webp':'image/webp','.png':'image/png','.ttf':'font/ttf','.otf':'font/otf'};
let version='old';
const server=http.createServer((request,response)=>{
  const pathname=decodeURIComponent(new URL(request.url,'http://localhost').pathname);
  if(pathname==='/sw.js'){
    response.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'});
    response.end(worker.replace(`const CACHE='${cacheName}'`,`const CACHE='stack-test-${version}'`));
    return;
  }
  const file=path.resolve(root,'.'+pathname.replace(/\/$/,'/index.html'));
  if(!file.startsWith(root+path.sep)){response.writeHead(403).end();return}
  fs.readFile(file,(error,data)=>{
    if(error){response.writeHead(404).end();return}
    response.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(data);
  });
});

(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin=`http://127.0.0.1:${server.address().port}/`;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
  try{
    for(const route of ['index.html','trainer.html']){
      version='old';
      const context=await browser.newContext();
      try{
        const page=await context.newPage();
        await page.goto(origin+route);
        await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
        version='new';
        await page.evaluate(async()=>{const registration=await navigator.serviceWorker.getRegistration();await registration.update()});
        await page.getByRole('button',{name:'Обновить',exact:true}).waitFor();
        await page.getByRole('button',{name:'Обновить',exact:true}).click();
        await page.waitForFunction(async()=>{
          const keys=await caches.keys();
          return keys.includes('stack-test-new')&&!keys.includes('stack-test-old');
        });
        if(route==='trainer.html'){
          await page.getByRole('button',{name:'Заметки к картам'}).click();
          await page.getByRole('button',{name:'Предыдущая'}).waitFor();
          await page.getByRole('button',{name:'Следующая'}).waitFor();
        }else{
          await page.getByRole('heading',{name:'A.C.A.A.N.'}).waitFor();
        }
        console.log(`PASS: ${route} offers a manual update and loads the new offline bundle.`);
      }finally{await context.close()}
    }
  }finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
})().catch(error=>{console.error(error);server.close();process.exitCode=1});
