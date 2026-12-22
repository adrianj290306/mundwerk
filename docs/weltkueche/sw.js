/* Weltküche Service Worker. Netz zuerst, Cache als Reserve: Änderungen auf GitHub kommen
   ohne neue Version an, offline läuft der letzte Stand. Hier muss man für neue Gerichte nichts anfassen. */
const CACHE="weltkueche-v1";
const FILES=["./","gerichte.json","neue-gerichte.txt","manifest.webmanifest","icon-192.png","icon-512.png",
  "fonts/Archivo-latin-500.woff2",
  "fonts/Archivo-latin-ext-500.woff2",
  "fonts/Fraunces-italic-latin-500.woff2",
  "fonts/Fraunces-italic-latin-ext-500.woff2",
  "fonts/Fraunces-latin-400.woff2",
  "fonts/Fraunces-latin-ext-400.woff2",
  "fonts/SpaceMono-latin-400.woff2",
  "fonts/SpaceMono-latin-700.woff2",
  "fonts/SpaceMono-latin-ext-400.woff2",
  "fonts/SpaceMono-latin-ext-700.woff2"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:"reload"})))).then(()=>self.skipWaiting())));
// Nur eigene Caches aufräumen: MUNDWERK liegt auf derselben Domain
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("weltkueche-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET"||!u.href.startsWith(self.registration.scope))return;
  const key=e.request.mode==="navigate"?self.registration.scope:u.origin+u.pathname;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE), hit=await c.match(key);
    if(hit&&/\.(woff2|png)$/.test(u.pathname))return hit;
    const net=fetch(u.href,{cache:"no-cache"}).then(async r=>{if(r.ok)await c.put(key,r.clone());return r});
    if(!hit)return net;
    e.waitUntil(net.catch(()=>{}));
    // Lahmes Netz: nach 1,5 s den letzten Stand zeigen
    return Promise.race([net.then(r=>r.ok?r:hit).catch(()=>hit),new Promise(ok=>setTimeout(ok,1500,hit))]);
  })());
});
