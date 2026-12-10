const cache='sobretaula:'+self.registration.scope+':v18';
const shell=['./','./index.html','./transcripcio/','./transcripcio/manifest.webmanifest','./style.css','./locale.js','./voice.js','./app.js','./providers.js','./reading.js','./practice.mp3','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(cache).then(store=>store.addAll(shell.map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||!event.request.url.startsWith(self.registration.scope))return;
  event.respondWith(caches.open(cache).then(async store=>await store.match(event.request)||fetch(event.request)));
});

self.addEventListener('activate',event=>{
  const prefix='sobretaula:'+self.registration.scope+':';
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cache).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
