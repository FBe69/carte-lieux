const V='carte-v1';
const FICHIERS=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png','lib/maplibre-gl.js','lib/maplibre-gl.css','lib/pmtiles.js'].concat(
 ['Noto Sans Regular','Noto Sans Italic','Noto Sans Medium'].flatMap(f=>['0-255','256-511','8192-8447'].map(r=>'fonts/'+encodeURIComponent(f)+'/'+r+'.pbf')));
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(V).then(c=>Promise.all(FICHIERS.map(u=>c.add(u).catch(()=>{})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const r=e.request;
  if(r.method!=='GET')return;
  const u=new URL(r.url);
  if(u.origin!==location.origin)return;
  if(u.pathname.includes('/cartes/'))return;      // la carte est gérée par la page elle-même
  if(r.headers.has('range'))return;
  e.respondWith((async()=>{
    const c=await caches.open(V);
    const memo=await c.match(r,{ignoreSearch:true});
    const reseau=fetch(r).then(rep=>{if(rep&&rep.ok)c.put(r,rep.clone());return rep}).catch(()=>null);
    if(memo){e.waitUntil(reseau);return memo}
    const rep=await reseau;
    if(rep)return rep;
    if(u.pathname.endsWith('.pbf'))return new Response(new Uint8Array(0),{status:200,headers:{'Content-Type':'application/x-protobuf'}});
    return new Response('Hors-ligne',{status:503});
  })());
});
