const cache='sobretaula:'+self.registration.scope+':v2';
const shell=['./','./index.html','./style.css','./app.js','./providers.js','./reading.js','./practice.mp3','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(cache).then(store=>store.addAll(shell))));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||!event.request.url.startsWith(self.registration.scope))return;
  event.respondWith(fetch(event.request).catch(()=>caches.open(cache).then(store=>store.match(event.request))));
});

self.addEventListener('activate',event=>{
  const prefix='sobretaula:'+self.registration.scope+':';
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cache).map(k=>caches.delete(k)))));
});
