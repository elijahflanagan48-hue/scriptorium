'use strict';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const KEY='scriptorium.v1';
let S={layout:'R',rmode:1,theme:'light',last:{book:'Gen',ch:1},sel:['ORIG','RST','BTI'],hl:{},notes:{},wnotes:{},recent:[],ts:{},sts:0,side:true,tabs:[],tab:0,qhist:[],saved:[]};
try{Object.assign(S,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}if(typeof Sync!=='undefined')Sync.changed()};
const stamp=k=>{S.ts[k]=Date.now();NOTEV++;save()};
const touchSettings=()=>{S.sts=Date.now();save()};
const cache=new Map();
const PRIV=/^data\/(tr|align|nt|ins)\/(BTI|NRT|RSP|KASS|NET|NKJV)\/([^/]+)\.json$/;const FNS={},INS={};
const PRIVT=[['BTI','Современный перевод (Кулаков, BTI)'],['NRT','Новый русский перевод (НРП, Biblica)'],['RSP','Современный перевод (РБО)'],['KASS','Новый Завет, еп. Кассиан (1970)'],['NET','NET Bible (Full Notes, 2nd ed.)'],['NKJV','New King James Version (NKJV)']];
/* закрытые тексты кэшируются на устройстве в Sync.pget (IndexedDB) */
window.clearPrivCache=()=>{};
const privGet=(p,pm)=>(Sync.user&&Sync.user.access)?Sync.pget(pm[1]+'/'+pm[2]+'/'+pm[3]):Promise.resolve(null);
const J=p=>{const pm=PRIV.exec(p);if(pm){if(!cache.has(p))cache.set(p,privGet(p,pm).catch(()=>{cache.delete(p);return null}));return cache.get(p)}
  if(!cache.has(p)){const pr=window.__pre&&window.__pre[p];if(pr){delete window.__pre[p];cache.set(p,pr.then(x=>{if(x==null)throw 0;return x}).catch(()=>{cache.delete(p);return null}))}}
  if(!cache.has(p))cache.set(p,fetch(p).then(r=>{if(!r.ok)throw 0;return r.json()}).catch(()=>{cache.delete(p);return null}));return cache.get(p)};
let PEND=false,CUR=null,IDX,BOOKS,BI={},TRS={},OCC=null,LEX={},cur=S.last,token=0,sideT=null,INSP=null;
const MQ=window.matchMedia('(max-width:820px),(pointer:coarse) and (max-height:500px)'),isM=()=>MQ.matches;
/* телефон боком: широкие раскладки (Стол, Манускрипт) доступны только так */
const isLand=()=>isM()&&innerWidth>innerHeight;
const isTab=()=>document.documentElement.classList.contains('ipad');
/* планшет с интерфейсом компьютера, но без места под постоянный список книг: список — выдвижная панель */
const tabD=()=>isTab()&&!isM()&&innerWidth<1300;
const LY=()=>{const l=S.layout||'R';return isM()&&!isLand()&&(l==='B'||l==='D')?'A':l};

/* ---------- genres ---------- */
const GEN={law:'Закон',hist:'История',poe:'Поэзия',pro:'Пророки',gos:'Евангелия и Деяния',epi:'Послания',rev:'Откровение'};
const GORD=['law','hist','poe','pro','gos','epi','rev'];
function genreOf(id){const i=BI[id];if(i<5)return'law';if(i<17)return'hist';if(i<22)return'poe';if(i<39)return'pro';if(i<44)return'gos';if(i<65)return'epi';return'rev'}
const SHORT={RST:'Синод.',BTI:'Кулаков',NRT:'НРП',RSP:'РБО',KASS:'Кассиан',NET:'NET',NKJV:'NKJV'};
const shortName=id=>SHORT[id]||id;
/* переводы Библии: сначала русские, потом английские */
const trSort=()=>{if(IDX)IDX.translations=[...IDX.translations.filter(t=>t.lang==='ru'),...IDX.translations.filter(t=>t.lang!=='ru')]};
const trGroups=()=>[['Русские переводы',IDX.translations.filter(t=>t.lang==='ru')],['Английские переводы',IDX.translations.filter(t=>t.lang!=='ru')]].filter(g=>g[1].length);

/* ---------- init ---------- */
const DCL=new Promise(r=>document.addEventListener('DOMContentLoaded',()=>r(),{once:true}));
(async function init(){
  /* скрипты с defer выполняются по очереди: ждём, пока загрузятся все (иначе viewR и др. ещё не определены) */
  await DCL;
  IDX=await J('data/index.json');
  if(!IDX){document.body.innerHTML='<p style="padding:40px;font-family:sans-serif">Не найдены файлы данных. Запустите приложение через сервер: в папке приложения выполните <code>python3 -m http.server 8000</code> и откройте <code>http://localhost:8000</code>.</p>';return}
  BOOKS=IDX.books;BOOKS.forEach((b,i)=>BI[b.id]=i);IDX.translations.forEach(t=>TRS[t.id]=t);trSort();
  PEND=S.sel.includes('BTI');if(S.sel.some(x=>PRIVT.some(p=>p[0]===x)))S.wantSel=[...S.sel];S.sel=S.sel.filter(x=>x==='ORIG'||TRS[x]);if(!S.sel.length)S.sel=['ORIG','RST'];
  if(!S.recent)S.recent=[];if(!S.wnotes)S.wnotes={};if(!S.fix)S.fix={};if(!S.nb)S.nb={};if(!S.ts)S.ts={};if(!S.qhist)S.qhist=[];if(!S.saved)S.saved=[];if(S.side===undefined)S.side=true;
  if(!S.rmode){S.rmode=1;S.layout='R'}if(!S.done)S.done={};
  if(BI[cur.book]===undefined)cur={book:'Gen',ch:1};
  const h=navigator.standalone?null:parseHash();if(h)cur=h;
  S.tabs=(S.tabs||[]).filter(t=>t&&BI[t.book]!==undefined);if(!S.tabs.length){S.tabs=[{book:cur.book,ch:cur.ch}];S.tab=0}
  S.tab=Math.min(Math.max(0,S.tab|0),S.tabs.length-1);S.sec='read';
  try{speechSynthesis.getVoices()}catch(e){}
  if(!S.lvFix){S.lastV=null;S.lvFix=1}
  const lv=S.lastV&&S.lastV.b===cur.book&&S.lastV.c===cur.ch?S.lastV.v:0;window.__restoreO=lv&&!h&&S.lastV.o!=null?S.lastV.o:null;
  bind();go(cur.book,cur.ch,h?h.v:lv);
  Sync.init(S,{status:accStatus,applied:()=>{FIXI=null;NOTEV++;S.sel=S.sel.filter(x=>x==='ORIG'||TRS[x]);if(!S.sel.length)S.sel=['ORIG','RST'];S.last={book:cur.book,ch:cur.ch};save();applyRd();render();if(S.sec==='set')Settings.render();if(typeof NB!=='undefined')NB.applied()}});
  if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready).then(r=>setTimeout(()=>{try{r.active&&r.active.postMessage('refresh-data')}catch(e){}},8000)).catch(()=>{});
})();
addEventListener('hashchange',()=>{if(Date.now()<HIGN)return;const h=parseHash();if(h&&BOOKS.length&&(h.book!==cur.book||h.ch!==cur.ch||h.v))go(h.book,h.ch,h.v)});
function parseHash(){const m=(location.hash||'').match(/^#([0-9A-Za-z]+)\.(\d+)(?:\.(\d+))?$/);return m&&BI[m[1]]!==undefined?{book:m[1],ch:+m[2],v:m[3]?+m[3]:0}:null}
const bookRu=id=>BOOKS[BI[id]].ru, bookAb=id=>BOOKS[BI[id]].ab;
function primary(){return S.sel.find(x=>x!=='ORIG')||null}

/* ---------- «Назад» после перехода по ссылке ----------
   Перед переходом из поиска, заметок, карточки слова, сносок LXX и т. п. запоминаем место. Вернуться можно кнопкой внизу
   или обычным «назад» браузера (на iPhone и iPad — смахиванием от левого края). */
const JUMPS='[data-goref],[data-lopen],[data-bible],[data-nbgo],[data-nbref],[data-lxx],[data-libgo],[data-kgo],.occ,[data-plk],[data-plgo],.cont [data-go],[data-bpgo]';
let PJ=null,BK=[],BKAGE=0,HIGN=0;
try{history.scrollRestoration='manual'}catch(e){} // место восстанавливаем сами, точно по стиху
function placeNow(){
  const s=S.sec,p={sec:s,y:scrollY,t:performance.now(),book:cur.book,ch:cur.ch};
  if(s==='read'){for(const e of $$('#reader [data-v]')){const q=e.getBoundingClientRect();if(q.bottom>110){p.v=+e.dataset.v;p.o=Math.round(q.top);break}}if(scrollY<40)p.v=0;
    p.l=`${bookRu(cur.book)} ${cur.ch}${p.v>1?':'+p.v:''}`}
  else p.l=s==='search'?(Pages.q?`Поиск «${Pages.q}»`:'Поиск'):s==='lib'?(LIBLAB||'Полки'):({notes:'Заметки',hist:'История',plans:'Планы',set:'Настройки'})[s]||'';
  return p}
const markJump=()=>{PJ=placeNow()};
document.addEventListener('click',e=>{PJ=null;if(IDX&&e.target.closest&&e.target.closest(JUMPS))markJump()},true);
/* вызывается в начале любого перехода: если он начался со ссылки — кладём прежнее место в стопку */
function commitJump(){
  const p=PJ;PJ=null;if(!p||performance.now()-p.t>6000)return false;
  p.j=((history.state&&history.state.j)|0)+1;BK=BK.filter(x=>x.j<p.j).slice(-19);BK.push(p);BKAGE=0;
  try{history.pushState({j:p.j},'')}catch(e){}
  backUi();return true}
function backUi(){let b=$('#backp');const p=BK[BK.length-1],on=!!p&&BKAGE<3;
  document.documentElement.classList.toggle('has-back',on);if(!on){if(b)b.hidden=true;return}
  if(!b){b=document.createElement('div');b.id='backp';b.innerHTML='<button data-backgo><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 4 12l5 5M4.5 12H15a5 5 0 0 1 0 10h-2" transform="translate(0 -3)"/></svg><span></span></button><button data-backx aria-label="Скрыть">✕</button>';document.body.appendChild(b)}
  b.querySelector('span').textContent=p.l;b.querySelector('[data-backgo]').setAttribute('aria-label','Вернуться: '+p.l);b.hidden=false}
function restorePlace(p){
  closeModal();closeInsp();
  if(p.sec==='read'){if(p.v){window.__restoreO=p.o;go(p.book,p.ch,p.v)}else{go(p.book,p.ch);scrollTo(0,0)}}
  else{if(p.sec!==S.sec)showSec(p.sec,true);scrollTo(0,p.y)}
  backUi()}
addEventListener('popstate',e=>{const d=(e.state&&e.state.j)|0,up=BK.filter(x=>x.j>d);if(!up.length)return;
  BK=BK.filter(x=>x.j<=d);BKAGE=0;HIGN=Date.now()+400;PJ=null;restorePlace(up[0])});
document.addEventListener('click',e=>{if(e.target.closest('[data-backx]')){BKAGE=99;backUi();return}
  if(e.target.closest('[data-backgo]')){const p=BK[BK.length-1];if(!p)return;
    if(history.state&&history.state.j===p.j)history.back();else{BK.pop();restorePlace(p)}}});
/* ---------- navigation ---------- */
function go(book,ch,v){
  if(!commitJump()&&BK.length&&(book!==cur.book||ch!==cur.ch)){BKAGE++;backUi()}
  cur={book,ch};S.last=cur;S.tabs[S.tab]={book,ch};if(!v)S.lastV=null;
  const rk=book+'.'+ch;S.recent=[rk,...(S.recent||[]).filter(x=>x!==rk)].slice(0,40);S.sts=Date.now();save();
  if(S.sec!=='read')showSec('read');
  try{history.replaceState(history.state,'','#'+book+'.'+ch+(v?'.'+v:''))}catch(e){}
  document.body.classList.remove('drawer');
  render(v);
}
function step(d){
  const i=BI[cur.book];let b=i,c=cur.ch+d;
  if(c<1){b=i-1;if(b<0)return;c=BOOKS[b].chapters}else if(c>BOOKS[i].chapters){b=i+1;if(b>=BOOKS.length)return;c=1}
  go(BOOKS[b].id,c);scrollTo(0,0);
}
const norm=s=>s.toLowerCase().replace(/ё/g,'е').replace(/[\s.\-]/g,'');
const EN_AB={jn:'John',jhn:'John',mt:'Matt',mk:'Mark',lk:'Luke',ac:'Acts',rm:'Rom',ro:'Rom',ge:'Gen',ex:'Exod',lv:'Lev',nu:'Num',dt:'Deut',ps:'Ps',pr:'Prov',is:'Isa',jr:'Jer',ez:'Ezek',dn:'Dan',re:'Rev',rv:'Rev',hb:'Heb',jm:'Jas'};
const stripRu=x=>x.replace(/^(евангелиеот|посланиек|посланиеапостола|книгапророка|книга|от|к)(?=..)/,'');
function findBook(raw){
  const x=norm(raw);if(!x)return null;const rn=b=>stripRu(norm(b.ru));
  const roman=x.replace(/^1/,'i').replace(/^2/,'ii').replace(/^3/,'iii');
  if(EN_AB[x])return BOOKS[BI[EN_AB[x]]];
  return BOOKS.find(b=>norm(b.ab)===x||b.id.toLowerCase()===x)||BOOKS.find(b=>norm(b.ru)===x||rn(b)===x||(b.aliases_ru||[]).some(a=>norm(a)===x)||norm(b.scrollmapper)===roman)
    ||BOOKS.find(b=>rn(b).startsWith(x)||norm(b.ab).startsWith(x)||norm(b.scrollmapper).startsWith(roman))
    ||(x.length>=4?BOOKS.find(b=>{const r=rn(b);let i=0;while(i<r.length&&i<x.length&&r[i]===x[i])i++;return i>=4&&i>=Math.min(r.length,x.length)-1}):null);
}
function parseRef(q,strict){
  if(/^\s*[GHgh]\s*\d+[a-zA-Z]?\s*$/.test(q))return null; /* номер Стронга, не ссылка */
  const m=q.trim().toLowerCase().replace(/ё/g,'е').match(/^(\d?\s*[^\d:.,]+?)\s*\.?\s*(\d+)?(?:\s*[:.,]\s*(\d+)|\s+(\d+))?\s*$/);if(!m)return null;
  const b=findBook(m[1]);if(!b)return null;
  if(strict&&!m[2]){const x=norm(m[1]);if(!(norm(b.ab)===x||norm(b.ru)===x||stripRu(norm(b.ru))===x))return null}
  const ch=Math.min(Math.max(+m[2]||1,1),b.chapters);return{book:b.id,ch,v:+(m[3]||m[4])||0};
}
const refLabel=r=>`${bookRu(r.book)} ${r.ch}${r.v?':'+r.v:''}`;

/* ---------- data ---------- */
/* все части главы запрашиваются сразу и параллельно; текст показывается по мере готовности */
const isPriv=id=>PRIV.test(`data/tr/${id}/x.json`);
/* примечания (сноски) есть только у этих закрытых переводов — у остальных их не запрашиваем */
const NT_IDS=new Set(['BTI','NET']);
function chapterParts(book,ch){
  const ids=S.sel.filter(x=>x!=='ORIG'&&TRS[x]&&TRS[x].books.includes(book));
  return{book,ids,o:J(`data/origc/${book}/${ch}.json`),t:ids.map(id=>isPriv(id)?J(`data/tr/${id}/${book}.json`):J(`data/trc/${id}/${book}/${ch}.json`).then(x=>x&&{[ch]:x})),a:ids.map(id=>isPriv(id)?Promise.all([J(`data/align/${id}/${book}.json`),(NT_IDS.has(id)?J(`data/nt/${id}/${book}.json`):Promise.resolve(null)).then(x=>{FNS[id+'|'+book]=x||{}}),(id==='BTI'||id==='NET')?J(`data/ins/${id}/${book}.json`).then(x=>{INS[id+'|'+book]=x||null}):0]).then(r=>r[0]):J(`data/alc/${id}/${book}/${ch}.json`).then(x=>x&&{[ch]:x}))};
}
function buildChapter(book,ch,o,ids,T,A){
  const orig=o?o.chapters[ch]||{}:{},lang=o?o.lang:(BOOKS[BI[book]].testament==='NT'?'grc':'heb'),tr={},al={};
  ids.forEach((id,i)=>{if(T[i]!==undefined){tr[id]=T[i]?T[i][ch]||{}:{};al[id]=A[i]?A[i][ch]||{}:{}}});
  const nums=new Set(Object.keys(orig).map(Number));for(const id in tr)for(const v in tr[id])nums.add(+v);
  return{orig,lang,tr,al,book,ch,hasO:!!o,verses:[...nums].sort((a,b)=>a-b)};
}
async function loadChapter(book,ch){const P=chapterParts(book,ch);const[o,T,A]=await Promise.all([P.o,Promise.all(P.t),Promise.all(P.a)]);return buildChapter(book,ch,o,P.ids,T,A)}
const origHTML=(ws,lang,cls='')=>ws?`<div class="orig ${lang} ${cls}" lang="${lang==='heb'?'he':'grc'}">`+ws.map((w,i)=>`<span class="w" data-i="${i}" data-k="${w[1]}" data-m="${esc(w[2])}">${esc(w[0])}</span>`).join(' ')+'</div>':'';
/* пустой стих: современные переводы опускают стихи, которых нет в древнейших рукописях (Мф 17:21, Деян 8:37…) */
const EMPTYV='<span class="miss" title="Этого стиха нет в древнейших рукописях; переводчики вынесли его в примечание или опустили">стих опущен в этом переводе</span>';
/* ручные поправки связей «слово перевода → слово оригинала» (S.fix, синхронизируются с аккаунтом):
   ключ «перевод|Книга.глава.стих|номер слова» → номер слова оригинала или -1 («нет отдельного слова») */
let FIXI=null;
const fixIdx=()=>{if(FIXI)return FIXI;FIXI={};for(const [k,v] of Object.entries(S.fix||{})){const [t,ref,j]=k.split('|');(FIXI[t+'|'+ref]=FIXI[t+'|'+ref]||{})[j]=v}return FIXI};
const trHTML=(id,v,text,d)=>{if(!String(text||'').trim())return EMPTYV;let a=d.al&&d.al[id]&&d.al[id][v];const ch=text.trim().split(/\s+/);
  const fx=fixIdx()[id+'|'+d.book+'.'+d.ch+'.'+v];if(fx){a=a&&a.length===ch.length?a.slice():ch.map(()=>-1);for(const j in fx)a[+j]=fx[j]}
  const ok=a&&a.length===ch.length;
  const fl=FNS[id+'|'+d.book]&&FNS[id+'|'+d.book][d.ch+':'+v],fm={};if(fl)fl.forEach((f,k)=>(fm[f[0]]=fm[f[0]]||[]).push(`<sup class="fn" data-fn="${id}|${d.ch}:${v}|${k}">${esc(f[1]||'•')}</sup>`));
  return ch.map((c,i)=>{const sp=fm[i]?fm[i].join(''):'';
    if(ok&&a[i]>=0)return `<span class="tw" data-t="${id}" data-j="${i}" data-a="${a[i]}">${esc(c)}</span>`+sp;
    if(!/\p{L}/u.test(c))return esc(c)+sp;
    return `<span class="tw0" data-t="${id}" data-j="${i}" data-na="${ok?0:1}">${esc(c)}</span>`+sp}).join(' ')};
function fnShow(el){const p=el.dataset.fn.split('|'),f=FNS[p[0]+'|'+(CUR&&CUR.book||'')];const lst=(f&&f[p[1]])||[];const n=lst[+p[2]];if(!n)return;
  const pop=$('#pop');pop.dataset.kind='fn';pop.innerHTML=`<button class="fnx" data-fnx aria-label="Закрыть сноску">✕</button><div class="fnt">${esc(n[2])}</div><div class="fnh">нажмите в любом месте, чтобы закрыть</div>`;pop.hidden=false;
  const r=el.getBoundingClientRect(),pw=pop.offsetWidth,ph=pop.offsetHeight;let x=Math.min(Math.max(8,r.left+r.width/2-pw/2),innerWidth-pw-8),y=r.bottom+8;if(y+ph>innerHeight-8)y=r.top-ph-8;pop.style.left=x+'px';pop.style.top=y+'px'}

const vnHTML=(ref,v)=>`<span class="vn" data-ref="${ref}" title="Выделение и заметка">${v}${S.notes[ref]?'<span class="note-dot">✎</span>':''}</span>`;
const hlc=ref=>S.hl[ref]?' hl'+S.hl[ref]:'';
/* вставки Кулакова: подзаголовки перед стихами и введение к книге (только когда читаем перевод Кулакова) */
const insOn=()=>(primary()==='BTI'||primary()==='NET')&&rd().ins!==false;
function insMap(d){
  const pk=primary();if(d._im&&d._imp===pk)return d._im;const m={},I=INS[pk+'|'+d.book];d._im=m;d._imp=pk;if(!I||!I.s||!insOn())return m;
  for(const k in I.s){const[c,v]=k.split(':').map(Number);if(c!==d.ch)continue;const t=d.verses.find(x=>x>=v);if(t!==undefined)(m[t]=m[t]||[]).push(...I.s[k])}
  return m}
const khHTML=(d,v)=>{const h=insMap(d)[v];return h?h.map(t=>`<div class="kh">${esc(t)}</div>`).join(''):''};
function kintroHTML(d){
  const I=INS[primary()+'|'+d.book];if(d.ch!==1||!I||!insOn()||!(I.i&&I.i.length))return'';
  const fr=(d.book==='Gen'||d.book==='Matt')?`<p class="kfr"><button data-kfront>Предисловие переводчиков и условные знаки</button></p>`:'';
  return `<details class="kintro"><summary>О книге<small>введение ${primary()==='BTI'?'Кулакова':'переводчиков'}</small></summary>`+I.i.map(p=>`<p>${esc(p)}</p>`).join('')+
    (I.o&&I.o.length?`<h5>Основное содержание книги</h5><ul>`+I.o.map(p=>`<li>${esc(p)}</li>`).join('')+`</ul>`:'')+fr+`</details>`}
async function kfront(){
  const f=await J('data/ins/BTI/_front.json');if(!f){openModal('<h3>Предисловие</h3><p class="hint">Не удалось загрузить.</p>');return}
  openModal(`<h3>Предисловие переводчиков</h3><div class="kfront">`+(f.pre||[]).map(p=>`<p>${esc(p)}</p>`).join('')+`<h3>Пояснения, условные знаки и сокращения</h3>`+(f.exp||[]).map(p=>`<p>${esc(p)}</p>`).join('')+`</div>`)}

/* заставка: убираем, когда текст готов (но не раньше чем покажется анимация) */
function hideSplash(){const s=document.getElementById('splash');if(!s||s._h)return;const L=document.querySelector('link[href^="style.css"][media]');if(L&&!L.dataset.ok){setTimeout(hideSplash,80);return}s._h=1;
  setTimeout(()=>{s.classList.add('off');setTimeout(()=>s.remove(),600)},Math.max(0,1500-(Date.now()-(window.__t0||Date.now()))))}
/* ---------- render ---------- */
async function render(scrollV){
  const t=++token;applyBody();
  $('#bookLabel').textContent=`${bookRu(cur.book)} ${cur.ch}`;setMini();$('#bookBtn').className='pill only-m '+gcls();
  renderTabs();buildSide();
  const R=$('#reader'),ck=cur.book+cur.ch+LY()+(isLand()?'L':''),book=cur.book,ch=cur.ch,P=chapterParts(book,ch);
  let stage=0;
  const show=(d,st,final)=>{
    if(t!==token||st<=stage)return;const first=!stage,y0=scrollY,same=R.dataset.bc===book+'.'+ch;stage=st;CUR=d;
    if(R._ck!==ck){R._ck=ck;if(!S.calm&&R.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)R.animate([{opacity:.2,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:190,easing:'cubic-bezier(.2,.8,.2,1)'})}
    R.innerHTML=({R:viewR,A:viewA,B:viewB,D:viewD}[LY()]||viewR)(d)+navHTML();R.dataset.bc=book+'.'+ch;R._tt=Date.now();
    renderBar();initSplit();setDStrip();
    const el=scrollV?$(`[data-v="${scrollV}"]`,R):null;
    if(el){const ro=window.__restoreO;
      if(ro!=null){const put=()=>{const e2=$(`[data-v="${scrollV}"]`,R);if(!e2)return;e2.scrollIntoView({block:'start'});scrollBy(0,e2.getBoundingClientRect().top-ro);return scrollY};
        let y=put();if(final){window.__restoreO=null;const re=()=>{if(y!=null&&Math.abs(scrollY-y)<3&&t===token)y=put()};try{document.fonts.ready.then(re)}catch(x){}setTimeout(re,700)}}
      else{el.scrollIntoView({block:'center'});if(final){el.classList.add('flash');setTimeout(()=>el.classList.remove('flash'),1700)}}}
    else if((same||!first)&&y0>0)scrollTo(0,y0);
    hideSplash();
  };
  if(R._ck!==ck)setTimeout(()=>{if(t===token&&!stage){R._ck=null;R.innerHTML=head()+`<div class="rsk">`+'<div class="sk"></div>'.repeat(9)+`</div>`}},120);
  // 1) первый открытый перевод — сразу, как только пришёл
  const pi=P.ids.findIndex(id=>!isPriv(id));
  if(pi>=0)P.t[pi].then(tx=>{if(!stage){const T=P.ids.map((_,i)=>i===pi?tx:undefined);show(buildChapter(book,ch,null,P.ids,T,[]),1,false)}});
  // 2) оригинал и все общедоступные переводы
  const pub=P.ids.map((id,i)=>isPriv(id)?Promise.resolve(undefined):P.t[i]),pubA=P.ids.map((id,i)=>isPriv(id)?Promise.resolve(null):P.a[i]);
  const[o,T,A]=await Promise.all([P.o,Promise.all(pub),Promise.all(pubA)]);
  const hasPriv=P.ids.some(isPriv);
  show(buildChapter(book,ch,o,P.ids,T,A),2,!hasPriv);
  // 3) скрытые переводы (через сервер) — дорисовываем, когда придут
  if(hasPriv){const[T2,A2]=await Promise.all([Promise.all(P.t),Promise.all(P.a)]);show(buildChapter(book,ch,o,P.ids,T2,A2),3,true)}
  if(t!==token)return;
  firstDone();whenQuiet(prepPanes,1200);
  setTimeout(()=>{if(t!==token)return;const i=BI[book],ids=P.ids.filter(id=>!isPriv(id));
    const adj=[];if(ch<BOOKS[i].chapters)adj.push([book,ch+1]);else if(BOOKS[i+1])adj.push([BOOKS[i+1].id,1]);
    if(ch>1)adj.push([book,ch-1]);else if(i>0)adj.push([BOOKS[i-1].id,BOOKS[i-1].chapters]);
    adj.forEach(([b,c])=>{J(`data/origc/${b}/${c}.json`);ids.filter(id=>TRS[id]&&TRS[id].books.includes(b)&&!isPriv(id)).forEach(id=>{J(`data/trc/${id}/${b}/${c}.json`);J(`data/alc/${id}/${b}/${c}.json`)})});
    P.ids.filter(isPriv).forEach(id=>{const nb=BOOKS[i+1];if(nb&&TRS[id]&&TRS[id].books.includes(nb.id)&&ch>=BOOKS[i].chapters-2){J(`data/tr/${id}/${nb.id}.json`);J(`data/align/${id}/${nb.id}.json`)}})},400);
}
/* фоновая подгрузка только после того, как глава показана, и по очереди, чтобы не мешать тексту */
let WARMED=false;
function firstDone(){
  if(WARMED)return;WARMED=true;
  const slow=(navigator.connection&&(navigator.connection.saveData||/2g/.test(navigator.connection.effectiveType||'')));
  const cell=navigator.connection&&(navigator.connection.saveData||navigator.connection.type==='cellular');
  const idle=whenQuiet;
  idle(async()=>{const f=BOOKS[BI[cur.book]].testament==='OT'?'H':'G';
    await loadLex(f);if(slow||cell)return;
    idle(async()=>{OCC=OCC||await J('data/occ.json');idle(()=>loadLex(f==='H'?'G':'H'),4000);if(!slow&&!cell)setTimeout(warmSearch,15000)},6000);
  },2500);
}
function warmSearch(){const p=primary();if(p&&TRS[p]&&!isPriv(p))Search.index(p).catch(()=>{})}
const gcls=()=>'g-'+genreOf(cur.book);
const LAYN={R:'Чтение',A:'Книга',B:'Стол',D:'Манускрипт'};
const head=()=>{const b=BOOKS[BI[cur.book]];return `<div class="ch-head ${gcls()}"><nav class="crumbs" aria-label="Где я"><button data-gosec="lib">Библия</button><i>›</i><span>${b.testament==='OT'?'Ветхий Завет':'Новый Завет'} · ${GEN[genreOf(cur.book)]}</span><i>›</i><button data-bkopen="${b.id}">${esc(b.ru)}</button></nav>`+
  `<div class="hrow"><h1>${esc(bookRu(cur.book))} <em>${cur.ch}</em></h1><span class="spacer"></span><div class="seg only-d" role="tablist" aria-label="Раскладка">`+Object.entries(LAYN).map(([l,n])=>`<button data-l="${l}" class="${S.layout===l?'on':''}">${n}</button>`).join('')+`</div></div></div>`};
function navHTML(){
  const i=BI[cur.book],pb=cur.ch>1?[cur.book,cur.ch-1]:(i>0?[BOOKS[i-1].id,BOOKS[i-1].chapters]:null),nb=cur.ch<BOOKS[i].chapters?[cur.book,cur.ch+1]:(i<BOOKS.length-1?[BOOKS[i+1].id,1]:null);
  const ext=cur.book==='Dan'&&cur.ch===12?`<div class="chnav-ext">В Синодальном переводе книга продолжается: <button data-libgo="apocrypha|Sus|1">Дан 13 — Сусанна</button> <button data-libgo="apocrypha|Bel|1">Дан 14 — Вил и дракон</button> <small>(неканонические главы, на полке «Апокрифы»)</small></div>`:'';
  return ext+`<nav class="chnav" aria-label="Главы">${pb?`<button data-step="-1">‹ ${esc(bookAb(pb[0]))} ${pb[1]}</button>`:'<span></span>'}${nb?`<button data-step="1">${esc(bookAb(nb[0]))} ${nb[1]} ›</button>`:''}</nav>`}
const missOrig=lang=>`<span class="miss">${lang==='grc'?'нет в критическом тексте SBLGNT':'—'}</span>`;
function chipsHTML(d){
  const tr=S.sel.filter(x=>x!=='ORIG'),p=tr[0];
  return `<div class="chips">`+tr.map(id=>`<button class="chip ${id===p?'pri':''}" data-pri="${id}">${esc(TRS[id].name.replace(/ \(.*\)/,''))}</button>`).join('')+
    `<button class="chip org ${S.sel.includes('ORIG')?'on':''}" data-pri="ORIG">${d.lang==='heb'?'Иврит · WLC':'Греческий · SBLGNT'}</button><button class="chip add" data-act="texts">+ Текст</button></div>`;
}
function renderBar(){
  const b=$('#tbar');if(!b||!CUR)return;const tr=S.sel.filter(x=>x!=='ORIG');
  b.innerHTML=tr.map((id,i)=>`<button data-pri="${id}" class="${i===0?'on':''}">${esc(shortName(id))}</button>`).join('')+
   `<button data-pri="ORIG" class="${S.sel.includes('ORIG')?'on o':''}">${CUR.lang==='heb'?'Иврит':'Греч.'}</button><button data-act="texts">＋</button>`;
}
function viewA(d){
  const p=primary(),others=S.sel.filter(x=>x!=='ORIG'&&x!==p),wo=S.sel.includes('ORIG');
  return `<article class="pageA">${head()}${chipsHTML(d)}${kintroHTML(d)}<div class="vcards">`+d.verses.map(v=>{
    const ref=`${cur.book}.${cur.ch}.${v}`;
    const txt=p&&d.tr[p]?d.tr[p][v]:null;
    const left=`<div class="vt">${vnHTML(ref,v)}${txt!=null?trHTML(p,v,txt,d):(p?'<span class="miss">—</span>':'')}`+
     (others.length?`<div class="alts">`+others.map(o=>d.tr[o]&&d.tr[o][v]?`<div><span class="tag">${o}</span>${trHTML(o,v,d.tr[o][v],d)}</div>`:'').join('')+`</div>`:'')+`</div>`;
    const right=wo?`<div class="vo">${d.orig[v]?origHTML(d.orig[v],d.lang):missOrig(d.lang)}</div>`:'';
    return (p?khHTML(d,v):'')+`<div class="vrow ${wo&&p?'':'no-o'}${hlc(ref)}" data-v="${v}" data-ref="${ref}">${p?left+right:`<div class="vo">${vnHTML(ref,v)}${d.orig[v]?origHTML(d.orig[v],d.lang):missOrig(d.lang)}</div>`}</div>`}).join('')+`</div></article>`;
}
function viewB(d){
  const cols=isM()?S.sel.slice(0,3):S.sel,n=cols.length;
  let h=head()+chipsHTML(d)+`<div class="desk" style="grid-template-columns:52px repeat(${n},minmax(0,1fr))"><div class="colhead"></div>`+
    cols.map(c=>`<div class="colhead"><span>${c==='ORIG'?(d.lang==='heb'?'Иврит · WLC':'Греческий · SBLGNT'):esc(TRS[c].name)}</span>${n>1?`<button data-rm="${c}" title="Убрать колонку">✕</button>`:''}</div>`).join('');
  for(const v of d.verses){const ref=`${cur.book}.${cur.ch}.${v}`,hc=hlc(ref);
    h+=(cols.includes(primary())&&(primary()==='BTI'||primary()==='NET')?khHTML(d,v).replace(/class="kh"/g,'class="kh kwide"'):'')+`<div class="cell n${hc}" data-v="${v}" data-ref="${ref}">${vnHTML(ref,v)}</div>`+cols.map(c=>c==='ORIG'?
      `<div class="cell orig-c${hc}" data-ref="${ref}">${d.orig[v]?origHTML(d.orig[v],d.lang):missOrig(d.lang)}</div>`:
      `<div class="cell${hc}" data-ref="${ref}">${d.tr[c]&&d.tr[c][v]!=null?trHTML(c,v,d.tr[c][v],d):'<span class="miss">—</span>'}</div>`).join('')}
  return h+'</div>';
}
function viewSplit(d){
  const cols=S.sel.slice(0,3);
  return chipsHTML(d)+`<div class="split" style="grid-template-rows:repeat(${cols.length},minmax(0,1fr))">`+cols.map((c,i)=>{
    const isO=c==='ORIG',name=isO?(d.lang==='heb'?'Иврит · WLC':'Греческий · SBLGNT'):TRS[c].name;
    return `<section class="pane ${isO?'po':(c===primary()?'p0':'')}"><header>${esc(name)}</header><div class="pbody">`+d.verses.map(v=>{
      const ref=`${cur.book}.${cur.ch}.${v}`;
      return `<p data-v="${v}" data-ref="${ref}" class="${hlc(ref).trim()}">${vnHTML(ref,v)}${isO?(d.orig[v]?origHTML(d.orig[v],d.lang):missOrig(d.lang)):(d.tr[c]&&d.tr[c][v]!=null?trHTML(c,v,d.tr[c][v],d):'<span class="miss">—</span>')}</p>`}).join('')+`</div></section>`}).join('')+`</div>`;
}
function initSplit(){
  const bodies=$$('.pbody');if(bodies.length<2)return;let lock=false;
  bodies.forEach(b=>b.addEventListener('scroll',()=>{
    if(lock)return;const ps=$$('p[data-v]',b);const src=ps.find(p=>p.offsetTop+p.offsetHeight>b.scrollTop+2);if(!src)return;
    const off=src.offsetTop-b.scrollTop;lock=true;
    bodies.forEach(o=>{if(o===b)return;const t=$(`p[data-v="${src.dataset.v}"]`,o);if(t)o.scrollTop=t.offsetTop-off});
    requestAnimationFrame(()=>lock=false);
  },{passive:true}));
}
function viewD(d){
  const p=primary(),others=S.sel.filter(x=>x!=='ORIG'&&x!==p);
  return `<article class="ms">${head()}${chipsHTML(d)}${kintroHTML(d)}`+d.verses.map(v=>{
    const ref=`${cur.book}.${cur.ch}.${v}`,hc=hlc(ref);
    const mid=p?(d.tr[p]&&d.tr[p][v]!=null?trHTML(p,v,d.tr[p][v],d):'<span class="miss">—</span>'):(d.orig[v]?origHTML(d.orig[v],d.lang):'');
    return (p?khHTML(d,v):'')+`<div class="row" data-v="${v}" data-ref="${ref}"><div class="lm ${d.lang==='heb'?'heb':''}">${S.sel.includes('ORIG')&&p?(d.orig[v]?origHTML(d.orig[v],d.lang):missOrig(d.lang)):''}</div>`+
      `<div class="mid${hc}">${vnHTML(ref,v)}${mid}</div>`+
      `<div class="rm">${others.map(o=>d.tr[o]&&d.tr[o][v]?`<div><b>${o}</b> ${trHTML(o,v,d.tr[o][v],d)}</div>`:'').join('')}${S.notes[ref]?`<div class="note">${esc(S.notes[ref])}</div>`:''}</div></div>`}).join('')+`</article>`;
}

/* ---------- sidebar ---------- */
const sideY={};
/* показать открытую книгу в списке. При запуске оформление может ещё грузиться, и список не прокручивается — тогда пробуем ещё раз */
function sideMid(){const sd=$('#side'),on=$('.bk.on',sd);if(!on||sd.scrollHeight<=sd.clientHeight+4||getComputedStyle(sd).overflowY==='visible')return false;
  sd.scrollTop+=on.getBoundingClientRect().top-sd.getBoundingClientRect().top-sd.clientHeight/3;return true}
function sideShow(n){const sd=$('#side');if(sd._did||sd.scrollTop>0)return;if(sideMid())sd._did=1;else if(n<12)setTimeout(()=>sideShow(n+1),250)}
function buildSide(){
  const side=$('#side');if(!side||!BOOKS)return;
  const curT=BOOKS[BI[cur.book]].testament;if(!sideT||sideT.from!==cur.book)sideT={t:(sideT&&sideT.manual)?sideT.t:curT,from:cur.book,manual:sideT&&sideT.manual&&sideT.t!==curT};
  const t=sideT.t;
  let h=`<div class="tst"><button data-st="OT" class="${t==='OT'?'on':''}">Ветхий</button><button data-st="NT" class="${t==='NT'?'on':''}">Новый</button></div>`;
  h+=`<div class="recent">`+(S.recent||[]).slice(0,5).map(r=>{const [b,c]=r.split('.');return BI[b]===undefined?'':`<button data-go="${r}">${esc(bookAb(b))} ${c}</button>`}).join('')+`</div>`;
  for(const g of GORD){
    const bs=BOOKS.filter(b=>b.testament===t&&genreOf(b.id)===g);if(!bs.length)continue;
    h+=`<div class="g-${g}"><div class="gh">${GEN[g]}</div>`+bs.map(b=>`<button class="bk ${b.id===cur.book?'on':''}" data-bk="${b.id}">${esc(b.ru)}<small>${b.chapters}</small></button>`+
      (b.id===cur.book?`<div class="chs">`+Array.from({length:b.chapters},(_,i)=>`<button data-go="${b.id}.${i+1}" class="${cur.ch===i+1?'on':''}">${i+1}</button>`).join('')+`</div>`:'')).join('')+`</div>`;
  }
  side.innerHTML=h;
  if(!side._did)sideShow(0);
}

/* ---------- lexicon / popovers ---------- */
/* словарь и вхождения: сначала маленькая часть (100 номеров), полный файл грузится в фоне */
const SH={},LXP={};
function shard(kind,k){const m=/^([GH])(\d+)/.exec(k||'');if(!m)return Promise.resolve({});const id=`${kind}/${m[1]}${String(Math.floor(+m[2]/100)).padStart(3,'0')}`;return SH[id]||(SH[id]=J(`data/${id}.json`).then(x=>x||{}))}
function loadLex(f){return LXP[f]||(LXP[f]=J(f==='H'?'data/lex_H.json':'data/lex_G.json').then(x=>LEX[f]=x||{}))}
async function lexOf(k){if(!k)return null;const f=k[0];if(LEX[f])return LEX[f][k];return (await shard('lx',k))[k]}
const lexNow=k=>k&&LEX[k[0]]?LEX[k[0]][k]:null;
/* русские значения (Lexicon Omnium Gentium, машинный перевод определений Стронга, CC BY 4.0) — tools/ru_lex.py */
const RULX={};const ruKey=k=>k||'';
const ruLexAll=f=>RULX[f]||(RULX[f]=J(`data/lex_ru_${f}.json`).then(x=>(RULX['_'+f]=x||{})));
const ruLex=async k=>{if(!k||!/^[HG]/.test(k))return'';return (await ruLexAll(k[0]))[ruKey(k)]||''};
const ruLexNow=k=>{const m=k&&RULX['_'+k[0]];return m?m[ruKey(k)]||'':''};
async function occOf(k){if(!k)return[];if(OCC)return OCC[k]||[];return (await shard('oc',k))[k]||[]}
function prefetchWord(k){if(k){lexOf(k);occOf(k)}}
function decode(k,m){try{return k[0]==='G'||/^[A-Z]{1,2} /.test(m)?decGrc(m):decHeb(m)}catch(e){return{pos:'',detail:m}}}
let RUG=null;const rugl=()=>RUG||(RUG=J('data/ru_gloss.json').then(x=>x||{}));
async function popWord(anchor,wd,isH,note){
  const [surf,k,m]=wd;const dm=decode(isH?'H':'G',m);const lx=k?await lexOf(k):null;const rg=k?(await rugl())[k]:null;const rl=k?await ruLex(k):'';if(!anchor.matches(':hover'))return;
  const pop=$('#pop');
  pop.dataset.kind='';pop.innerHTML=`<div class="lm ${isH?'he':'gr'}">${esc(lx?lx.lemma:surf)}</div><div class="meta">${lx?esc(lx.tr)+' · ':''}${esc(dm.pos||'')}${dm.detail?' · '+esc(dm.detail):''}</div>`+
    (rl?`<div class="gl rul">${esc(rl)}</div>`:'')+(rg?`<div class="gl rug">${rl?'<small>Синод.: </small>':''}${esc(rg)}</div>`:'')+(lx?`<div class="gl${rg?' en':''}">${esc(lx.gloss)}</div>`:'')+(k&&OCC&&OCC[k]?`<div class="cnt">${OCC[k].length} употр. в оригинале · клик — статья</div>`:'')+(note?`<div class="auto">${note}</div>`:'')+
    (()=>{const g=isH&&anchor.classList.contains('tw')?segInfo(wd,anchor.textContent):null;return g&&g.cap?`<div class="segcap">${esc(g.cap)} <span class="he" lang="he">${esc(g.parts[g.hi])}</span></div>`:''})();
  pop.hidden=false;const r=anchor.getBoundingClientRect(),pw=pop.offsetWidth,ph=pop.offsetHeight;
  let x=Math.min(Math.max(8,r.left+r.width/2-pw/2),innerWidth-pw-8),y=r.bottom+8;if(y+ph>innerHeight-8)y=r.top-ph-8;
  pop.style.left=x+'px';pop.style.top=y+'px';
}
const refOf=el=>{const r=el.closest('[data-ref]');return r?r.dataset.ref:null};
function hiClear(){$$('.hi').forEach(x=>x.classList.remove('hi'))}
function origWord(el){const ref=refOf(el);if(!ref||!CUR)return null;const v=ref.split('.')[2];const ws=CUR.orig[v];return ws?ws[+el.dataset.a]:null}
let MISS=null;
function fixBtnHTML(c){const key=`${c.t}|${c.ref}|${c.j}`,has=S.fix&&key in S.fix;
  return `<div class="fixrow"><button class="fixbtn" data-fixopen data-fixkey="${esc(key)}" data-tok="${esc(c.tok||'')}">${has?'✎ Связь исправлена вами — изменить':'Связь неверна? Исправить'}</button><div class="fixpick" hidden></div></div>`}
async function fixPicker(btn){const box=btn.nextElementSibling;if(!box)return;if(!box.hidden){box.hidden=true;return}const RUGL=await rugl();
  const key=btn.dataset.fixkey,ref=key.split('|')[1],v=ref.split('.')[2],ws=(CUR&&CUR.orig[v])||[],isH=CUR&&CUR.lang==='heb',cur=S.fix&&S.fix[key];
  box.innerHTML=`<div class="hint">К какому слову оригинала относится «${esc(btn.dataset.tok.replace(/[^\p{L}\p{N}-]/gu,''))}»? Поправка сохранится в вашем аккаунте и будет действовать на всех устройствах.</div>`+
    `<div class="fixlist ${isH?'he':'gr'}">`+ws.map((w,i)=>`<button data-fixset="${i}" data-fixkey="${esc(key)}" class="${cur===i?'on':''}"><span class="${isH?'he':'gr'}">${esc(w[0].replace(/[׃׀־,.;:·⸀-⸅]/g,''))}</span><small>${esc((RUGL&&RUGL[w[1]])||(lexNow(w[1])||{}).gloss||'')}</small></button>`).join('')+`</div>`+
    `<div class="fixacts"><button data-fixset="-1" data-fixkey="${esc(key)}" class="${cur===-1?'on':''}">Нет отдельного слова в оригинале</button>${S.fix&&key in S.fix?`<button data-fixset="auto" data-fixkey="${esc(key)}">Вернуть автоматическую связь</button>`:''}</div>`;
  box.hidden=false}
function fixSet(key,val){S.fix=S.fix||{};if(val==='auto')delete S.fix[key];else S.fix[key]=+val;FIXI=null;stamp('f:'+key);
  const [t,ref,j]=key.split('|');render();
  setTimeout(()=>{const el=document.querySelector(`[data-ref="${ref}"] [data-t="${t}"][data-j="${j}"]`);if(el)el.click()},250)}
function missInfo(el){
  const ref=refOf(el),v=ref.split('.')[2],id=el.dataset.t,j=+el.dataset.j,text=el.textContent;
  if(el.dataset.na==='1')return{na:true,text,id,ref};
  const al=(CUR.al[id]&&CUR.al[id][v])||[];let a=-1,nb=null;
  for(let k=j+1;k<Math.min(al.length,j+4);k++)if(al[k]>=0){a=al[k];nb=k;break}
  if(a<0)for(let k=j-1;k>=Math.max(0,j-3);k--)if(al[k]>=0){a=al[k];nb=k;break}
  const wd=a>=0&&CUR.orig[v]?CUR.orig[v][a]:null;
  const nel=nb!=null?$(`[data-ref="${ref}"] .tw[data-t="${id}"][data-j="${nb}"]`):null;
  return{text,id,ref,a,nb,wd,nbText:nel?nel.textContent:''};
}
function missHTML(m,short){
  if(m.na){const nov=CUR&&CUR.hasO&&m.ref&&!CUR.orig[m.ref.split('.')[2]];
    return nov?`<div class="meta">«${esc(m.text)}»</div><div class="gl">Этого стиха нет в ${CUR.lang==='heb'?'еврейском':'греческом'} тексте оригинала</div><div class="auto">${CUR.lang==='heb'?'Он есть в переводе (обычно — по греческой Септуагинте).':'Он есть в поздних рукописях, которыми пользовались старые переводы.'}</div>`:
    `<div class="meta">«${esc(m.text)}»</div><div class="gl">Для этого стиха соответствие слов не определено</div><div class="auto">Не удалось автоматически сопоставить слова перевода со словами оригинала.</div>`}
  const pre=m.wd&&/^[HA][^ ]/.test(m.wd[2]||'')?m.wd[2].slice(1).split('/').filter(x=>x&&x[0]!=='S').slice(0,-1).map(x=>x[0]):[];
  const how=pre.includes('R')||pre.includes('C')||pre.includes('T')?`Похоже, оно передано приставкой (${[pre.includes('C')?'союз ו':'',pre.includes('R')?'предлог':'',pre.includes('T')?'артикль':''].filter(Boolean).join(', ')}) в соседнем слове <b lang="he">${esc(m.wd[0])}</b>.`:
    'Добавлено переводом: предлог, союз, связка или местоимение передаются в оригинале падежом, окончанием, порядком слов или контекстом.';
  return `<div class="meta">«${esc(m.text)}» — отдельного слова в оригинале нет</div><div class="gl">${how}</div>`+
    (m.wd&&!short?`<div class="cnt">рядом: «${esc(m.nbText)}» ← ${esc(m.wd[0])}</div>`:'');
}
function popNote(anchor,m){
  const pop=$('#pop');pop.dataset.kind='';pop.innerHTML=missHTML(m,false);pop.hidden=false;
  const r=anchor.getBoundingClientRect(),pw=pop.offsetWidth,ph=pop.offsetHeight;
  let x=Math.min(Math.max(8,r.left+r.width/2-pw/2),innerWidth-pw-8),y=r.bottom+8;if(y+ph>innerHeight-8)y=r.top-ph-8;
  pop.style.left=x+'px';pop.style.top=y+'px';
}
const prefetchEl=t=>{if(t.classList.contains('w')){if(t.dataset.k)prefetchWord(t.dataset.k)}else if(t.classList.contains('tw')&&CUR){const wd=origWord(t);if(wd)prefetchWord(wd[1])}};
let LASTTAP=null;
document.addEventListener('touchstart',e=>{const t=e.target.closest&&e.target.closest('.w,.tw,.tw0');if(t){LASTTAP=t;prefetchEl(t)}},{passive:true});
let LASTTOUCH=0;document.addEventListener('touchstart',()=>{LASTTOUCH=Date.now()},{passive:true,capture:true});
document.addEventListener('mouseover',e=>{
  if(isM()||Date.now()-LASTTOUCH<1200)return;
  const t=e.target.closest&&e.target.closest('.w[data-k],.tw,.tw0');if(!t)return;
  const ref=refOf(t);hiClear();
  if(t.classList.contains('tw0')){const m=missInfo(t);popNote(t,m);t.classList.add('hi');return}
  if(t.classList.contains('w')){
    popWord(t,[t.textContent,t.dataset.k,t.dataset.m],!!t.closest('.heb'));
    if(ref)$$(`[data-ref="${ref}"] .tw[data-a="${t.dataset.i}"]`).forEach(x=>x.classList.add('hi'));
  }else{
    const wd=origWord(t);if(!wd)return;
    popWord(t,wd,CUR.lang==='heb','слово оригинала · соответствие определено автоматически');
    t.classList.add('hi');$$(`[data-ref="${ref}"] .tw[data-a="${t.dataset.a}"]`).forEach(x=>x.classList.add('hi'));
    $$(`[data-ref="${ref}"] .w[data-i="${t.dataset.a}"]`).forEach(x=>x.classList.add('hi'));
  }
});
/* сноска открыта: любое касание закрывает её и ничего больше не делает (слово под пальцем не открывается).
   Работает на касаниях: закрываем в конце касания, а следующий за ним «click» гасим до того, как его увидит остальной код. */
const fnOpen=()=>{const p=$('#pop');return p&&!p.hidden&&p.dataset.kind==='fn'};
const fnClose=()=>{const p=$('#pop');p.hidden=true;p.dataset.kind=''};
let FNSW=null,FNSWALLOW=0;
window.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'||!fnOpen()){FNSW=null;return}FNSW={x:e.clientX,y:e.clientY,moved:false,id:e.pointerId}},true);
window.addEventListener('pointermove',e=>{if(FNSW&&e.pointerId===FNSW.id&&Math.hypot(e.clientX-FNSW.x,e.clientY-FNSW.y)>10)FNSW.moved=true},true);
const fnEnd=e=>{if(!FNSW)return;const m=FNSW.moved;FNSW=null;if(fnOpen()){fnClose();if(!m)FNSWALLOW=Date.now()+500}};
window.addEventListener('pointerup',fnEnd,true);window.addEventListener('pointercancel',()=>{FNSW=null},true);
window.addEventListener('click',e=>{if(Date.now()<FNSWALLOW){FNSWALLOW=0;e.preventDefault();e.stopImmediatePropagation()}},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&fnOpen())fnClose()});
document.addEventListener('mouseover',e=>{const f=e.target.closest&&e.target.closest('.fn');if(f&&matchMedia('(hover:hover)').matches)fnShow(f)});
document.addEventListener('mouseout',e=>{if(e.target.closest&&e.target.closest('.fn'))$('#pop').hidden=true});
document.addEventListener('mouseout',e=>{if(e.target.closest&&e.target.closest('.w,.tw,.tw0')){$('#pop').hidden=true;hiClear()}});

/* ---------- word article (inspector) ---------- */
const clean=s=>s.toLowerCase().replace(/[.,;:!?«»"“”‘’()\[\]—–·]/g,'').trim();
function placeholder(){$('#inspBody').innerHTML=`<div class="insp-empty"><b>Статья слова</b>Нажми на слово оригинала или перевода — здесь появятся разбор формы, значения, места употребления и то, как слово передано в переводах.</div>`}
const icolMode=()=>!isM()&&innerWidth>=1100&&S.sec==='read'&&S.layout==='R';
function openInsp(){const el=$('#inspector'),was=el.classList.contains('open');
  /* планшет/узкое окно: после того как текст отодвинулся, нажатое слово должно остаться на виду */
  if(!isM()&&innerWidth>=900&&innerWidth<1100&&!was)setTimeout(()=>{const t=LASTTAP&&LASTTAP.isConnected?LASTTAP.getBoundingClientRect():null;if(t&&(t.top<70||t.bottom>innerHeight-20))LASTTAP.scrollIntoView({block:'center',behavior:'smooth'})},340);el.classList.add('open');if(isM())document.body.classList.add('insp-open');if(icolMode()){if(!document.body.classList.contains('icol'))el.scrollTop=0;document.body.classList.add('icol')}if(isM()){if(!was){el.scrollTop=0;Sheet.to('half')}const t=LASTTAP&&LASTTAP.isConnected&&!LASTTAP.closest('.pbody')?LASTTAP.getBoundingClientRect():null;if(t&&t.bottom>innerHeight*.44)scrollBy({top:t.top-innerHeight*.22,behavior:'smooth'});LASTTAP=null;lockScroll('insp')}}
const inspOverlay=()=>isM()||innerWidth<1100||S.sec!=='read';
/* карточка слова без затемнения: закрывается нажатием мимо неё */
document.addEventListener('click',e=>{const el=$('#inspector');if(!el.classList.contains('open')||!inspOverlay())return;
  if(e.target.closest('#inspector,.w,.tw,.tw0,.vn,#menu,#modal,#pop,#lbar,#sugg,[data-wart],.fn'))return;closeInsp()},true);
function closeInsp(){$$('.tap').forEach(x=>x.classList.remove('tap'));const el=$('#inspector');document.body.classList.remove('icol');el.classList.remove('open','full');el.style.transform='';el.style.transition='';document.body.classList.remove('insp-open');unlockScroll('insp');$$('.w.pin').forEach(x=>x.classList.remove('pin'))}
async function inspect(wd,isH,pinSel,ctx){
  $$('.w.pin').forEach(x=>x.classList.remove('pin'));if(pinSel)$$(pinSel).forEach(x=>x.classList.add('pin'));
  const k=wd[1],dm=decode(isH?'H':'G',wd[2]);const same=INSP&&INSP.k===k;
  const I=INSP={wd,isH,k,dm,lx:lexNow(k),ctx,tab:same?INSP.tab:'a'};
  renderInsp();openInsp();
  if(k&&!ruLexNow(k))ruLex(k).then(r=>{if(INSP===I&&r){const e=$('#iRu');if(e)e.textContent=r;if(I.tab==='a')tabArticle()}});
  if(k&&!I.lx){const lx=await lexOf(k);if(INSP===I&&lx){I.lx=lx;fillLex()}}
}
function renderInsp(){
  const I=INSP;if(!I)return;const {wd,isH,k,dm,lx}=I;
  const tabs=[['a','Статья'],['o','Где ещё'],['t','Как переводят'],['f','Формы']];
  $('#inspBody').innerHTML=`<div class="grab" aria-hidden="true"></div><div class="ihero ${isH?'he':''}"><div class="k">${esc(k||'без номера Стронга')} · ${esc(dm.pos||'')}</div><div class="lm ${isH?'he':'gr'}" id="iLemma">${esc(lx?lx.lemma:wd[0])}</div><div class="ruh" id="iRu">${esc(ruLexNow(k))}</div><div class="sub" id="iSub">${lx?esc(lx.tr)+' · «'+esc(lx.gloss)+'»':(k?'<span class="sk" style="width:60%"></span>':'')}</div>
    <div class="say"><button data-say="n" data-w="lemma">🔊 Звучание</button><button data-say="t" data-w="lemma">🔊 Как читается</button></div><div class="trl">читается: <b>${esc(Speech.tr(lx?lx.lemma:wd[0],isH))}</b> · условное чтение</div><div class="saynote" id="saynote"></div></div>`+
    `<div class="itabs">`+tabs.map(([i,n])=>`<button data-it="${i}" class="${I.tab===i?'on':''}">${n}</button>`).join('')+`</div><div class="ipane" id="ipane"></div>`;
  ({a:tabArticle,o:tabOcc,t:tabTr,f:tabForms})[I.tab]();
}
function fillLex(){ // словарь пришёл после открытия: дописываем без перерисовки
  const I=INSP,lx=I&&I.lx;if(!lx)return;const a=$('#iLemma'),b=$('#iSub');
  if(a)a.textContent=lx.lemma;if(b)b.textContent=lx.tr+' · «'+lx.gloss+'»';
  const t=$('.trl b',$('.ihero'));if(t)t.textContent=Speech.tr(lx.lemma,I.isH);
  if(I.tab==='a'){const sc=$('#inspector').scrollTop;tabArticle();$('#inspector').scrollTop=sc}
}
/* Какая часть еврейского слова переводит нажатое слово: окончание (наш, его…), приставка-предлог, союз ו, артикль.
   wd[3] — позиции разрезов между морфемами (tools/heb_segments.py), части идут как сегменты морфологии. */
const SEG_PRON=new Set('я меня мне мной мною мой моя мое моё мои моего моей моему моим моих моими моем моём ты тебя тебе тобой тобою твой твоя твое твоё твои твоего твоей твоему твоим твоих твоими твоем он его него ему нему им ним нем нём она ее её нее неё ей ней ею нею оно мы нас нам нами наш наша наше наши нашего нашей нашему нашим наших нашими нашем вы вас вам вами ваш ваша ваше ваши вашего вашей вашему вашим ваших вашими вашем они их них ими ними свой своя свое своё свои своего своей своему своим своих своими своем своём себя себе собой собою i me my mine we us our ours thou thee thy thine you ye your yours he him his she her hers it its they them their theirs'.split(' '));
const SEG_PREP=new Set('в во на к ко от из с со по для у о об при над под пред перед до за через чрез in into on unto to for from of with by at upon among'.split(' '));
const SEG_SP={'1cs':'мой, меня','1cp':'наш, нас','2ms':'твой, тебя (м.)','2fs':'твой, тебя (ж.)','2mp':'ваш, вас (м.)','2fp':'ваш, вас (ж.)','3ms':'его, него','3fs':'её, неё','3mp':'их, них (м.)','3fp':'их, них (ж.)'};
const SEG_R={'ב':'в, на, через','ל':'к, для','כ':'как, подобно','מ':'из, от'};
function segInfo(wd,tok){
  const m=wd[2]||'',cuts=wd[3];if(!cuts||!/^[HA][^ ]/.test(m))return null;
  const ms=m.slice(1).split('/'),f=wd[0],pos=[0,...cuts,f.length],parts=ms.map((_,i)=>f.slice(pos[i],pos[i+1]));if(parts.length!==ms.length)return null;
  const n=(tok||'').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}]/gu,'');
  const core=ms.map((x,i)=>x[0]!=='S'?i:-1).filter(i=>i>=0).pop();let hi=core,cap='';
  const sp=ms.findIndex(x=>x.startsWith('Sp')),r=ms.findIndex((x,i)=>x[0]==='R'&&i!==core),c=ms.findIndex((x,i)=>x[0]==='C'&&i!==core),art=ms.findIndex((x,i)=>x.startsWith('Td')&&i!==core);
  const letter=i=>(parts[i].match(/[\u05D0-\u05EA]/)||[''])[0];
  if(SEG_PRON.has(n)&&sp>=0){hi=sp;cap=`окончание: ${SEG_SP[ms[sp].slice(2,5)]||'местоимение'}`}
  else if(SEG_PREP.has(n)&&r>=0){hi=r;cap=`приставка-предлог${SEG_R[letter(r)]?' «'+SEG_R[letter(r)]+'»':''}`}
  else if((n==='и'||n==='and'||n==='а'||n==='но'||n==='but')&&c>=0){hi=c;cap='приставка ו — союз «и»'}
  else if(n==='the'&&art>=0){hi=art;cap='приставка ה — артикль'}
  return{parts,hi,cap,core}}
function segHTML(wd,tok){const g=segInfo(wd,tok);if(!g)return esc(wd[0]);
  return g.parts.map((p,i)=>`<span class="sg${i===g.hi&&g.cap?' sg-hi':''}${i!==g.core&&!(i===g.hi&&g.cap)?' sg-aff':''}">${esc(p)}</span>`).join('')}
let ENLEX=false;document.addEventListener('toggle',e=>{if(e.target.matches&&e.target.matches('.enlex')&&ruLexNow(INSP&&INSP.k))ENLEX=e.target.open},true);
function tabArticle(){
  const {wd,isH,k,dm,lx,ctx}=INSP;let h='';
  if(ctx&&ctx.missing)h+=`<div class="ibox warm">${missHTML(ctx.missing,true)}<div class="hint" style="margin-top:6px">Ниже — слово оригинала, рядом с которым оно стоит.</div></div>`;
  h+=`<div class="ih" style="margin-top:6px">Эта форма${ctx?' · '+esc(bookAb(ctx.ref.split('.')[0]))+' '+ctx.ref.split('.')[1]+':'+ctx.ref.split('.')[2]:''}</div><div class="ibox"><span class="f ${isH?'he':'gr'}">${isH&&ctx?segHTML(wd,ctx.tok):esc(wd[0].replace(/[⸀-⸅]/g,''))}</span> <button class="say1" data-say="t" data-w="form" title="Прочитать эту форму">🔊</button> — ${esc(dm.pos||'')}${dm.detail?', '+esc(dm.detail):''}<div class="trl" style="margin:4px 0">читается: <b>${esc(Speech.tr(wd[0],isH))}</b></div>`;
  {const g=isH&&ctx&&ctx.tok?segInfo(wd,ctx.tok):null;if(g&&g.cap)h+=`<div class="segcap">«${esc(ctx.tok.replace(/[^\p{L}\p{N}-]/gu,''))}» — это ${esc(g.cap)} <span class="he" lang="he">${esc(g.parts[g.hi])}</span></div>`}
  (dm.prefix||[]).forEach(p=>h+=`<div>приставка: ${esc(p)}</div>`);(dm.suffix||[]).forEach(p=>h+=`<div>${esc(p)}</div>`);
  if(ctx&&ctx.t&&ctx.j!=null)h+=fixBtnHTML(ctx);
  if(ctx){const by={};$$(`[data-ref="${ctx.ref}"] .tw[data-a="${ctx.i}"]`).forEach(x=>{(by[x.dataset.t]=by[x.dataset.t]||[]).push(x.textContent)});
    const keys=Object.keys(by);if(keys.length)h+=`<div style="margin-top:6px">`+keys.map(t=>`<b>${esc(shortName(t))}</b>: «${esc(by[t].join(' '))}»`).join(' · ')+`</div>`}
  h+='</div>';
  if(!lx&&k)h+=`<div class="ih">Значения</div><div class="sk" style="width:45%;height:18px"></div><div class="sk"></div><div class="sk"></div><div class="sk" style="width:70%"></div>`;
  /* английская статья свёрнута, если есть русское значение; открытой её держим до конца сеанса, если человек открыл сам */
  if(lx){h+=`<details class="enlex"${!ruLexNow(k)||ENLEX?' open':''}><summary>Подробный словарь <small>на английском</small></summary><div style="font-weight:700;margin:8px 0 6px">${esc(lx.gloss)}</div><div class="def clamp" id="def">${lx.def.replace(/^(__)+/gm,m=>"\u2003".repeat(m.length/2))}</div><button class="more" id="defMore">Показать полностью</button>`;
    h+=`<div class="hint">Словарь: STEPBible ${isH?'TBESH':'TBESG'}, CC BY 4.0.${ruLexNow(k)?' Русское значение — машинный перевод словаря Стронга, Lexicon Omnium Gentium, CC BY 4.0.':''}</div></details>`}
  if(lx&&!/^H900\d$/.test(k)&&lx.lemma.replace(/[\u0591-\u05C7\/]/g,'').length>1){const lem=lx.lemma.split(',')[0].trim();
    h+=`<div class="ih">В библиотеке и везде</div><div class="ibox libx"><div class="hint" style="margin:0 0 8px">${isH?'Кумран, еврейский Сирах':'Септуагинта, апокрифы, Иосиф Флавий, Филон'} — где встречается «<span class="${isH?'he':'gr'}">${esc(lem)}</span>»</div>`+
      `<button class="mini" data-libq="${esc(lem)}">Искать в библиотеке</button> <button class="mini" data-allq="${esc(k)}">Везде по номеру ${esc(k)}</button></div>`}
  h+=`<div class="ih">Моя заметка к слову</div><textarea class="wnote" id="wnote" placeholder="Например: сравнить с φιλέω">${esc(S.wnotes[k]||'')}</textarea>`;
  $('#ipane').innerHTML=h;
}
/* разделы «Где ещё», «Как переводят», «Формы» — в insight.js */
/* ---------- verse menu: highlight + note ---------- */
function verseMenu(el){
  const ref=el.dataset.ref,[b,c,v]=ref.split('.'),menu=$('#menu');
  menu.innerHTML=`<div class="ref">${esc(bookAb(b))} ${c}:${v}</div><div class="cols">`+
   [['1','--hl1'],['2','--hl2'],['3','--hl3'],['4','--hl4']].map(([n,cv])=>`<button data-c="${n}" style="background:var(${cv})" title="Выделить"></button>`).join('')+
   `<button data-c="0" title="Снять выделение" style="border:1px solid var(--line)">✕</button></div><textarea placeholder="Заметка к стиху…">${esc(S.notes[ref]||'')}</textarea><div class="acts"><button id="mNb" title="Прикрепить стих к заметке в блокноте">В блокнот</button><button id="mCopy">Копировать</button>${navigator.share?'<button id="mShare">Поделиться</button>':''}<button id="mClose">Закрыть</button></div>`;
  menu.hidden=false;const r=el.getBoundingClientRect();menu.style.left=Math.min(Math.max(8,r.left),innerWidth-300)+'px';menu.style.top=Math.min(r.bottom+8,innerHeight-260)+'px';
  menu.dataset.ref=ref;
}
document.addEventListener('click',async e=>{
  const t=e.target;
  if(!t.closest('#omni'))hideSugg();
  const sec=t.closest('[data-sec]');if(sec){showSec(sec.dataset.sec,true);return}
  const gs=t.closest('[data-gosec]');if(gs){showSec(gs.dataset.gosec);return}
  const tx=t.closest('[data-tabx]');if(tx){closeTab(+tx.dataset.tabx);return}
  const tb=t.closest('[data-tab]');if(tb){const i=+tb.dataset.tab;S.tab=i;const r=S.tabs[i];go(r.book,r.ch);scrollTo(0,0);return}
  if(t.closest('[data-tabadd]')){if(S.tabs.length>=8)return;S.tabs.push({...cur});S.tab=S.tabs.length-1;save();renderTabs();return}
  const ly=t.closest('[data-l]');if(ly){S.layout=ly.dataset.l;touchSettings();render();return}
  const st=t.closest('[data-step]');if(st){step(+st.dataset.step);return}
  const bo=t.closest('[data-bkopen]');if(bo){bookSheet(bo.dataset.bkopen);return}
  if(t.closest('.vn')){verseMenu(t.closest('.vn'));return}
  if(t.closest('#menu')){
    const bc=t.closest('[data-c]'),ref=$('#menu').dataset.ref;
    if(bc){const n=bc.dataset.c;if(n==='0')delete S.hl[ref];else S.hl[ref]=n;stamp('h:'+ref);applyHl(ref)}
    if(t.id==='mClose')$('#menu').hidden=true;
    if(t.id==='mNb'){$('#menu').hidden=true;NB.pick({k:'b',r:ref,e:0});return}
    if(t.id==='mShare'){const [b,c,v]=ref.split('.'),d=await loadChapter(b,+c),p=primary();const tx=p&&d.tr[p]&&d.tr[p][v]||'';navigator.share({text:`${tx}\n— ${bookRu(b)} ${c}:${v}${p?' ('+shortName(p)+')':''}`,url:location.origin+location.pathname+`#${b}.${c}.${v}`}).catch(()=>{})}
    if(t.id==='mCopy'){const [b,c,v]=ref.split('.'),d=await loadChapter(b,+c),p=primary();const tx=p&&d.tr[p]&&d.tr[p][v]||'';navigator.clipboard&&navigator.clipboard.writeText(`${tx}\n— ${bookRu(b)} ${c}:${v}${p?' ('+shortName(p)+')':''}`);t.textContent='Скопировано'}
    return}
  $('#menu').hidden=true;
  if(t.id==='defMore'){const d=$('#def');d.classList.toggle('clamp');t.textContent=d.classList.contains('clamp')?'Показать полностью':'Свернуть';return}
  const sy=t.closest('[data-say]');if(sy&&INSP){const txt=sy.dataset.w==='form'?INSP.wd[0]:(INSP.lx?INSP.lx.lemma:INSP.wd[0]);const r=Speech.say(txt,INSP.isH,sy.dataset.say);const n=$('#saynote');if(n)n.textContent=r.ok?'':r.why;return}
  if(t.closest('[data-kfront]')){kfront();return}
  const it=t.closest('[data-it]');if(it){INSP.tab=it.dataset.it;renderInsp();return}
  if(t.closest('#side')){
    const st=t.closest('[data-st]');if(st){const sd=$('#side'),nt=st.dataset.st;if(sideT&&sideT.t===nt){sd.scrollTo({top:0,behavior:S.calm?'auto':'smooth'});return}
      /* у каждого Завета своё место в списке; в первый раз — открытая книга или начало */
      sideY[sideT?sideT.t:'']=sd.scrollTop;sideT={t:nt,from:cur.book,manual:true};buildSide();const on=$('.bk.on',sd);
      if(sideY[nt]!=null)sd.scrollTop=sideY[nt];else{sd.scrollTop=0;if(on)sideMid()}return}
    const bk=t.closest('[data-bk]');if(bk){go(bk.dataset.bk,1);scrollTo(0,0);return}
    const g=t.closest('[data-go]');if(g){const [b,c]=g.dataset.go.split('.');go(b,+c);scrollTo(0,0);return}
  }
  const pri=t.closest('[data-pri]');if(pri){const id=pri.dataset.pri;
    if(id==='ORIG'){if(S.sel.includes('ORIG')){if(S.sel.length>1)S.sel=S.sel.filter(x=>x!=='ORIG')}else S.sel.push('ORIG')}
    else{S.sel=S.sel.filter(x=>x!==id);S.sel.unshift(id)}
    touchSettings();render();return}
  const act=t.closest('[data-act]');if(act){if(act.dataset.act==='texts')textsSheet();return}
  const fnEl=t.closest('.fn');if(fnEl){fnShow(fnEl);return}
  const w=t.closest('.w');if(w&&w.dataset.k!==undefined){const ref=refOf(w);inspect([w.textContent,w.dataset.k,w.dataset.m],!!w.closest('.heb'),ref?`[data-ref="${ref}"] .w[data-i="${w.dataset.i}"]`:null,ref?{ref,i:w.dataset.i}:null);return}
  const tw=t.closest('.tw');if(tw){const wd=origWord(tw),ref=refOf(tw);if(wd)inspect(wd,CUR.lang==='heb',`[data-ref="${ref}"] .w[data-i="${tw.dataset.a}"]`,{ref,i:tw.dataset.a,tok:tw.textContent,t:tw.dataset.t,j:tw.dataset.j});return}
  /* слово перевода без пары в оригинале: показываем только пояснение (НЕ статью соседнего слова);
     статью соседнего слова можно открыть отдельной кнопкой */
  const t0=t.closest('.tw0');if(t0){const m=missInfo(t0);MISS=m;INSP=null;
    $('#inspBody').innerHTML=`<div class="insp-empty miss">${missHTML(m,true)}${fixBtnHTML({ref:refOf(t0),t:t0.dataset.t,j:t0.dataset.j,tok:t0.textContent})}${m.wd?`<button class="pill missopen" data-missopen>Открыть слово оригинала рядом: ${esc(m.wd[0].replace(/[׃׀־,.;:·⸀⸂⸃]/g,''))}</button>`:''}</div>`;openInsp();
    return}
  const fb=t.closest('[data-fixopen]');if(fb){fixPicker(fb);return}
  const fs=t.closest('[data-fixset]');if(fs){fixSet(fs.dataset.fixkey,fs.dataset.fixset);return}
  if(t.closest('[data-missopen]')&&MISS&&MISS.wd){const m=MISS;inspect(m.wd,CUR.lang==='heb',`[data-ref="${m.ref}"] .w[data-i="${m.a}"]`,{ref:m.ref,i:m.a,missing:m});return}
  const rm=t.closest('[data-rm]');if(rm){S.sel=S.sel.filter(x=>x!==rm.dataset.rm);save();render();return}
  if(t.id==='scrim'){closeInsp();document.body.classList.remove('drawer')}
});
document.addEventListener('input',e=>{
  if(e.target.closest('#menu')){const ref=$('#menu').dataset.ref,v=e.target.value.trim();if(v)S.notes[ref]=v;else delete S.notes[ref];stamp('n:'+ref);applyHl(ref)}
  if(e.target.id==='wnote'&&INSP&&INSP.k){const v=e.target.value.trim();if(v)S.wnotes[INSP.k]=v;else delete S.wnotes[INSP.k];stamp('w:'+INSP.k)}
});
function applyHl(ref){
  $$(`[data-ref="${ref}"]`).forEach(el=>{if(el.classList.contains('vn'))return;['hl1','hl2','hl3','hl4'].forEach(c=>el.classList.remove(c));if(S.hl[ref])el.classList.add('hl'+S.hl[ref])});
  $$(`.vn[data-ref="${ref}"]`).forEach(el=>{el.querySelector('.note-dot')?.remove();if(S.notes[ref])el.insertAdjacentHTML('beforeend','<span class="note-dot">✎</span>')});
  if(LY()==='D')render();
}

/* ---------- modals & controls ---------- */
/* обновить содержимое на месте: меняем только то, что изменилось. Переключатели плавно едут, а нажатая кнопка не исчезает из-под пальца */
function patchHtml(el,html){const t=document.createElement('template');t.innerHTML=html;patchKids(el,t.content)}
function patchKids(a,b){
  const B=[...b.childNodes];let x=a.firstChild;
  for(const y of B){
    if(!x){a.appendChild(y);continue}
    const nx=x.nextSibling;
    if(x.nodeType!==y.nodeType||x.nodeName!==y.nodeName||(x.id||'')!==(y.id||'')){a.replaceChild(y,x);x=nx;continue}
    if(x.nodeType!==1){if(x.nodeValue!==y.nodeValue)x.nodeValue=y.nodeValue;x=nx;continue}
    if(!x.isEqualNode(y)){
      for(const t of [...x.attributes])if(!y.hasAttribute(t.name))x.removeAttribute(t.name);
      for(const t of y.attributes)if(x.getAttribute(t.name)!==t.value)x.setAttribute(t.name,t.value);
      patchKids(x,y)}
    if(x.nodeName==='INPUT'&&x!==document.activeElement){if(x.type==='checkbox'||x.type==='radio')x.checked=y.checked;else if(x.type!=='file'&&x.value!==y.value)x.value=y.value}
    else if(x.nodeName==='SELECT'&&x.value!==y.value)x.value=y.value;
    x=nx}
  while(x){const nx=x.nextSibling;x.remove();x=nx}
}
function openModal(html,o){const m=$('#modal'),drop=!!(o&&o.drop)&&isM();
  m.classList.toggle('drop',drop);
  $('#sheet').style.transform='';$('#sheet').innerHTML=html+(drop?'<div class="dgrab" id="dgrab" role="button" aria-label="Закрыть"><i></i></div>':'');$('#sheet').scrollTop=0;
  clearTimeout(m._t);if(m.hidden){m.hidden=false;m.offsetWidth;}m.classList.add('show');lockScroll('modal')}
/* окно с полями ввода (вход, коды): при появлении клавиатуры уезжает вверх и подгоняется под видимую область */
(()=>{const vv=window.visualViewport,m=()=>document.getElementById('modal'),coarse=matchMedia('(pointer:coarse)');
  const upd=()=>{const el=m();if(!el||!vv)return;el.style.setProperty('--vvh',vv.height+'px');el.style.setProperty('--vvt',vv.offsetTop+'px')};
  if(vv){vv.addEventListener('resize',upd);vv.addEventListener('scroll',upd)}
  const isF=t=>t&&t.matches&&t.matches('input,textarea,select')&&t.closest('#sheet');
  document.addEventListener('focusin',e=>{if(!coarse.matches||!isF(e.target))return;const el=m();if(!el)return;window.__kbT=Date.now();upd();el.classList.add('kb');
    setTimeout(()=>{upd();try{e.target.scrollIntoView({block:'center',behavior:'smooth'})}catch(x){}},320)});
  document.addEventListener('focusout',e=>{if(!isF(e.target))return;setTimeout(()=>{const el=m();if(el&&!(document.activeElement&&isF(document.activeElement))){window.__kbT=Date.now();el.classList.remove('kb')}},150)});
})();
const closeModal=()=>{const m=$('#modal');if(m.hidden)return;m.classList.remove('show');unlockScroll('modal');clearTimeout(m._t);m._t=setTimeout(()=>{if(!m.classList.contains('show'))m.hidden=true},340)};
function bookSheet(sel){
  if(sel){const b=BOOKS[BI[sel]];const g=genreOf(b.id),nc=b.chapters,w=nc%10===1&&nc%100!==11?'глава':[2,3,4].includes(nc%10)&&![12,13,14].includes(nc%100)?'главы':'глав';
    openModal(`<div class="bkhd g-${g}"><button id="back" class="bkback" aria-label="Все книги"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6"/></svg>Книги</button><div class="bkttl"><h3>${esc(b.ru)}</h3><small><i class="gdot"></i>${b.testament==='OT'?'Ветхий Завет':'Новый Завет'} · ${esc(GEN[g])} · ${nc} ${w}</small></div></div><div class="nums g-${g}">`+Array.from({length:b.chapters},(_,i)=>`<button data-go="${b.id}.${i+1}" class="${cur.book===b.id&&cur.ch===i+1?'on':''}">${i+1}</button>`).join('')+'</div>',{drop:1});return}
  let h=`<h3>Книги</h3><div class="pk">`;
  for(const t of ['OT','NT']){h+=`<h5>${t==='OT'?'Ветхий Завет':'Новый Завет'}</h5>`;
    for(const g of GORD){const bs=BOOKS.filter(b=>b.testament===t&&genreOf(b.id)===g);if(!bs.length)continue;
      h+=`<div class="g-${g}"><div class="gh">${GEN[g]}</div><div class="row">`+bs.map(b=>`<button data-bk="${b.id}" class="${cur.book===b.id?'on':''}">${esc(b.ab)}</button>`).join('')+`</div></div>`}}
  openModal(h+'</div>',{drop:1});const sh=$('#sheet'),on=$('#sheet .pk .on');if(on)sh.scrollTop=Math.max(0,sh.scrollTop+on.getBoundingClientRect().top-sh.getBoundingClientRect().top-sh.clientHeight/2+on.offsetHeight/2);
}
function textsSheet(){
  const row=(id,name,sub)=>`<label><input type="checkbox" data-t="${id}" ${S.sel.includes(id)?'checked':''}><span><b>${esc(name)}</b><small>${esc(sub)}</small></span></label>`;
  openModal(`<h3>Тексты</h3><div class="tlist">${row('ORIG','Оригинал','Иврит (WLC/OSHB) и греческий (SBLGNT/MorphGNT) с морфологией и словарём')}`+
    trGroups().map(([n,l])=>`<h5 class="tgh">${n}</h5>`+l.map(t=>row(t.id,t.name,t.license)).join('')).join('')+`</div><div class="hint">Главный перевод — первый из включённых переводов (его можно выбрать в строке над текстом или внизу экрана).</div>`);
}
function dataSheet(){
  const n=Object.keys(S.notes).length,h=Object.keys(S.hl).length,w=Object.keys(S.wnotes||{}).length;
  openModal(`<h3>Заметки и выделения</h3><p>Сейчас: заметок к стихам — ${n}, выделенных стихов — ${h}, заметок к словам — ${w}. Они хранятся в этом браузере.</p><div class="acts" style="display:flex;gap:8px;flex-wrap:wrap"><button class="pill" id="exp">Сохранить в файл</button><label class="pill" style="cursor:pointer">Загрузить из файла<input id="imp" type="file" accept=".json" hidden></label></div>`);
}
function moreSheet(){
  const u=typeof Sync!=='undefined'&&Sync.user;
  openModal(`<h3>Ещё</h3><div class="mlist mbig"><button data-m="plans"><b>Планы чтения</b><small>за год, хронологический, по книгам · продолжить чтение</small></button><button data-m="settings"><b>Настройки</b><small>текст, темы, переводы, светильник, данные</small></button><button data-m="hist"><b>История</b><small>недавно открытые места и поиски</small></button><button data-m="acc"><b>Личный кабинет</b><small>${u?esc(u.email):'войти и синхронизировать устройства'}</small></button></div>`);
}
function syncPrivate(){
  if(!IDX)return;const ok=!!(Sync.user&&Sync.user.access);let ch=false;
  for(const[id,name]of PRIVT){
    if(ok&&!TRS[id]){const t={id,name,lang:(id==='NET'||id==='NKJV')?'en':'ru',license:'скрытый доступ',books:id==='KASS'?BOOKS.filter(b=>b.testament==='NT').map(b=>b.id):BOOKS.map(b=>b.id)};TRS[id]=t;IDX.translations.push(t);trSort();ch=true;
      if(id==='BTI'&&(!S.btiShown||PEND)){S.btiShown=1;PEND=false;if(!S.sel.includes('BTI'))S.sel.push('BTI');save()}}
    if(!ok&&TRS[id]){delete TRS[id];IDX.translations=IDX.translations.filter(t=>t.id!==id);S.sel=S.sel.filter(x=>x!==id);if(!S.sel.length)S.sel=['ORIG','RST'];ch=true}}
  if(ok&&S.wantSel){const ns=S.wantSel.filter(x=>x==='ORIG'||TRS[x]);if(ns.some(x=>x!=='ORIG')){S.sel=ns;ch=true}delete S.wantSel;save()}
  if(!ok)for(const k of [...cache.keys()])if(PRIV.test(k))cache.delete(k);
  if(ch)render();
}
let ACC=null;
function accStatus(){
  syncPrivate();
  /* вошли, вышли или открыли доступ: страница книги на полках показывает новое состояние сразу */
  if(IDX){const a=acc01();if(ACC!==null&&ACC!==a&&PANES.lib){if(S.sec==='lib'){if($('.lrd-pg'))Lib.view();else if($('.bk-pg'))Rdr.refresh();else if(!libInner())drawPane('lib')}else if(libInner())PANES.lib.innerHTML=''}ACC=a}
  const b=$('#accBtn');if(b){b.classList.toggle('on',!!Sync.user);b.title=Sync.user?'Аккаунт: '+Sync.user.email:'Войти'}
  if(!$('#modal').hidden&&$('#sheet [data-acc]'))accSheet();
}
function accSheet(){
  const mk=h=>openModal(`<div data-acc="1"><h3>Личный кабинет</h3>${h}<div class="hint" id="accMsg">${esc(Sync.msg||'')}</div></div>`);
  if(!Sync.enabled){mk('<p>Облако пока не подключено, поэтому заметки хранятся только в этом браузере. Когда в файле <code>config.js</code> появится адрес сервера, здесь можно будет войти и синхронизировать устройства.</p>');return}
  if(Sync.user){const t=Sync.last?Sync.last.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):'ещё не было';
    const priv=Sync.user.access?'<p>✔ Скрытые материалы открыты.</p>':'<h5>Код доступа</h5><p>Если вам выдали особый код, введите его, чтобы открыть скрытые материалы.</p><div class="accf"><input id="accCode" placeholder="Код доступа" autocapitalize="characters" autocomplete="off"></div><div class="acts" style="margin-top:8px"><button class="pill" id="accRedeem">Активировать</button></div>';
    const own=Sync.user.owner?'<h5>Для владельца</h5><div class="accf"><input id="accLabel" placeholder="Для кого код (например, Мама)"></div><div class="acts" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="pill" id="accNewCode">Создать код</button><label class="pill" style="cursor:pointer">Загрузить скрытые материалы<input id="accUpload" type="file" accept=".json" hidden></label></div><div id="accCodes" class="hint">Загружаю список кодов…</div>':'';
    mk(`<p>Вы вошли как <b>${esc(Sync.user.email)}</b>.<br>Заметки, выделения и настройки синхронизируются автоматически. Последняя синхронизация: ${t}.</p><div class="acts" style="display:flex;gap:8px;flex-wrap:wrap"><button class="pill" id="accSync">Синхронизировать сейчас</button><button class="pill" id="accOut">Выйти</button></div>${priv}${own}`);
    if(Sync.user.owner)loadCodes();return}
  mk(`<p>Войдите, чтобы заметки, выделения и настройки были на всех ваших устройствах.</p><div class="accf"><input id="accEmail" type="email" placeholder="Почта" autocomplete="email"><input id="accPass" type="password" placeholder="Пароль (от 8 символов)" autocomplete="current-password"></div><div class="acts" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="pill" id="accIn">Войти</button><button class="pill" id="accUp">Создать аккаунт</button><button class="pill" id="accForgot">Забыли пароль?</button></div>`);
}
function resetSheet(email){
  openModal(`<div data-acc="1"><h3>Восстановление пароля</h3><p>Мы отправим код на почту. Введите его и новый пароль.</p><div class="accf"><input id="accEmail" type="email" placeholder="Почта" value="${esc(email||'')}"><input id="accCode" inputmode="numeric" placeholder="Код из письма (6 цифр)"><input id="accPass" type="password" placeholder="Новый пароль (от 8 символов)" autocomplete="new-password"></div><div class="acts" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="pill" id="accSend">Отправить код</button><button class="pill" id="accReset">Сменить пароль</button></div><div class="hint" id="accMsg"></div></div>`);
}
async function loadCodes(){
  try{const r=await Sync.admin('codes');const el=$('#accCodes');if(!el)return;
    el.innerHTML=(r.private_count?`Загружено файлов: ${r.private_count}. `:'Скрытые материалы ещё не загружены. ')+(r.codes.length?'<div style="margin-top:6px">'+r.codes.map(c=>`<div><b>${esc(c.code)}</b> ${esc(c.label||'')} · активаций: ${c.uses}${c.max_uses?'/'+c.max_uses:''} <button class="pill" data-revoke="${esc(c.code)}">Отозвать</button></div>`).join('')+'</div>':'Кодов пока нет.')}
  catch(e){const el=$('#accCodes');if(el)el.textContent='Не удалось загрузить список кодов'}
}
async function uploadPrivate(file){
  const say=t=>{const m=$('#accMsg');if(m)m.textContent=t};
  try{const data=JSON.parse(await file.text()),keys=Object.keys(data);let i=0;
    for(const k of keys){say(`Загрузка ${++i} из ${keys.length}…`);await Sync.admin('private',{k,v:typeof data[k]==='string'?data[k]:JSON.stringify(data[k])})}
    say('Готово: загружено файлов — '+keys.length);loadCodes()}
  catch(e){say('Ошибка загрузки: '+(e.message||e))}
}
async function accAct(id){
  const email=($('#accEmail')||{}).value,pass=($('#accPass')||{}).value,m=$('#accMsg');const say=t=>{if($('#accMsg'))$('#accMsg').textContent=t};
  if(id==='accOut'){await Sync.signOut();return}
  if(id==='accForgot'){resetSheet(email);return}
  if(id==='accSend'){if(!email){say('Введите почту.');return}say('Отправляю…');const e=await Sync.forgot(email);say(e||'Если такая почта зарегистрирована, код отправлен. Проверьте письма и папку «Спам».');return}
  if(id==='accReset'){const code=($('#accCode')||{}).value;if(!email||!code||!pass||pass.length<8){say('Нужны почта, код и новый пароль от 8 символов.');return}say('…');const e=await Sync.reset(email,code.trim(),pass);say(e||'');if(!e)closeModal();return}
  if(id==='accRedeem'){const c=($('#accCode')||{}).value;if(!c){say('Введите код.');return}say('…');const e=await Sync.redeem(c);say(e||'Готово: скрытые материалы открыты.');return}
  if(id==='accNewCode'){try{const r=await Sync.admin('code',{label:($('#accLabel')||{}).value||'',max:0});say('Новый код: '+r.code+' — передайте его человеку');loadCodes()}catch(e){say('Не получилось: '+(e.message||e))}return}
  if(id==='accSync'){say('Синхронизирую…');await Sync.syncNow();accSheet();return}
  if(!email){say('Введите почту.');return}
  if(!pass||pass.length<8){say('Пароль: от 8 символов.');return}
  say('…');
  if(id==='accIn'){const e=await Sync.signIn(email,pass);say(e?'Не получилось войти: '+e:'');if(!e)closeModal()}
  if(id==='accUp'){const e=await Sync.signUp(email,pass);say(e?'Не получилось: '+e:'');if(!e)closeModal()}
}
function toggleTheme(){S.theme=S.theme==='light'?'sepia':S.theme==='sepia'?'dark':'light';touchSettings();applyBody()}
/* ---------- sections, tabs, omnibox ---------- */
function applyBody(){
  const keep=['drawer','insp-open','icol','rd-novn','listening','immersive','bkmode'].filter(c=>document.body.classList.contains(c));
  document.body.className=[`theme-${effTheme()}`,`layout-${LY()}`,isLand()?'land':'',`sec-${S.sec||'read'}`,(S.side===false||tabD())?'side-off':'',tabD()?'tabd':'',S.calm?'calm':'',S.lampOff?'lamp-off':'',...keep].filter(Boolean).join(' ');
  syncThemeColor();if(typeof laySwUi==='function')laySwUi();if(typeof TabFx!=='undefined')TabFx.tint();
}
/* ---------- панели разделов ----------
   У каждого раздела своя панель внутри #page. При переходе она не строится заново, а просто показывается:
   результаты поиска, открытая книга и место прокрутки остаются как были. Перерисовываем, только если данные изменились. */
const PANES={},SCR={};
function pane(s){if(!PANES[s]){const d=document.createElement('div');d.className='secp';d.dataset.pane=s;d.hidden=true;$('#page').appendChild(d);PANES[s]=d}return PANES[s]}
let NOTEV=0;                 // растёт при каждом изменении заметок и выделений
const PSIG={};               // по каким данным нарисована панель
const acc01=()=>Sync.user?(Sync.user.access?2:1):0;
const paneSig=s=>{const base=[isM(),acc01(),IDX.translations.length];
  if(s==='lib')return JSON.stringify([base,S.tabs,(S.recent||[]).slice(0,6),S.sel,S.saved,NOTEV,Object.entries(S.bpos||{}).map(([b,p])=>b+p.c+':'+p.v),Object.entries(S.rpos||{}).map(([k,p])=>k+(p.lbl||p.pos))]);
  if(s==='search')return JSON.stringify(base)+($('#sres .sempty')?'|'+JSON.stringify([S.qhist,S.saved]):'');
  if(s==='notes')return JSON.stringify([base,NOTEV,primary()]);
  return''};
/* свежа ли панель. Поиск с результатами устаревает, только если сменились вход, переводы или ширина экрана */
const fresh=s=>{const a=PSIG[s],b=paneSig(s);return a===b||(s==='search'&&!!a&&!b.includes('|')&&a.split('|')[0]===b)};
/* внутри «Полок» открыта книга, рассказ или читалка (а не сами полки) */
const libInner=()=>!!pane('lib').querySelector('.lrd-pg,.kids-pg,.bk-pg');
function drawPane(s){
  if(s==='set')Settings.render();
  else if(s==='plans'){Plans.reset();Plans.render()}
  else{if(s==='lib')LT++;Pages.render(s)}
  PSIG[s]=paneSig(s)}
/* номер последнего перехода внутри «Полок»: если книга загрузилась, а человек уже открыл другое, старый ответ не показываем */
let LT=0,LIBLAB='';
/* открыть внутреннюю страницу «Полок» (книгу, рассказ, читалку) из любого раздела, не показывая по пути сами полки */
function enterLib(){if(S.sec!=='lib')commitJump();if(S.sec!=='lib'){showSec('lib','in');pane('lib').innerHTML='<div class="pg"><div class="hint">Загружаю…</div></div>';PSIG.lib=''}return ++LT}
/* прокрутка раздела: если он сейчас не на экране, место запоминается до возвращения */
function secScroll(s,y){if(S.sec===s)scrollTo(0,y);else SCR[s]={y}}
/* fromNav: true — нажали раздел в меню (вернуться туда, где были); 'in' — панель заполнит вызвавший код; иначе — раздел с начала */
function showSec(s,fromNav){
  const was=S.sec,B=document.body;
  if(s==='read'&&was==='read'&&fromNav&&tabD()){B.classList.toggle('drawer');return}
  if(s==='read'&&was==='read'&&fromNav&&!isM()){S.side=!S.side;touchSettings();applyBody();return}
  if(s==='read'&&was==='read')return;
  const R=$('#reader');
  /* сами вернулись туда, откуда пришли, — кнопка «Назад» больше не нужна */
  if(fromNav===true&&s!=='read'&&BK.length&&BK[BK.length-1].sec===s){BKAGE=99;backUi()}
  if(was!==s){
    SCR[was]={y:scrollY,bc:was==='read'?R.dataset.bc:''};
    if(was==='notes'&&typeof NB!=='undefined')NB.leave();
  }
  const p=s==='read'?null:pane(s),alive=p&&!!p.firstElementChild;
  /* повторное нажатие на открытый раздел: к его началу (из книги — к полкам) */
  const keep=fromNav===true&&was!==s&&alive&&s!=='set'&&s!=='plans'&&s!=='hist';
  S.sec=s;
  B.classList.remove('immersive','drawer');
  if(was!==s){
    if(was&&was!=='read'&&PANES[was])PANES[was].hidden=true;
    R.hidden=s!=='read';$('#page').hidden=s==='read';if(p)p.hidden=false;
  }
  if(s!=='read'&&!(keep&&s==='lib'&&libInner())&&fromNav!=='in'&&!(keep&&fresh(s))){
    const again=fromNav===true&&was===s&&s==='search'; // из поиска запрос не стираем, просто поднимаемся наверх
    if(!again)drawPane(s)}
  const bk=s==='lib'&&!!p.querySelector('.bk-pg')&&fromNav!=='in';
  B.classList.toggle('bkmode',bk);
  if(s==='lib'&&!libInner())LIBLAB='';
  applyBody();
  $('#menu').hidden=true;if(was!==s&&(was==='read'||isM()||bk||s==='read'))closeInsp();
  setMini();topLib(s==='lib'?LIBLAB:'');if(bk&&LIBLAB)$('#miniT').textContent=LIBLAB;
  const sc=SCR[s],y=fromNav===true&&was!==s&&sc&&(s!=='read'||sc.bc===R.dataset.bc)&&(s==='read'||keep)?sc.y:0;
  scrollTo(0,y);
  if(typeof TabFx!=='undefined')TabFx.go(s,was);
  if(s==='search')whenQuiet(warmSearch,900);
}
/* тихая подготовка: пока человек читает, рисуем соседние разделы заранее, чтобы первое нажатие было мгновенным */
function prepPanes(){
  if(S.sec!=='read')return;
  for(const s of ['lib','search','notes']){if(s==='lib'&&libInner())continue;
    if(PANES[s]&&PANES[s].firstElementChild&&(s!=='lib'||fresh(s)))continue;
    drawPane(s);whenQuiet(prepPanes,400);return}
}
/* выполнить, когда экран не трогают: тяжёлая фоновая работа не должна мешать касаниям и прокрутке */
let LASTACT=0;
['touchstart','touchmove','pointerdown','wheel','scroll','keydown'].forEach(t=>addEventListener(t,()=>{LASTACT=performance.now()},{passive:true,capture:true}));
function whenQuiet(fn,ms){const go1=()=>{if(performance.now()-LASTACT<1200){setTimeout(go1,300);return}
  'requestIdleCallback' in window?requestIdleCallback(()=>fn(),{timeout:2500}):fn()};setTimeout(go1,ms||0)}
/* подпись вверху при чтении: глава и перевод */
function trLbl(){const p=typeof primary==='function'?primary():null,t=p&&TRS[p];if(!t)return'';return t.lang==='ru'?t.name.split(' ')[0]:p}
function setMini(){const m=$('#miniT');if(!m||typeof cur==='undefined')return;const l=trLbl();m.innerHTML=esc(`${bookRu(cur.book)} ${cur.ch}`)+(l?` <small class="mtr">· ${esc(l)}</small>`:'');setDStrip()}
/* тонкая полоска сверху на компьютере: книга, глава и переводы — видна, когда заголовок главы ушёл вверх */
function setDStrip(){const d=$('#dsT');if(!d||typeof cur==='undefined')return;const tr=S.sel.filter(x=>x!=='ORIG'&&TRS[x]),p=tr[0];
  const one=LY()==='R';const names=(one?tr.slice(0,1):tr).map((id,i)=>i===0?TRS[id].name.replace(/ \(.*\)/,''):shortName(id));if(!one&&S.sel.includes('ORIG'))names.push(BOOKS[BI[cur.book]].testament==='OT'?'Иврит':'Греческий');
  d.innerHTML=`<b>${esc(bookRu(cur.book))} ${cur.ch}</b>`+(names.length?`<span>${names.map(esc).join(' · ')}</span>`:'');updDStrip()}
function updDStrip(){const h=$('#reader .ch-head,#reader .rhead2');const on=S.sec==='read'&&scrollY>20&&!document.body.classList.contains('bkmode')&&!!h&&h.offsetHeight>0&&h.getBoundingClientRect().bottom<(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--top'))||60);document.body.classList.toggle('ds-on',on)}
{let q=0;addEventListener('scroll',()=>{if(q||S.sec!=='read'||isM())return;q=requestAnimationFrame(()=>{q=0;updDStrip()})},{passive:true})}
document.addEventListener('click',e=>{if(e.target.closest('#dsT'))scrollTo({top:0,behavior:'smooth'})});
function renderTabs(){
  const el=$('#tabs');if(!el)return;
  el.innerHTML=S.tabs.map((r,i)=>`<button class="tab g-${genreOf(r.book)} ${i===S.tab?'on':''}" data-tab="${i}" role="tab" title="${esc(bookRu(r.book))} ${r.ch}"><span class="gdot"></span>${esc(bookAb(r.book))} ${r.ch}${S.tabs.length>1?`<span class="x" data-tabx="${i}" role="button" aria-label="Закрыть вкладку">✕</span>`:''}</button>`).join('')+
    (S.tabs.length<8?`<button class="tab add" data-tabadd title="Новая вкладка" aria-label="Новая вкладка">+</button>`:'');
}
function closeTab(i){
  if(S.tabs.length<2)return;const act=i===S.tab;S.tabs.splice(i,1);if(i<S.tab||S.tab>=S.tabs.length)S.tab=Math.max(0,S.tab-1);
  if(!act){save();renderTabs();return} // закрыли не текущую вкладку — остаёмся, где были
  const r=S.tabs[S.tab];go(r.book,r.ch);
}
let SG=[],SGi=0;
function hideSugg(){const b=$('#sugg');if(b)b.hidden=true}
function omniSugg(){
  const q=$('#jumpInp').value.trim(),b=$('#sugg');SG=[];
  if(!q){(S.qhist||[]).slice(0,5).forEach(x=>SG.push({t:'search',q:x,h:`<i>↺</i>${esc(x)}`}));(S.recent||[]).slice(0,3).forEach(r=>{const [bk,c]=r.split('.');if(BI[bk]!==undefined)SG.push({t:'go',r:{book:bk,ch:+c,v:0},h:`<i>↗</i>${esc(bookRu(bk))} ${c}`})})}
  else{const r=parseRef(q),strictR=parseRef(q,true);
    const sItem={t:'search',q,h:`<i>⌕</i>Искать «${esc(q)}» <small>слова, формы, Стронг</small>`},gItem=r&&{t:'go',r,h:`<i>↗</i>Перейти: <b>${esc(refLabel(r))}</b>`};
    if(strictR||(r&&/\d/.test(q)))SG.push(gItem,sItem);else{SG.push(sItem);if(gItem)SG.push(gItem)}}
  SGi=0;if(!SG.length){b.hidden=true;return}
  b.innerHTML=SG.map((x,i)=>`<button data-sg="${i}" class="${i===0?'on':''}">${x.h}</button>`).join('');b.hidden=false;
}
function omniRun(x){
  if(!x)return;hideSugg();$('#jumpInp').blur();if(x.t==='go')markJump();
  if(x.t==='go'){go(x.r.book,x.r.ch,x.r.v);if(!x.r.v)scrollTo(0,0);$('#jumpInp').value=''}
  else Pages.search(x.q);
}
function bind(){
  $('#bookBtn').onclick=()=>{if(document.body.classList.contains('bkmode'))return Rdr.toc();if(isTab()&&!isM()&&S.sec==='read'){if(tabD())document.body.classList.toggle('drawer');else{S.side=!S.side;touchSettings();applyBody()}return}if(S.sec==='lib'&&$('.lrd-pg')){const s=S.lib||{};return Rdr.openLib(s.w,s.p?s.p+'|'+(s.c||''):'')}bookSheet()};$('#mini').onclick=()=>document.body.classList.contains('bkmode')?Rdr.toc():bookSheet();$('#setBtn').onclick=()=>showSec('set');$('#aaBtn').onclick=()=>readSheet();$('#mMore').onclick=moreSheet;$('#accBtn').onclick=accSheet;
  $('#mSearch').onclick=()=>{showSec('search',true);setTimeout(()=>{const i=$('#qInp');if(i)i.focus()},50)};
  $('#inspClose').onclick=closeInsp;placeholder();
  /* нижняя панель отвечает на само касание, не дожидаясь, пока палец поднимут. Если касание оказалось системным жестом
     (смахивание «домой»), браузер присылает pointercancel — тогда возвращаем прежний раздел */
  {const T=$('#tabbar');let dt=0,prev='';
    T.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'||!e.isPrimary)return;const b=e.target.closest('[data-sec]');if(!b)return;dt=performance.now();prev=S.sec;showSec(b.dataset.sec,true)});
    T.addEventListener('pointercancel',()=>{if(performance.now()-dt<600&&prev&&prev!==S.sec)showSec(prev,true)});
    T.addEventListener('click',e=>{if(e.target.closest('[data-sec]')&&performance.now()-dt<1500){e.stopPropagation();e.preventDefault()}},true)}
  const ji=$('#jumpInp');
  ji.addEventListener('input',omniSugg);ji.addEventListener('focus',()=>{omniSugg();warmSearch()});
  ji.addEventListener('keydown',e=>{
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!SG.length)return;SGi=(SGi+(e.key==='ArrowDown'?1:SG.length-1))%SG.length;$$('#sugg button').forEach((b,i)=>b.classList.toggle('on',i===SGi))}
    if(e.key==='Enter'){e.preventDefault();omniRun(SG[SGi]||(ji.value.trim()&&{t:'search',q:ji.value.trim()}))}
    if(e.key==='Escape'){hideSugg();ji.blur()}
  });
  $('#sugg').addEventListener('mousedown',e=>{const b=e.target.closest('[data-sg]');if(b){e.preventDefault();omniRun(SG[+b.dataset.sg])}});
  MQ.addEventListener('change',()=>{closeInsp();render();if(S.sec==='set')Settings.render();else if(S.sec==='plans')Plans.render();else if(S.sec!=='read'&&!(S.sec==='lib'&&libInner()))drawPane(S.sec)});
  let tx=null;$('#reader').addEventListener('touchstart',e=>{const p=e.touches[0];tx=e.touches.length===1?{x:p.clientX,y:p.clientY}:null},{passive:true});
  $('#reader').addEventListener('touchend',e=>{if(!tx)return;const p=e.changedTouches[0],dx=p.clientX-tx.x,dy=p.clientY-tx.y;tx=null;if(Math.abs(dx)>90&&Math.abs(dy)<45&&!getSelection().toString())step(dx<0?1:-1)},{passive:true});
  $('#modal').onclick=e=>{
    if(e.target.id==='modal'){if(Date.now()-(window.__kbT||0)<800)return;if(e.target.classList.contains('kb')){try{document.activeElement.blur()}catch(x){}return}closeModal();return}
    const bk=e.target.closest('[data-bk]');if(bk){bookSheet(bk.dataset.bk);return}
    if(e.target.closest('#back')){e.preventDefault();bookSheet();return}
    const g=e.target.closest('[data-go]');if(g){const [b,c]=g.dataset.go.split('.');closeModal();go(b,+c);scrollTo(0,0);return}
    const lay=e.target.closest('[data-lay]');if(lay){S.layout=lay.dataset.lay;touchSettings();closeModal();render();return}
    const m=e.target.closest('[data-m]');if(m){const a=m.dataset.m;if(a==='texts')textsSheet();if(a==='view')readSheet();if(a==='data')dataSheet();if(a==='acc')accSheet();if(a==='hist'){closeModal();showSec('hist')}if(a==='theme')themeSheet();if(a==='settings'||a==='more'){closeModal();showSec('set')}if(a==='plans'){closeModal();showSec('plans')}return}
    if(/^acc(In|Up|Out|Sync|Forgot|Send|Reset|Redeem|NewCode)$/.test(e.target.id)){accAct(e.target.id);return}
    const rv=e.target.closest('[data-revoke]');if(rv){Sync.admin('revoke',{code:rv.dataset.revoke}).then(loadCodes);return}
    if(e.target.id==='exp'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({hl:S.hl,notes:S.notes,wnotes:S.wnotes,fix:S.fix||{},nb:S.nb||{}},null,1)],{type:'application/json'}));a.download='adfontes-notes.json';a.click()}
  };
  $('#modal').onchange=e=>{
    const t=e.target.dataset&&e.target.dataset.t;
    if(t){const on=e.target.checked;if(on&&!S.sel.includes(t))S.sel.push(t);if(!on)S.sel=S.sel.filter(x=>x!==t);if(!S.sel.length){S.sel=[t];e.target.checked=true}touchSettings();render()}
    if(e.target.id==='accUpload'){const f=e.target.files[0];if(f)uploadPrivate(f);return}
    if(e.target.id==='imp'){const f=e.target.files[0];if(!f)return;f.text().then(x=>{const j=JSON.parse(x);Object.assign(S.hl,j.hl||{});Object.assign(S.notes,j.notes||{});Object.assign(S.wnotes,j.wnotes||{});S.nb=Object.assign(S.nb||{},j.nb||{});const now=Date.now();Object.keys(j.nb||{}).forEach(k=>S.ts['b:'+k]=now);Object.keys(j.hl||{}).forEach(k=>S.ts['h:'+k]=now);Object.keys(j.notes||{}).forEach(k=>S.ts['n:'+k]=now);Object.keys(j.wnotes||{}).forEach(k=>S.ts['w:'+k]=now);save();render();dataSheet()})}
  };
  addEventListener('keydown',e=>{
    const typing=/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement||{}).tagName||'');
    if(e.key==='Escape'){closeModal();$('#menu').hidden=true;closeInsp();document.body.classList.remove('drawer')}
    if(((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k')||(e.key==='/'&&!typing)){e.preventDefault();if(isM()){showSec('search',true);setTimeout(()=>$('#qInp')&&$('#qInp').focus(),50)}else $('#jumpInp').focus()}
    if(e.altKey&&e.key==='ArrowRight')step(1);if(e.altKey&&e.key==='ArrowLeft')step(-1)});
}

/* ---------- скролл фона и выдвижная статья на телефоне ---------- */
const LOCKS=new Set();
function lockScroll(w){LOCKS.add(w);document.documentElement.classList.add('locked')}
function unlockScroll(w){LOCKS.delete(w);if(!LOCKS.size)document.documentElement.classList.remove('locked')}
const Sheet=(()=>{
  const el=()=>$('#inspector');let st='half',d=null;
  const H=()=>el().offsetHeight,half=()=>Math.max(0,H()-Math.round(innerHeight*.52));
  const off=s=>s==='full'?0:s==='half'?half():H()+30;
  function to(s,v){const e=el();if(!e)return;if(s==='close'){e.style.transition='';e.style.transform=`translateY(${off('close')}px)`;setTimeout(closeInsp,200);return}
    if(s==='half'&&half()<24)s='full';st=s;e.classList.toggle('full',s==='full');e.style.transition=v?`transform ${Math.max(.16,Math.min(.34,.34-Math.abs(v)*.05))}s cubic-bezier(.2,.9,.25,1)`:'';e.style.transform=`translateY(${off(s)}px)`}
  function start(e){if(!isM()||!el().classList.contains('open'))return;const p=e.touches[0];d={y:p.clientY,x:p.clientX,t:performance.now(),base:off(st),drag:false,sc:el().scrollTop,last:p.clientY,lt:performance.now(),v:0}}
  function move(e){if(!d)return;const p=e.touches[0],dy=p.clientY-d.y;
    if(!d.drag){if(Math.abs(dy)<10||Math.abs(p.clientX-d.x)>Math.abs(dy))return;
      const canDrag=st==='half'||(el().scrollTop<=0&&dy>0);if(!canDrag){d=null;return}d.drag=true;d.y=p.clientY;}
    e.preventDefault();const dd=p.clientY-d.y;let y=d.base+dd;if(y<0)y=y/3;
    const now=performance.now();d.v=(p.clientY-d.last)/Math.max(1,now-d.lt);d.last=p.clientY;d.lt=now;
    const e2=el();e2.style.transition='none';e2.style.transform=`translateY(${y}px)`}
  function end(){if(!d)return;const dr=d;d=null;if(!dr.drag)return;
    const m=/translateY\((-?[\d.]+)px\)/.exec(el().style.transform),y=m?+m[1]:dr.base,v=dr.v,proj=y+v*180,h=half();
    let s;if(v>0.9||proj>H()*.82)s=(st==='full'&&h>24&&proj<H()*.75)?'half':'close';else if(v<-0.5)s='full';
    else{const c=[['full',0],['half',h],['close',H()]].filter(x=>x[0]!=='half'||h>24);s=c.reduce((a,b)=>Math.abs(b[1]-proj)<Math.abs(a[1]-proj)?b:a)[0]}
    to(s,v)}
  document.addEventListener('DOMContentLoaded',()=>{});
  const e=$('#inspector');
  e.addEventListener('touchstart',start,{passive:true});e.addEventListener('touchmove',move,{passive:false});
  e.addEventListener('touchend',end);e.addEventListener('touchcancel',end);
  e.addEventListener('click',ev=>{if(isM()&&ev.target.closest('.grab'))to(st==='full'?'half':'full',0)});
  $('#scrim').addEventListener('touchmove',ev=>ev.preventDefault(),{passive:false});
  $('#modal').addEventListener('touchmove',ev=>{if(!ev.target.closest('.sheet'))ev.preventDefault()},{passive:false});
  return{to,get state(){return st}};
})();

/* запрет зума на iOS Safari (user-scalable=no он игнорирует) */
['gesturestart','gesturechange','gestureend'].forEach(t=>document.addEventListener(t,e=>e.preventDefault()));
document.addEventListener('touchmove',e=>{if(e.touches&&e.touches.length>1)e.preventDefault()},{passive:false});
/* двойное касание по пустому месту не увеличивает страницу. Кнопки, слова и поля не трогаем: раньше эта защита съедала быстрые нажатия */
let _lt=0,_lx=0,_ly=0;document.addEventListener('touchend',e=>{const n=Date.now(),p=e.changedTouches[0],near=Math.hypot(p.clientX-_lx,p.clientY-_ly)<30;
  if(n-_lt<350&&near&&!(e.target.closest&&e.target.closest('button,a,input,textarea,select,label,summary,[contenteditable],[role=button],.w,.tw,.tw0,.vn,.fn')))e.preventDefault();_lt=n;_lx=p.clientX;_ly=p.clientY},{passive:false});

/* окно выбора книги: потянуть за ручку вверх, чтобы закрыть */
(function(){let y0=null,dy=0;const sh=()=>$('#sheet');
  document.addEventListener('touchstart',e=>{const g=e.target.closest('#dgrab');if(!g)return;y0=e.touches[0].clientY;dy=0;sh().style.transition='none'},{passive:true});
  document.addEventListener('touchmove',e=>{if(y0==null)return;dy=Math.min(0,e.touches[0].clientY-y0);sh().style.transform=`translateY(${dy}px)`;e.preventDefault()},{passive:false});
  document.addEventListener('touchend',()=>{if(y0==null)return;const s=sh();s.style.transition='';y0=null;if(dy<-70){s.style.transform='';closeModal()}else{s.style.transform=''}dy=0});
  document.addEventListener('click',e=>{if(e.target.closest('#dgrab'))closeModal()});
})();
/* панель слова → поиск в библиотеке / везде */
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('[data-libq],[data-allq]');if(!a)return;
  if(isM())closeInsp();if(a.dataset.libq)Pages.search(a.dataset.libq,{scope:'lib',mode:'forms'});else Pages.search(a.dataset.allq,{scope:'all',mode:'forms'})});

/* нижние окна на телефоне: смахнуть вниз, чтобы закрыть (когда содержимое прокручено к началу) */
(function(){let y0=null,x0=0,t0=0,dy=0,drag=false;const sh=()=>$('#sheet'),m=()=>$('#modal');
  document.addEventListener('touchstart',e=>{const s=e.target.closest('#sheet');if(!s||!isM()||m().classList.contains('drop')||m().hidden)return;
    if(e.target.closest('input,textarea,select,.thgrid,.scal,.snav'))return;
    y0=e.touches[0].clientY;x0=e.touches[0].clientX;t0=performance.now();dy=0;drag=false},{passive:true});
  document.addEventListener('touchmove',e=>{if(y0==null)return;const s=sh(),d=e.touches[0].clientY-y0,dx=Math.abs(e.touches[0].clientX-x0);
    if(!drag){if(d>12&&s.scrollTop<=0&&d>dx){drag=true;s.style.transition='none'}else if(d<-4||dx>12||s.scrollTop>0){y0=null;return}else return}
    dy=Math.max(0,d);s.style.transform=`translateY(${dy}px)`;m().style.setProperty('--dim',Math.max(0,1-dy/400));if(e.cancelable)e.preventDefault()},{passive:false});
  document.addEventListener('touchend',()=>{if(y0==null)return;y0=null;const s=sh();if(!drag)return;drag=false;s.style.transition='';
    s.style.transform='';if(dy>90||(dy>30&&dy/Math.max(1,performance.now()-t0)>.5))closeModal();m().style.removeProperty('--dim');dy=0});
})();
/* верхняя кнопка книги: в библиотеке и читалке показывает читаемое сочинение */
function topLib(label){const b=$('#bookBtn'),l=$('#bookLabel');if(!b||!l)return;
  if(label){LIBLAB=label;if(S.sec!=='lib')return}
  if(label){l.textContent=label;b.className='pill only-m lib'}else{l.textContent=`${bookRu(cur.book)} ${cur.ch}`;b.className='pill only-m '+gcls()}}

/* переход из Библии в книгу библиотеки (Дан 13–14 → «Апокрифы») */
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-libgo]');if(!b)return;const [w,p,c]=b.dataset.libgo.split('|');Lib.open(w,p,c)});

/* нажатое слово подсвечивается, пока открыта его карточка */
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('.w,.tw,.tw0');if(!t||t.closest('#inspector,#sheet,#pop'))return;
  $$('.tap').forEach(x=>x.classList.remove('tap'));t.classList.add('tap')},true);

/* переключатель раскладки в верхней панели (компьютер) */
function laySwUi(){$$('#laySw [data-lsw]').forEach(b=>{const on=b.dataset.lsw===S.layout;b.classList.toggle('on',on);b.setAttribute('aria-checked',on)})}
document.addEventListener('click',e=>{const b=e.target.closest('#laySw [data-lsw]');if(!b)return;
  S.layout=b.dataset.lsw;touchSettings();if(S.sec!=='read')showSec('read');render();laySwUi()});

/* поворот телефона: перестраиваем раскладку */
{let lastL=null;const re=()=>{const k=isM()+':'+isLand();if(k===lastL)return;lastL=k;applyBody();if(S.sec==='read')render()};
  addEventListener('resize',()=>{clearTimeout(re._t);re._t=setTimeout(re,150)});MQ.addEventListener('change',re);setTimeout(()=>{lastL=isM()+':'+isLand()},0)}

/* планшет: выбор главы в выдвижном списке закрывает его */
document.addEventListener('click',e=>{if(document.body.classList.contains('tabd')&&e.target.closest('#side [data-go]'))setTimeout(()=>document.body.classList.remove('drawer'),120)});

/* запоминаем, где остановились читать: стих у верхнего края */
(function(){let t=null;addEventListener('scroll',()=>{if(t)return;t=setTimeout(()=>{t=null;try{if(!CUR||S.sec!=='read')return;const R=document.getElementById('reader');if(!R)return;
  if(R.dataset.bc!==cur.book+'.'+cur.ch||Date.now()-(R._tt||0)<1500||document.getElementById('splash'))return;
  const els=R.querySelectorAll('[data-v]');let v=0,o=0;for(const e of els){const r=e.getBoundingClientRect();if(r.bottom>110){v=+e.dataset.v;o=Math.round(r.top);break}}
  if(!v||v===1&&scrollY<200){if(S.lastV){S.lastV=null;localStorage.setItem(KEY,JSON.stringify(S))}return}
  if(S.lastV&&S.lastV.v===v&&S.lastV.o===o&&S.lastV.b===cur.book&&S.lastV.c===cur.ch)return;
  S.lastV={b:cur.book,c:cur.ch,v,o};localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}},900)},{passive:true})})();
