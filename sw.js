const CACHE='stack-v41';
self.addEventListener('install',event=>{event.waitUntil((async()=>{const c=await caches.open(CACHE);await c.addAll(['./','./index.html','./app.js','./logic.js','./controls.css','./controls.js','./trainer.html','./trainer.css','./trainer.js','./memory-hints.js','./notes-editor.js','./training-logic.js','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/icon-1024.png','./icons/apple-touch-icon.png','./icons/favicon-32.png','./fonts/YanoneKaffeesatz.ttf','./fonts/Commissioner.ttf','./fonts/DrukTextCyr-Bold.otf'].map(asset=>new Request(new URL(asset,self.registration.scope),{cache:'reload'})));await c.addAll('A 2 3 4 5 6 7 8 9 10 J Q K'.split(' ').flatMap(r=>['C','D','H','S'].map(s=>new Request(new URL('./cards/'+r+s+'.webp',self.registration.scope),{cache:'reload'}))));
 // One-time recovery for installed trainers without an update prompt.
 // Activate only after the full offline bundle succeeds; do not reload open pages.
 await self.skipWaiting();})())});
self.addEventListener('activate',event=>{event.waitUntil((async()=>{for(const key of await caches.keys())if(key!==CACHE&&key.startsWith('stack-'))await caches.delete(key);await self.clients.claim()})())});
self.addEventListener('fetch',event=>{if(event.request.method!=='GET')return;event.respondWith((async()=>{const activeCache=await caches.open(CACHE);const cached=await activeCache.match(event.request,{ignoreSearch:true});if(cached)return cached;return fetch(event.request)})())});

self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')self.skipWaiting()});
