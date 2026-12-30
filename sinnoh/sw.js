const C='mi-sinnoh-e1bba24b',F=['./','dex.json','cartas.json','normales.json','manifest.webmanifest','icon-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>{const v=k.filter(x=>x.startsWith('mi-sinnoh-')&&x!=C);return Promise.all(v.map(x=>caches.delete(x))).then(()=>self.clients.claim()).then(()=>v.length?self.clients.matchAll({type:'window'}):[]).then(l=>{for(const c of l)c.navigate(c.url).catch(()=>{})})})));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!='GET'||u.origin!=location.origin)return;
e.respondWith(fetch(e.request.mode=='navigate'?e.request.url:e.request,{cache:'no-cache'}).then(r=>{if(r.ok){const c=r.clone();caches.open(C).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('./'))))});
