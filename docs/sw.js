/* MUNDWERK Service Worker: hält die App offline verfügbar. */
const CACHE="mundwerk-7f3c07a835";
const FILES=["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png","icon-maskable-512.png","fonts/V8mDoQDjQSkFtoMM3T6r8E7mPb54C-s0.woff2","fonts/V8mDoQDjQSkFtoMM3T6r8E7mPb94C-s0.woff2","fonts/V8mDoQDjQSkFtoMM3T6r8E7mPbF4Cw.woff2","fonts/i7dMIFZifjKcF5UAWdDRaPpZUFWaHg.woff2","fonts/i7dMIFZifjKcF5UAWdDRaPpZUFqaHjyV.woff2","fonts/i7dMIFZifjKcF5UAWdDRaPpZUFuaHjyV.woff2","fonts/i7dPIFZifjKcF5UAWdDRYE58RWq7.woff2","fonts/i7dPIFZifjKcF5UAWdDRYE98RWq7.woff2","fonts/i7dPIFZifjKcF5UAWdDRYEF8RQ.woff2"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("mundwerk-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET")return;
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(hit=>hit||fetch(e.request).catch(()=>caches.match("index.html"))));
});
