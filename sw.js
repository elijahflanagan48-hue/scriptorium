/* Ad fontes: кэш для мгновенного открытия и работы без сети.
   Данные (data/) — сразу из кэша, обновление в фоне; скрипты со ?v= — из кэша;
   сама страница — из сети, при отсутствии сети — из кэша. */
const V='scriptorium-3';
self.addEventListener('install',()=>self.skipWaiting());
/* Обновление данных: когда меняются уже сохранённые на устройстве файлы (выравнивание слов, оглавление),
   увеличиваем DV и перечисляем изменённые папки в DRX — после обновления приложения они тихо перекачиваются в фоне.
   Без этого старые копии из кэша показывались бы до следующего открытия каждой главы. */
const DV='2026-12-10e',DRX=/\/data\/(tr\/|trc\/|lex_ru_|orig\/|origc\/|index\.json|ru_gloss\.json|alc\/|align\/|wr\/|t2s\/|ix\/)/;
async function refreshData(){
  const c=await caches.open(V),mk=new Request('./__data_version');const m=await c.match(mk);if(m&&(await m.text())===DV)return;
  const keys=(await c.keys()).filter(r=>DRX.test(new URL(r.url).pathname));let i=0;
  await Promise.all(Array.from({length:4},async()=>{while(i<keys.length){const r=keys[i++];try{const res=await fetch(r.url,{cache:'no-cache'});if(res.ok)await c.put(r,res)}catch(e){}}}));
  await c.put(mk,new Response(DV))}
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k!==V)await caches.delete(k);await self.clients.claim();refreshData().catch(()=>{})})()));
self.addEventListener('message',e=>{if(e.data==='refresh-data')e.waitUntil(refreshData().catch(()=>{}))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==location.origin)return;
  if(r.mode==='navigate'){ // страница — сначала из сети (чтобы обновления приходили сразу), без сети — из кэша
    e.respondWith(caches.open(V).then(async c=>{
      try{const res=await Promise.race([fetch(r,{cache:'no-cache'}),new Promise((_,j)=>setTimeout(()=>j('t'),3500))]);if(res.ok)c.put('./',res.clone());return res}
      catch(err){return (await c.match('./'))||fetch(r)}}));return}
  if(u.pathname.includes('/data/')){
    e.respondWith(caches.open(V).then(async c=>{const m=await c.match(r);
      const net=fetch(r).then(res=>{if(res.ok)c.put(r,res.clone());return res}).catch(()=>m);
      if(m){e.waitUntil(net.catch(()=>{}));return m}return net}));return}
  e.respondWith(caches.open(V).then(async c=>{const m=await c.match(r);if(m&&u.search)return m;
    try{const res=await fetch(r);if(res.ok)c.put(r,res.clone());return res}catch(err){return m||Response.error()}}));
});
