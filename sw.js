const CACHE='lavka-site-v4',FILES=["./","./app.js","./app.webmanifest","./apple.png","./design.js","./icon.png","./icons.js","./index.html","./large.png","./licenses.txt","./site.css","./style.css","./art/beach.jpg","./art/cat.jpg","./art/city.jpg","./art/coast.jpg","./art/couple.jpg","./art/dog.jpg","./art/flower.jpg","./art/friends.jpg","./art/hike.jpg","./art/hug.jpg","./art/italy.jpg","./art/kid.jpg","./art/lake.jpg","./art/Manrope-LICENSE.txt","./art/manrope.ttf","./art/mountain.jpg","./art/sand.jpg","./art/sea.jpg","./art/sun.jpg","./art/tulip.jpg","./art/van.jpg","./art/woman.jpg"];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(url=>new Request(url,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('lavka-site-')&&k!==CACHE)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
 e.respondWith(caches.open(CACHE).then(async c=>(await c.match(e.request,{ignoreSearch:true}))||fetch(e.request)));
});
