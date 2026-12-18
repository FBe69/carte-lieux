// Version 2026-12-18 : réseau d'abord (mise à jour visible dès la première ouverture), copie du téléphone si pas de réseau.
const V='carte-v2';
const FICHIERS=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png','lib/maplibre-gl.js','lib/maplibre-gl.css','lib/pmtiles.js'].concat(
 ['Noto Sans Regular','Noto Sans Italic','Noto Sans Medium'].flatMap(f=>['0-255','256-511','8192-8447'].map(r=>'fonts/'+encodeURIComponent(f)+'/'+r+'.pbf')));
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(V).then(c=>Promise.all(FICHIERS.map(u=>c.add(new Request(u,{cache:'reload'})).catch(()=>{})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
// Réseau avec délai maximal : au-delà, on se rabat sur la copie du téléphone.
function reseau(r,ms){
  return new Promise(ok=>{
    const t=setTimeout(()=>ok(null),ms);
    fetch(r,{cache:'no-cache'}).then(rep=>{clearTimeout(t);ok(rep&&rep.ok?rep:null)}).catch(()=>{clearTimeout(t);ok(null)});
  });
}
self.addEventListener('fetch',e=>{
  const r=e.request;
  if(r.method!=='GET')return;
  const u=new URL(r.url);
  if(u.origin!==location.origin)return;
  if(u.pathname.includes('/cartes/'))return;      // la carte est gérée par la page elle-même
  if(r.headers.has('range'))return;
  e.respondWith((async()=>{
    const c=await caches.open(V);
    const page=r.mode==='navigate'||/\.(html|js|css|webmanifest)$/.test(u.pathname)||u.pathname.endsWith('/');
    if(page){
      // Page et scripts : réseau d'abord, pour avoir tout de suite la dernière version.
      const rep=await reseau(r,4000);
      if(rep){c.put(r,rep.clone());return rep}
      const memo=await c.match(r,{ignoreSearch:true});
      if(memo)return memo;
      return new Response('Hors-ligne',{status:503});
    }
    // Polices et icônes : copie du téléphone d'abord (elles ne changent pas).
    const memo=await c.match(r,{ignoreSearch:true});
    if(memo)return memo;
    const rep=await fetch(r).catch(()=>null);
    if(rep&&rep.ok){c.put(r,rep.clone());return rep}
    if(u.pathname.endsWith('.pbf'))return new Response(new Uint8Array(0),{status:200,headers:{'Content-Type':'application/x-protobuf'}});
    return new Response('Hors-ligne',{status:503});
  })());
});
