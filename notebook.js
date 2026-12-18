'use strict';
/* Блокнот: свободные заметки (как «Заметки» в iOS) со ссылками на стихи Библии и места из Библиотеки.
   Хранение: S.nb = {id:{b:текст, a:[вложения], c:создана, u:изменена, pin:0|1}}; первая строка — заголовок.
   Вложение: {k:'b', r:'John.3.16', e:18?} — стих/отрывок Библии; {k:'l', w, p, c, v, l:подпись} — место в Библиотеке.
   Ссылки, написанные прямо в тексте («Ин 3:16», «1 Кор 13:4–7»), распознаются сами.
   Синхронизация — через Sync (метки времени 'b:'+id). */
const NB=(()=>{
  const st={open:null,q:'',undo:null};
  const all=()=>S.nb||(S.nb={});
  const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  const touch=id=>{const n=all()[id];if(n)n.u=Date.now();stamp('b:'+id)};
  const split=b=>{b=b||'';const i=b.indexOf('\n');return i<0?[b,'']:[b.slice(0,i),b.slice(i+1)]};
  const bodyHTML=n=>n.h!=null?NBE.clean(n.h):NBE.fromText(split(n.b)[1]);
  const join=()=>{const t=($('#nbtitle')||{}).value||'',el=$('#nbtext'),x=el?NBE.toText(el):'';return x?t+'\n'+x:t};
  const title=n=>{const l=(n.b||'').split('\n').map(s=>s.trim()).find(Boolean);return l?l.replace(/^#+\s*/,''):'Новая заметка'};
  const preview=n=>{const ls=(n.b||'').split('\n').map(s=>s.trim()).filter(Boolean);return ls.slice(1).join(' ').slice(0,140)};
  const fmtD=t=>{if(!t)return'';const d=new Date(t),n=new Date();
    if(d.toDateString()===n.toDateString())return d.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
    const y=new Date(n);y.setDate(n.getDate()-1);if(d.toDateString()===y.toDateString())return'вчера';
    return d.toLocaleDateString('ru-RU',d.getFullYear()===n.getFullYear()?{day:'numeric',month:'short'}:{day:'2-digit',month:'2-digit',year:'2-digit'})};
  const wide=()=>innerWidth>=900;
  const gdot=bid=>`<span class="gdot g-${genreOf(bid)}"></span>`;

  /* ---------- ссылки ---------- */
  const RX=/(^|[^\p{L}\d])((?:[1-4]\s?)?\p{Lu}[\p{L}]{0,15}\.?)\s?(\d{1,3})\s?:\s?(\d{1,3})(?:\s?[-–—]\s?(\d{1,3}))?/gu;
  function detect(text){const out=[],seen=new Set();let m;RX.lastIndex=0;
    while((m=RX.exec(text||''))){const b=findBook(m[2].replace(/\.$/,''));if(!b)continue;const c=+m[3],v=+m[4];if(c<1||c>b.chapters||v<1)continue;
      const e=m[5]&&+m[5]>v?+m[5]:0,key=`${b.id}.${c}.${v}${e?'-'+e:''}`;if(seen.has(key))continue;seen.add(key);out.push({k:'b',r:`${b.id}.${c}.${v}`,e})}
    return out}
  const bLabel=a=>{const[b,c,v]=a.r.split('.');return `${bookAb(b)} ${c}:${v}${a.e?'–'+a.e:''}`};
  const aLabel=a=>a.k==='b'?bLabel(a):a.l;
  const aKey=a=>a.k==='b'?'b|'+a.r+'|'+(a.e||''):`l|${a.w}|${a.p}|${a.c}|${a.v}`;
  const chip=(a,i,auto)=>`<button class="nbchip${auto?' auto':''}${a.k==='l'?' lib':''}" data-nbref="${esc(JSON.stringify(a))}">${a.k==='b'?`<span class="g">${gdot(a.r.split('.')[0])}</span>`:'<span class="lb">📜</span>'}${esc(aLabel(a))}${auto?'':`<span class="x" data-nbdel="${i}" title="Открепить">×</span>`}</button>`;

  /* ---------- экран ---------- */
  function sorted(){const q=st.q.trim().toLowerCase().replace(/ё/g,'е');
    return Object.entries(all()).filter(([,n])=>!q||((n.b||'')+' '+(n.a||[]).map(aLabel).join(' ')).toLowerCase().replace(/ё/g,'е').includes(q))
      .sort((x,y)=>(y[1].pin|0)-(x[1].pin|0)||(y[1].u||0)-(x[1].u||0))}
  function listHTML(){const L=sorted();
    if(!L.length)return `<div class="nbempty">${st.q?'Ничего не нашлось.':'Здесь будут ваши записи: мысли, конспекты, планы уроков. Нажмите «Новая заметка».'}</div>`;
    let h='',pinHead=false,restHead=false;
    for(const [id,n] of L){
      if(n.pin&&!pinHead){h+='<div class="nbsec">Закреплённые</div>';pinHead=true}
      if(!n.pin&&pinHead&&!restHead){h+='<div class="nbsec">Заметки</div>';restHead=true}
      const na=(n.a||[]).length+detect(n.b).length;
      h+=`<button class="nbit${st.open===id?' on':''}" data-nbopen="${id}"><b>${esc(title(n))}</b><span class="m"><i>${esc(fmtD(n.u))}</i> ${esc(preview(n))||'<span class="mute">Нет дополнительного текста</span>'}</span>${na?`<span class="nbn">🔗 ${na}</span>`:''}</button>`}
    return h}
  function editorHTML(id){const n=all()[id];if(!n)return `<div class="nbblank"><p>Выберите заметку слева или создайте новую.</p></div>`;
    const att=n.a||[],keys=new Set(att.map(aKey)),auto=detect(n.b).filter(a=>!keys.has(aKey(a)));
    return `<div class="nbed" data-nbid="${id}">
      <div class="nbbar"><button class="mini nbback" data-nbback>‹ Заметки</button><span class="nbdate">${esc(new Date(n.u||n.c).toLocaleString('ru-RU',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'}))}</span><span class="spacer"></span>
        <button class="mini" data-nbadd title="Прикрепить ссылку на Библию или книгу">＋ Ссылка</button>
        <button class="mini${n.pin?' on':''}" data-nbpin title="${n.pin?'Открепить сверху':'Закрепить сверху'}">${n.pin?'📌 Закреплена':'📌'}</button>
        <button class="mini" data-nbshare title="Скопировать или поделиться">⤴︎</button>
        <button class="mini nbdelb" data-nbrm title="Удалить заметку">🗑</button></div>
      ${NBE.toolbar()}
      <input id="nbtitle" class="nbtitle" placeholder="Заголовок" value="${esc(split(n.b)[0])}" autocomplete="off">
      <div id="nbtext" class="nbtext" contenteditable="true" spellcheck="true" data-ph="Текст заметки… Ссылки вроде «Ин 3:16» или «1 Кор 13:4–7» станут кнопками.">${bodyHTML(n)}</div>
      <div class="nbrefs" id="nbrefs">${refsHTML(n)}</div></div>`}
  function refsHTML(n){const att=n.a||[],keys=new Set(att.map(aKey)),auto=detect(n.b).filter(a=>!keys.has(aKey(a)));
    if(!att.length&&!auto.length)return `<div class="hint">Ссылок пока нет. Нажмите «＋ Ссылка» или напишите место в тексте, например «Рим 8:28».</div>`;
    return (att.length?`<div class="nbcap">Прикреплено</div><div class="nbchips">${att.map((a,i)=>chip(a,i,false)).join('')}</div>`:'')+
      (auto.length?`<div class="nbcap">Упомянуто в тексте</div><div class="nbchips">${auto.map(a=>chip(a,-1,true)).join('')}</div>`:'')}
  function render(){const box=$('#nbbox');if(!box)return;
    if(st.open&&!all()[st.open])st.open=null;
    if(!st.open&&wide()&&!st.q){const f=sorted()[0];if(f)st.open=f[0]}
    box.className='nbw'+(st.open?' has-open':'');
    box.innerHTML=`<div class="nbside"><div class="nbtools"><input id="nbq" type="search" placeholder="Поиск по заметкам" value="${esc(st.q)}" autocomplete="off"><button class="mini nbnew" data-nbnew>＋ Новая заметка</button></div><div class="nblist" id="nblist">${listHTML()}</div></div>`+
      `<div class="nbmain" id="nbmain">${editorHTML(st.open)}</div>`;
    hook()}
  const refreshList=()=>{const l=$('#nblist');if(l)l.innerHTML=listHTML()};
  const refreshRefs=()=>{const n=all()[st.open],r=$('#nbrefs');if(n&&r)r.innerHTML=refsHTML(n)};
  const autosize=()=>{};
  /* изменения в тексте: сохраняем HTML и простой текст (для списка, поиска и распознавания ссылок) */
  function edited(){const n=all()[st.open],el=$('#nbtext');if(!n||!el)return;NBE.normalize(el);n.h=el.innerHTML;n.b=join();n.u=Date.now();
    const id=st.open;if(st.dirty&&st.dirty!==id)stamp('b:'+st.dirty);st.dirty=id;
    clearTimeout(st.ti);st.ti=setTimeout(()=>{flush();refreshList();refreshRefs()},600)}
  /* дописать несохранённое: при переходе к другой заметке, в другой раздел и при закрытии приложения */
  const flush=()=>{const id=st.dirty;st.dirty=null;clearTimeout(st.ti);if(id)stamp('b:'+id)};
  addEventListener('pagehide',flush);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush()});
  function leave(){flush();const id=st.open;dropEmpty(id);if(id&&!all()[id])st.open=null;closePop()}
  function hook(){const el=$('#nbtext');if(!el)return;NBE.attach(el,{onChange:edited,onRef:()=>{st.ins=true;addSheet()}});
    el.addEventListener('input',edited);el.addEventListener('focusout',()=>{if(NBE.linkify(el))edited()});
    if(NBE.linkify(el)){const n=all()[st.open];if(n)n.h=el.innerHTML}}

  /* пустая заметка без ссылок не сохраняется, когда из неё уходят */
  function dropEmpty(id){const n=id&&all()[id];if(n&&!(n.b||'').trim()&&!(n.a||[]).length){delete all()[id];stamp('b:'+id)}}
  function create(body,att){const id=newId(),t=Date.now();all()[id]={b:body||'',a:att||[],c:t,u:t,pin:0};touch(id);return id}
  function openNote(id,focus){if(st.open!==id)dropEmpty(st.open);st.open=id;if(S.sec!=='notes'){NB.want=true;showSec('notes')}else render();
    if(!wide())scrollTo(0,0);if(focus)setTimeout(()=>{const t=$('#nbtitle');if(t)t.focus()},60)}
  function remove(id){const n=all()[id];if(!n)return;st.undo={id,n};delete all()[id];stamp('b:'+id);if(st.open===id)st.open=null;render();
    toastU('Заметка удалена','Вернуть',()=>{if(!st.undo)return;all()[st.undo.id]=st.undo.n;touch(st.undo.id);st.open=st.undo.id;st.undo=null;render()})}
  /* при уходе со страницы — закрыть меню панели */
  function toastU(msg,act,fn){let t=$('#toast');if(!t){t=document.createElement('div');t.id='toast';t.className='toast';document.body.appendChild(t)}
    t.innerHTML=esc(msg)+(act?` <button class="tbtn">${esc(act)}</button>`:'');t.classList.add('on');clearTimeout(t._h);
    const b=t.querySelector('.tbtn');if(b)b.onclick=()=>{fn();t.classList.remove('on')};t._h=setTimeout(()=>t.classList.remove('on'),act?6000:2200)}

  /* ---------- предпросмотр ссылки ---------- */
  async function preview_(a,el,inline){
    if(a.k==='l'){Lib.open(a.w,a.p,a.c,a.v===''?null:{k:String(a.v),c:String(a.c)});return}
    const[b,c,v]=a.r.split('.'),pop=$('#nbpop')||document.body.appendChild(Object.assign(document.createElement('div'),{id:'nbpop',className:'nbpop'}));
    pop.innerHTML=`<div class="h"><b>${esc(bookRu(b))} ${c}:${v}${a.e?'–'+a.e:''}</b></div><div class="t">Загружаю…</div>`;pop.hidden=false;place(pop,el);
    const d=await loadChapter(b,+c),p=primary();const vs=[];for(let i=+v;i<=(a.e||+v);i++){const x=p&&d.tr[p]&&d.tr[p][i];if(x)vs.push(`<sup>${i}</sup>${esc(x)}`)}
    pop.innerHTML=`<div class="h"><b>${esc(bookRu(b))} ${c}:${v}${a.e?'–'+a.e:''}</b>${p?`<span class="mute">${esc(shortName(p))}</span>`:''}</div><div class="t">${vs.join(' ')||'<span class="mute">Текст не найден в выбранном переводе.</span>'}</div>`+
      `<div class="acts"><button class="mini" data-nbgo="${a.r}">Открыть в тексте</button>${inline?'':`<button class="mini" data-nbins="${esc(JSON.stringify(a))}">Вставить в текст</button>`}<button class="mini" data-nbpopx>Закрыть</button></div>`;place(pop,el)}
  function place(pop,el){const r=el.getBoundingClientRect(),w=Math.min(420,innerWidth-16);pop.style.width=w+'px';pop.style.left=Math.min(Math.max(8,r.left),innerWidth-w-8)+'px';
    const h=pop.offsetHeight;pop.style.top=(r.bottom+8+h<innerHeight?r.bottom+8:Math.max(8,r.top-h-8))+'px'}
  const closePop=()=>{const p=$('#nbpop');if(p)p.hidden=true};

  /* ---------- окно «прикрепить ссылку» и «добавить в заметку» ---------- */
  function addSheet(){const L=S.lib&&S.lib.w?S.lib:null;
    openModal(`<h3>${st.ins?'Вставить ссылку на стих':'Прикрепить ссылку'}</h3><p class="hint">Место в Библии: «Ин 3:16», «Быт 1:1–3», «Пс 22».</p><form id="nbaf" class="accf"><input id="nbai" placeholder="Например: Рим 8:28–30" autocomplete="off"><div id="nbap" class="hint"></div><div class="acts"><button class="mini" type="submit">${st.ins?'Вставить':'Прикрепить'}</button><button class="mini" type="button" data-nbcancel>Отмена</button></div></form>`+
      (L&&!st.ins?`<div class="nbcap mt">Библиотека</div><button class="mini" data-nblibcur>📜 Последнее открытое место в Библиотеке</button>`:'')+
      `<p class="hint mt">Из текста Библии: нажмите номер стиха → «В блокнот». Из Библиотеки: нажмите номер места слева от абзаца.</p>`);
    setTimeout(()=>{const i=$('#nbai');if(i)i.focus()},60)}
  function parseRange(s){const m=s.trim().match(/^(.*?)(?:\s*[-–—]\s*(\d{1,3}))?$/),r=parseRef(m[1]);if(!r)return null;
    return{k:'b',r:`${r.book}.${r.ch}.${r.v||1}`,e:r.v&&m[2]&&+m[2]>r.v?+m[2]:(!r.v?0:0)}}
  function attach(id,a){const n=all()[id];if(!n)return false;n.a=n.a||[];if(n.a.some(x=>aKey(x)===aKey(a)))return false;n.a.push(a);touch(id);return true}
  /* из чтения или Библиотеки: выбрать заметку */
  function pick(a){const L=sorted().slice(0,30);
    openModal(`<h3>В блокнот: ${esc(aLabel(a))}</h3><div class="nbpick"><button class="nbit new" data-nbpk="new"><b>＋ Новая заметка</b></button>${L.map(([id,n])=>`<button class="nbit" data-nbpk="${id}"><b>${esc(title(n))}</b><span class="m"><i>${esc(fmtD(n.u))}</i> ${esc(preview(n))}</span></button>`).join('')}</div>`);
    $('#sheet').dataset.nba=JSON.stringify(a)}

  /* ---------- события ---------- */
  document.addEventListener('click',e=>{const t=e.target;
    if(!t.closest('#nbpop')&&!t.closest('[data-nbref]')&&!t.closest('#nbtext a.nbr'))closePop();
    const pk=t.closest('[data-nbpk]');if(pk){const a=JSON.parse($('#sheet').dataset.nba||'null');if(!a)return;closeModal();let id=pk.dataset.nbpk;
      if(id==='new'){id=create('',[a]);toastU('Новая заметка создана','Открыть',()=>openNote(id,true))}else{attach(id,a);toastU('Добавлено в «'+title(all()[id])+'»','Открыть',()=>openNote(id))}
      return}
    if(t.closest('[data-nblibcur]')){const L=S.lib;closeModal();Lib.man(L.w).then(w=>{const a={k:'l',w:L.w,p:L.p,c:L.c,v:'',l:`${w?w.title_ru:L.w} · ${Lib.part(w,L.p)}${L.c?' · '+L.c:''}`};if(attach(st.open,a))render()});return}
    const go_=t.closest('[data-nbgo]');if(go_){closePop();const[b,c,v]=go_.dataset.nbgo.split('.');go(b,+c,+v);return}
    const ins=t.closest('[data-nbins]');if(ins){closePop();const a=JSON.parse(ins.dataset.nbins);NBE.insertRef(a,bLabel(a));return}
    if(t.closest('[data-nbpopx]')){closePop();return}
    if(t.closest('[data-nbcancel]')){st.ins=false;closeModal();return}
    if(!t.closest('#nbbox'))return;
    if(t.closest('[data-nbnew]')){dropEmpty(st.open);const id=create('');st.q='';openNote(id,true);return}
    const op=t.closest('[data-nbopen]');if(op){if(st.open!==op.dataset.nbopen)dropEmpty(st.open);st.open=op.dataset.nbopen;render();if(!wide())scrollTo(0,0);return}
    if(t.closest('[data-nbback]')){dropEmpty(st.open);st.open=null;render();return}
    const dl=t.closest('[data-nbdel]');if(dl){e.stopPropagation();const n=all()[st.open];n.a.splice(+dl.dataset.nbdel,1);touch(st.open);refreshRefs();refreshList();return}
    const rf=t.closest('[data-nbref]');if(rf){preview_(JSON.parse(rf.dataset.nbref),rf);return}
    const il=t.closest('#nbtext a.nbr');if(il){e.preventDefault();preview_({k:'b',r:il.dataset.r,e:+il.dataset.e||0},il,true);return}
    if(t.closest('[data-nbadd]')){st.ins=false;addSheet();return}
    if(t.closest('[data-nbpin]')){const n=all()[st.open];n.pin=n.pin?0:1;touch(st.open);render();return}
    if(t.closest('[data-nbrm]')){remove(st.open);return}
    if(t.closest('[data-nbshare]')){const n=all()[st.open];const txt=(n.b||'')+((n.a||[]).length?'\n\nСсылки: '+n.a.map(aLabel).join('; '):'');
      if(navigator.share)navigator.share({title:title(n),text:txt}).catch(()=>{});else navigator.clipboard&&navigator.clipboard.writeText(txt).then(()=>toastU('Скопировано'));return}
  });
  document.addEventListener('input',e=>{
    if(e.target.id==='nbtitle'){edited();return}
    if(e.target.id==='nbq'){st.q=e.target.value;refreshList();return}
    if(e.target.id==='nbai'){const a=parseRange(e.target.value),p=$('#nbap');if(p)p.textContent=a?'→ '+bookRu(a.r.split('.')[0])+' '+a.r.split('.').slice(1).join(':')+(a.e?'–'+a.e:''):''}
  });
  document.addEventListener('submit',e=>{if(e.target.id!=='nbaf')return;e.preventDefault();const a=parseRange($('#nbai').value);
    if(!a){$('#nbap').textContent='Не понял ссылку. Пример: «Ин 3:16» или «Быт 1:1–3».';return}closeModal();if(st.ins){st.ins=false;NBE.insertRef(a,bLabel(a))}else{attach(st.open,a);refreshRefs();refreshList()}});
  document.addEventListener('keydown',e=>{if(e.target.id==='nbtitle'&&e.key==='Enter'){e.preventDefault();const t=$('#nbtext');if(t){t.focus();const r=document.createRange();r.setStart(t,0);r.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(r)}}});
  addEventListener('resize',()=>{if(S.sec==='notes')autosize()});

  /* пришли изменения с другого устройства */
  function applied(){if(S.sec!=='notes'||!$('#nbbox'))return;const ta=$('#nbtext'),n=all()[st.open];
    if(!n||!ta){render();return}const ti=$('#nbtitle'),[a]=split(n.b);if(!ta.contains(document.activeElement)&&document.activeElement!==ti){const h=bodyHTML(n);if(ta.innerHTML!==h)ta.innerHTML=h;if(ti.value!==a)ti.value=a}refreshList();refreshRefs()}
  return{leave,render,applied,create,attach,pick,openNote,detect,title,get open(){return st.open},set open(v){st.open=v},want:false};
})();
