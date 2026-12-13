/* Чистка выравнивания для ЗАКРЫТЫХ переводов (NET, NKJV, Кулаков, Кассиан, НРП, RSP), которые лежат на сервере, а не в репозитории.
   То же, что tools/align_fix.py (кроме правила «редкая пара», которому нужен морфологический словарь).
   Как запустить: открыть приложение, войти владельцем, в консоли браузера выполнить:
     const s=document.createElement('script');s.src='tools/align_fix_private.js?'+Date.now();document.head.appendChild(s);
   затем  await AlignFixPrivate.run(['NET','NKJV','BTI','KASS','NRT','RSP'])
   Перед записью исходные файлы сохраняются на сервере под ключами bak/align/<ID>/<Книга> (откат: AlignFixPrivate.restore(id)). */
(function(root){
'use strict';
const RU_PRON={"я":[1,1],"меня":[1,0],"мне":[1,0],"мной":[1,0],"мною":[1,0],"мой":[1,0],"моего":[1,0],"моему":[1,0],"моим":[1,0],"моем":[1,0],"моя":[1,0],"моей":[1,0],"мою":[1,0],"мое":[1,0],"мои":[1,0],"моих":[1,0],"моими":[1,0],"моею":[1,0],"мы":[1,1],"нас":[1,0],"нам":[1,0],"нами":[1,0],"наш":[1,0],"нашего":[1,0],"нашему":[1,0],"нашим":[1,0],"нашем":[1,0],"наша":[1,0],"нашей":[1,0],"нашу":[1,0],"наше":[1,0],"наши":[1,0],"наших":[1,0],"нашими":[1,0],"ты":[2,1],"тебя":[2,0],"тебе":[2,0],"тобой":[2,0],"тобою":[2,0],"те":[2,0],"твой":[2,0],"твоего":[2,0],"твоему":[2,0],"твоим":[2,0],"твоем":[2,0],"твоя":[2,0],"твоей":[2,0],"твою":[2,0],"твоею":[2,0],"твое":[2,0],"твои":[2,0],"твоих":[2,0],"твоими":[2,0],"вы":[2,1],"вас":[2,0],"вам":[2,0],"вами":[2,0],"ваш":[2,0],"вашего":[2,0],"вашему":[2,0],"вашим":[2,0],"вашем":[2,0],"ваша":[2,0],"вашей":[2,0],"вашу":[2,0],"ваше":[2,0],"ваши":[2,0],"ваших":[2,0],"вашими":[2,0],"он":[3,1],"его":[3,0],"него":[3,0],"ему":[3,0],"нему":[3,0],"им":[3,0],"ним":[3,0],"нем":[3,0],"она":[3,1],"ее":[3,0],"нее":[3,0],"ней":[3,0],"ей":[3,0],"ею":[3,0],"нею":[3,0],"ея":[3,0],"оно":[3,1],"они":[3,1],"их":[3,0],"них":[3,0],"ими":[3,0],"ними":[3,0],"свой":[0,0],"своего":[0,0],"своему":[0,0],"своим":[0,0],"своем":[0,0],"своя":[0,0],"своей":[0,0],"свою":[0,0],"своею":[0,0],"свое":[0,0],"свои":[0,0],"своих":[0,0],"своими":[0,0],"себя":[0,0],"себе":[0,0],"собой":[0,0],"собою":[0,0]};
const EN_PRON={i:1,me:1,my:1,mine:1,myself:1,we:1,us:1,our:1,ours:1,ourselves:1,thou:2,thee:2,thy:2,thine:2,thyself:2,you:2,ye:2,your:2,yours:2,yourself:2,yourselves:2,
  he:3,him:3,his:3,himself:3,she:3,her:3,hers:3,herself:3,it:3,its:3,itself:3,they:3,them:3,their:3,theirs:3,themselves:3};
const EN_SUBJ=new Set(['i','we','thou','ye','you','he','she','it','they']);
const EN_NUM={};'i me my mine myself thou thee thy thine thyself he him his himself she her hers herself it its itself'.split(' ').forEach(w=>EN_NUM[w]='s');'we us our ours ourselves they them their theirs themselves ye'.split(' ').forEach(w=>EN_NUM[w]='p');
const RU_NUM_L={'я':'s','мой':'s','ты':'s','твой':'s','он':'s','она':'s','оно':'s','мы':'p','наш':'p','вы':'p','ваш':'p','они':'p'};
/* число по форме (для притяжательных — число владельца); null — неоднозначно */
function ruNum(n){if(['их','них','ими','ними'].includes(n))return'p';if(n==='им'||n==='ним')return null;
  if(['его','него','ему','нему','нем','ее','нее','ей','ней'].includes(n))return's';
  for(const [k,v] of [['мо','s'],['тво','s'],['наш','p'],['ваш','p']])if(n.startsWith(k)&&RU_PRON[n])return v;
  if(['я','меня','мне','мной','мною','ты','тебя','тебе','тобой','тобою','он','она','оно','ею','нею'].includes(n))return's';
  if(['мы','нас','нам','нами','вы','вас','вам','вами','они'].includes(n))return'p';return null}
const NEG={ru:new Set(['не','ни','нет','нету']),en:new Set(['not','no','nor','neither','never'])};
const CONJ={ru:new Set(['и','а','но']),en:new Set(['and','but'])};
const PREP={ru:new Set('в во на к ко от из с со по для у о об при над под пред перед до за через чрез'.split(' ')),en:new Set('in into on unto to for from with by at upon among'.split(' '))};
const G_P1=new Set([2504,1473,1700,1691,3427,3165,3450,1698,2248,2249,2254,2257,1699,2251,1683]);
const G_P2=new Set([4771,4675,4671,4571,5209,5210,5213,5216,4674,5212,4572]);
const G_P3=new Set([846,848,1438,1565,3778,3739,3748,3588,2398,5129,5023,5124,5025,5026,5127,5128,5130,3592]);
const G_NEG=new Set([3756,3361,3364,3762,3367,3765,3383,3777,3761,3366,3768,3379,3780,3381,3369,3371,3763,3754,3385,3387]);
const G_CONJ=new Set([2504,2532,1161,5037,235,3761,3383,2531,3767,1063,3754,2228]);
const H_NEG=new Set([3808,408,369,1077,1115,657,1097,2962,3809,1099,370,371]);
const H_CONJ=new Set([1571,637,3588,518,176,199,403]);
const num=k=>k?(+String(k).replace(/\D/g,'')||0):0;
const isHeb=m=>!!m&&/^[HA]/.test(m)&&m[1]!==' ';
const hsegs=m=>isHeb(m)?m.slice(1).split('/'):[];
const hcore=m=>{const c=hsegs(m).filter(x=>x&&x[0]!=='S');return c.length?c[c.length-1]:''};
const gcase=m=>{if(!m||!m.startsWith('RP')||m.indexOf(' ')<0)return'';const c=m.split(' ')[1][4]||'';return 'NGDAV'.includes(c)&&c?c:''};
const onum=m=>{if(isHeb(m))return null;const sp=m&&m.indexOf(' ')>=0?m.split(' ')[1]:'';return({S:'s',P:'p'})[sp[5]]||null};
const hnum=(seg,i)=>({s:'s',p:'p',d:'p'})[seg[i]]||null;const numOk=(a,b)=>a==null||b==null||a===b;
function pronOk(w,p,subj,strict,nom,nm){
  const k=num(w[1]),m=w[2]||'';
  if(isHeb(m)){const core=hcore(m);
    if(!(strict&&nom))for(const s of hsegs(m))if(s.startsWith('Sp')&&s.length>2&&(p===0||s[2]===String(p))&&numOk(nm,hnum(s,4)))return true;
    if(core.startsWith('Pp')&&core.length>2&&(p===0||core[2]===String(p))&&numOk(nm,hnum(core,4)))return true;
    if(!strict&&['Pd','Pr','Pi','Pf'].includes(core.slice(0,2))&&(p===0||p===3))return true;
    if(subj&&core.startsWith('V')&&core.length>3&&'123'.includes(core[3])&&(p===0||core[3]===String(p))&&numOk(nm,hnum(core,5)))return true;
    if(!strict&&(p===0||p===3)&&(k===5315||k===6106))return true;
    return false}
  const pos=m.slice(0,2),gc=gcase(m);
  if(nom!==null&&nom!==undefined&&gc&&((gc==='N')!==!!nom))return false;
  if(!numOk(nm,onum(m)))return false;
  if(G_P1.has(k))return p===0||p===1;
  if(G_P2.has(k))return p===0||p===2;
  if(k===846||k===848||k===1438||pos==='RP')return p===0||p===3;
  if(!strict&&(G_P3.has(k)||['RD','RR','RA','RX','RI'].includes(pos)))return p===0||p===3;
  if(subj&&pos[0]==='V'){const per=m.indexOf(' ')>=0?m.split(' ')[1][0]:'';return p===0||per===String(p)}
  return false}
const negOk=w=>{const k=num(w[1]),m=w[2]||'';return isHeb(m)?(H_NEG.has(k)||hcore(m).startsWith('Tn')):G_NEG.has(k)};
const conjOk=w=>{const k=num(w[1]),m=w[2]||'';return isHeb(m)?(hsegs(m).some(s=>s[0]==='C')||H_CONJ.has(k)):(G_CONJ.has(k)||m[0]==='C')};
const norm=c=>c.replace(/^[^\p{L}\p{N}_]+|[^\p{L}\p{N}_]+$/gu,'').toLowerCase().replace(/’/g,"'").replace(/ё/g,'е');
function info(c,lang){const n=norm(c);if(!n)return null;
  if(lang==='ru'){const r=RU_PRON[n];return{n,pron:r?r[0]:null,subj:!!(r&&r[1]),nom:r?!!r[1]:null,nm:r?ruNum(n):null,neg:NEG.ru.has(n),conj:CONJ.ru.has(n),prep:PREP.ru.has(n)}}
  const p=EN_PRON[n];return{n,pron:p===undefined?null:p,subj:EN_SUBJ.has(n),nom:(n==='you'||n==='it'||n==='her')?null:EN_SUBJ.has(n),nm:EN_NUM[n]||null,neg:NEG.en.has(n),conj:CONJ.en.has(n),prep:PREP.en.has(n),art:n==='the'}}
/* books: {Книга:{tr:{глава:{стих:текст}}, al:{глава:{стих:[...]}}, orig:{глава:{стих:[[форма,Стронг,морф],...]}}}} — al меняется на месте */
function fix(lang,books){
  const st={},inc=k=>st[k]=(st[k]||0)+1,cl=new Map(),ck=new Map(),clk=new Map(),I=new Map();
  const inf=c=>{let r=I.get(c);if(r===undefined){r=info(c,lang)||{};I.set(c,r)}return r};
  const add=(m,k)=>m.set(k,(m.get(k)||0)+1);
  const each=fn=>{for(const b in books){const B=books[b];for(const c in B.tr)for(const v in B.tr[c]){const a=B.al[c]&&B.al[c][v],ch=B.tr[c][v].trim().split(/\s+/),ws=B.orig[c]&&B.orig[c][v];
    if(!a||a.length!==ch.length||!ws)continue;fn(b,c,v,a,ch,ws)}}};
  each((b,c,v,a,ch,ws)=>{ch.forEach((w,j)=>{const l=inf(w).n;if(!l)return;add(cl,l);const i=a[j];if(i>=0&&i<ws.length){const k=ws[i][1]||'~'+ws[i][0];add(ck,k);add(clk,l+'|'+k)}})});
  const score=(l,k)=>{const n=clk.get(l+'|'+k)||0;return n/Math.max(cl.get(l)||0,1)*n/Math.max(ck.get(k)||0,1)};
  const changed=new Set();
  each((b,c,v,a,ch,ws)=>{
    const a0=a.slice(),X=ch.map(inf);
    for(let j=0;j<a.length;j++){const i=a[j];if(i<0)continue;if(i>=ws.length){a[j]=-1;inc('bad_index');continue}
      const x=X[j],w=ws[i];if(!x.n)continue;
      if(x.pron!==null&&x.pron!==undefined&&!pronOk(w,x.pron,x.subj,false,x.nom,x.nm)){a[j]=-2;inc('pron');continue}
      if(x.neg&&!negOk(w)){a[j]=-1;inc('neg');continue}
      if(x.conj&&!conjOk(w)){a[j]=-1;inc('conj');continue}}
    /* правило 6: местоимения без пары — к окончанию/местоимению/глаголу рядом с соседним словом */
    for(let j=0;j<a.length;j++)if(a[j]===-1&&a0[j]<0&&X[j].pron!=null)a[j]=-3;
    const used=new Set(a.filter(i=>i>=0));
    for(let j=0;j<a.length;j++){if(a[j]!==-2&&a[j]!==-3)continue;const fill=a[j]===-3;a[j]=-1;const x=X[j],an=[];
      for(const d of (fill?[1,-1]:[1,-1,2,-2])){const jj=j+d;if(jj>=0&&jj<a.length&&a[jj]>=0)an.push(a[jj])}
      if(!an.length)continue;let best=null;
      ws.forEach((w2,i2)=>{const dist=Math.min(...an.map(q=>Math.abs(i2-q)));if(dist>(fill?2:3)||!pronOk(w2,x.pron,x.subj,true,x.nom,x.nm))return;
        if(used.has(i2)&&!an.includes(i2))return;if(!best||dist<best[0])best=[dist,i2]});
      if(best){a[j]=best[1];used.add(best[1]);inc(fill?'pron_fill':'pron_relink')}}
    /* правило 7: предлог / «и» / the без пары -> еврейское слово соседа справа с такой приставкой (в карточке выделяется приставка) */
    const kind=x=>(x.prep||x.n==='как'||x.n==='подобно')?'R':['и','а','но','and','but'].includes(x.n)?'C':x.n==='ли'?'Ti':x.art?'Td':null;
    for(let j=0;j<a.length;j++){if(a[j]>=0||!X[j].n)continue;const want=kind(X[j]);if(!want)continue;let seen=0;
      for(const d of [1,2,3]){const jj=j+d;if(jj>=a.length||a[jj]<0)continue;const m2=ws[a[jj]][2]||'';if(!isHeb(m2))break;
        const nonS=hsegs(m2).filter(q=>q&&q[0]!=='S');
        if(nonS.slice(0,-1).some(q=>q.startsWith(want))&&!a.some((q,qi)=>qi!==j&&q===a[jj]&&X[qi].n&&kind(X[qi])===want)){a[j]=a[jj];inc('prefix_fill');break}
        if(++seen>=2)break}}
    const pos=new Map();a.forEach((i,j)=>{if(i>=0){if(!pos.has(i))pos.set(i,[]);pos.get(i).push(j)}});const moved=new Set();
    for(const [i,js] of [...pos]){if(js.length<2)continue;const g=[[js[0]]];
      for(const j of js.slice(1)){if(j-g[g.length-1][g[g.length-1].length-1]<=2)g[g.length-1].push(j);else g.push([j])}
      if(g.length<2)continue;const k=ws[i][1]||'~'+ws[i][0];
      const key=gr=>{const coh=gr.reduce((s,j)=>s+[-2,-1,1,2].filter(d=>{const q=j+d;return q>=0&&q<a.length&&!gr.includes(q)&&a[q]>=0&&Math.abs(a[q]-i)<=2}).length,0);
        const sc=Math.max(...gr.map(j=>score(X[j].n||'',k)));const dg=Math.min(...gr.map(j=>Math.abs((j+.5)/ch.length-(i+.5)/ws.length)));return[coh,sc,-dg]};
      const cmp=(p,q)=>{for(let t=0;t<3;t++)if(p[t]!==q[t])return p[t]-q[t];return 0};
      let best=g[0],bk=key(g[0]);for(const gr of g.slice(1)){const kk=key(gr);if(cmp(kk,bk)>0){best=gr;bk=kk}}
      for(const gr of g){if(gr===best)continue;
        const free=ws.map((w2,i2)=>i2).filter(i2=>i2!==i&&(ws[i2][1]||'~'+ws[i2][0])===k&&!pos.has(i2)&&!moved.has(i2));
        if(free.length){const jm=gr.reduce((s,j)=>s+j,0)/gr.length;const i2=free.reduce((p,q)=>Math.abs((jm+.5)/ch.length-(q+.5)/ws.length)<Math.abs((jm+.5)/ch.length-(p+.5)/ws.length)?q:p);
          gr.forEach(j=>a[j]=i2);moved.add(i2);st.dup_move=(st.dup_move||0)+gr.length;continue}
        gr.forEach(j=>{a[j]=-1;inc('dup')})}}
    /* правило 8: «дыра» между привязанными соседями — единственное подходящее свободное слово (служебные слова и местоимения) */
    const used8=new Set(a.filter(i=>i>=0));
    for(let j=0;j<a.length;j++){const x=X[j];if(a[j]>=0||!x.n)continue;
      let jl=null,jr=null;for(let q=j-1;q>=Math.max(0,j-3);q--)if(a[q]>=0){jl=q;break}for(let q=j+1;q<Math.min(a.length,j+4);q++)if(a[q]>=0){jr=q;break}
      if(jl==null||jr==null)continue;const lo=Math.min(a[jl],a[jr]),hi=Math.max(a[jl],a[jr]);if(hi-lo>4)continue;
      const ok8=w=>{const m=w[2]||'',h=isHeb(m),segs=h?hsegs(m).filter(q=>q&&q[0]!=='S'):[];
        if(x.neg)return negOk(w);
        if(['и','а','но','или','and','but','or'].includes(x.n))return h?segs.some(q=>q[0]==='C'):m[0]==='C';
        if(x.prep)return h?segs.some(q=>q[0]==='R'):m[0]==='P';
        if(x.pron!=null)return pronOk(w,x.pron,x.subj,true,x.nom,x.nm);return false};
      const cand=[];for(let i=lo+1;i<hi;i++)if(!used8.has(i)&&ok8(ws[i]))cand.push(i);
      if(cand.length===1){a[j]=cand[0];used8.add(cand[0]);inc('gap_fill')}}
    /* правило 9: «он, я, они…» без пары -> глагол того же лица и числа у соседнего слова (до 3 слов) */
    for(let j=0;j<a.length;j++){const x=X[j];if(a[j]>=0||!x.n||!x.subj)continue;
      const qs=[];for(let q=Math.max(0,j-2);q<Math.min(a.length,j+4);q++)if(q!==j)qs.push(q);qs.sort((p,q)=>Math.abs(p-j)-Math.abs(q-j));
      for(const q of qs){if(a[q]<0)continue;const w=ws[a[q]],m=w[2]||'';const isv=isHeb(m)?hcore(m)[0]==='V':m[0]==='V';
        if(isv&&pronOk(w,x.pron,true,true,x.nom,x.nm)){a[j]=a[q];inc('subj_fill');break}}}
    if(a.some((x,q)=>x!==a0[q]))changed.add(b)});
  /* словарь «слово -> Стронг» для поиска (как tools/t2s.py) */
  const t2=new Map();
  each((b,c,v,a,ch,ws)=>ch.forEach((w,j)=>{const i=a[j];if(i<0||i>=ws.length||!ws[i][1])return;const k=w.toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}]/gu,'');
    if(!k)return;let m=t2.get(k);if(!m)t2.set(k,m=new Map());m.set(ws[i][1],(m.get(ws[i][1])||0)+1)}));
  const t2s={};for(const [k,m] of t2){const l=[...m].sort((p,q)=>q[1]-p[1]).slice(0,3).filter(x=>x[1]>=2);if(l.length)t2s[k]=l}
  return{st,changed:[...changed],t2s}}

/* ---------- запуск в приложении (нужен вход владельца) ---------- */
const API=()=>((root.SCRIPT_CFG||{}).api||'').replace(/\/$/,'');
const TOK=()=>{try{return localStorage.getItem('scriptorium.token')||''}catch(e){return''}};
async function pget(k){const r=await fetch(API()+'/api/p?k='+encodeURIComponent(k)+'&_='+Date.now(),{headers:{authorization:'Bearer '+TOK()},cache:'no-store'});if(r.status===404)return null;if(!r.ok)throw new Error(k+': HTTP '+r.status);return r.json()}
async function pput(k,v){const s=typeof v==='string'?v:JSON.stringify(v);const r=await fetch(API()+'/api/admin/private',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+TOK()},body:JSON.stringify({k,v:s})});if(!r.ok)throw new Error(k+': HTTP '+r.status)}
const ORIG={};const orig=async b=>ORIG[b]||(ORIG[b]=(await (await fetch('data/orig/'+b+'.json')).json()).chapters);
async function run(ids,opt={}){const log=(...a)=>{console.log('[align-fix]',...a);opt.onlog&&opt.onlog(a.join(' '))};const rep={};
  for(const id of ids){const t=root.TRS&&root.TRS[id];if(!t){log(id,'нет в списке переводов — пропуск');continue}
    const lang=t.lang||(/^(NET|NKJV)$/.test(id)?'en':'ru'),books={};
    for(const b of t.books){const [tr,al0,bak]=await Promise.all([pget('tr/'+id+'/'+b),pget('align/'+id+'/'+b),pget('bak/align/'+id+'/'+b)]);
      const al=bak||al0;   /* всегда от исходного выравнивания: правила рассчитаны на один проход */if(tr&&al)books[b]={tr,al,orig:await orig(b),raw:JSON.stringify(al),cur:JSON.stringify(al0)}}
    log(id,'загружено книг',Object.keys(books).length);
    const r=fix(lang,books);for(const b in books)if(JSON.stringify(books[b].al)!==books[b].cur&&!r.changed.includes(b))r.changed.push(b);log(id,JSON.stringify(r.st),'изменено книг',r.changed.length);rep[id]=r.st;
    if(opt.dry)continue;
    for(const b of r.changed){if(!(await pget('bak/align/'+id+'/'+b)))await pput('bak/align/'+id+'/'+b,books[b].raw);await pput('align/'+id+'/'+b,books[b].al)}
    const t2=JSON.stringify(r.t2s);if(t2.length<19e5)await pput('t2s/'+id+'/all',t2);
    log(id,'записано')}
  try{localStorage.setItem('adfontes.pv','');if(root.Sync)await Sync.pdrop(['align/','t2s/'])}catch(e){}
  return rep}
/* перенумерация стихов к еврейской схеме (нужен window.Versification). Старые tr/nt/ins/bak-align сохраняются под bak/v0/… ;
   новая базовая разметка пишется в bak/align, после чего run() заново применяет правила. */
async function vers(ids,opt={}){const V=root.Versification;if(!V)throw new Error('нет Versification');const log=(...a)=>{console.log('[vers]',...a);opt.onlog&&opt.onlog(a.join(' '))};const rep={};
  for(const id of ids){const t=root.TRS&&root.TRS[id];if(!t)continue;const t2s=(await pget('t2s/'+id+'/all'))||{};const books={},old={};
    for(const b of t.books){const [tr,al0,bak,nt,ins]=await Promise.all([pget('tr/'+id+'/'+b),pget('align/'+id+'/'+b),pget('bak/align/'+id+'/'+b),pget('nt/'+id+'/'+b),pget('ins/'+id+'/'+b)]);
      if(!tr)continue;const al=bak||al0||{};old[b]={tr:JSON.stringify(tr),al:JSON.stringify(al),nt,ins};books[b]={tr,al:JSON.parse(JSON.stringify(al)),orig:await orig(b)}}
    const lg=V.fixVersification(books,t2s);rep[id]=lg;log(id,lg.join(' | ')||'без изменений');
    if(opt.dry)continue;
    for(const b in books){if(!books[b].changed)continue;const O=old[b],m=V.verseMap(JSON.parse(O.tr),books[b].tr);
      const keep=async(k,v)=>{if(v!=null&&!(await pget('bak/v0/'+k)))await pput('bak/v0/'+k,typeof v==='string'?v:JSON.stringify(v))};
      await keep('tr/'+id+'/'+b,O.tr);await keep('align/'+id+'/'+b,O.al);await keep('nt/'+id+'/'+b,O.nt);await keep('ins/'+id+'/'+b,O.ins);
      await pput('tr/'+id+'/'+b,books[b].tr);await pput('bak/align/'+id+'/'+b,books[b].al);await pput('align/'+id+'/'+b,books[b].al);
      if(O.nt)await pput('nt/'+id+'/'+b,V.remapKeyed(O.nt,m,true));
      if(O.ins&&O.ins.s){const ni=Object.assign({},O.ins,{s:V.remapKeyed(O.ins.s,m,false)});await pput('ins/'+id+'/'+b,ni)}
      log(id,b,'записано')}}
  try{if(root.Sync)await Sync.pdrop(['tr/','align/','nt/','ins/'])}catch(e){}
  return rep}
/* точечная правка текста закрытого перевода: P = {Книга:{tr:{"гл:ст":текст|''}, nt:{"гл:ст":[…]}, hs:{"гл:ст":[заголовки]}, ch:[[гл,до_стиха]]}}.
   Прежние данные сохраняются в bak/v1/…; связи новых стихов строятся словарём (lexAlign), затем run() применяет правила. */
async function patch(id,P,opt={}){const V=root.Versification;const log=(...a)=>{console.log('[patch]',...a);opt.onlog&&opt.onlog(a.join(' '))};
  const t2s=(await pget('t2s/'+id+'/all'))||{};
  for(const b in P){const p=P[b];const [tr,al0,bak,nt,ins]=await Promise.all([pget('tr/'+id+'/'+b),pget('align/'+id+'/'+b),pget('bak/align/'+id+'/'+b),pget('nt/'+id+'/'+b),pget('ins/'+id+'/'+b)]);
    if(!tr){log(b,'нет текста');continue}const base=bak||al0||{},o=await orig(b);
    const keep=async(k,v)=>{if(v!=null&&!(await pget('bak/v1/'+k)))await pput('bak/v1/'+k,JSON.stringify(v))};
    await keep('tr/'+id+'/'+b,tr);await keep('align/'+id+'/'+b,base);await keep('nt/'+id+'/'+b,nt);await keep('ins/'+id+'/'+b,ins);
    let n=0;for(const k in p.tr||{}){const[c,v]=k.split(':'),x=p.tr[k];
      if(x){(tr[c]=tr[c]||{})[v]=x;const ws=(o[c]||{})[v]||[];(base[c]=base[c]||{})[v]=V.lexAlign(x,ws,t2s);n++}
      else{if(tr[c])delete tr[c][v];if(base[c])delete base[c][v]}}
    const N=nt||{};for(const k in p.nt||{}){if((p.nt[k]||[]).length)N[k]=p.nt[k];else delete N[k]}
    const I=ins||{};if(p.ch||p.hs){I.s=I.s||{};for(const[c,m]of p.ch||[])for(const k of Object.keys(I.s)){const[cc,vv]=k.split(':').map(Number);if(cc===+c&&vv<=m)delete I.s[k]}
      for(const k in p.hs||{})I.s[k]=p.hs[k]}
    await pput('tr/'+id+'/'+b,tr);await pput('bak/align/'+id+'/'+b,base);await pput('align/'+id+'/'+b,base);
    if(nt||Object.keys(p.nt||{}).length)await pput('nt/'+id+'/'+b,N);if(ins||p.hs)await pput('ins/'+id+'/'+b,I);
    log(id,b,'стихов',n)}
  try{if(root.Sync)await Sync.pdrop(['tr/','align/','nt/','ins/'])}catch(e){}}
async function restore(id){const t=root.TRS[id];for(const b of t.books){const v=await pget('bak/align/'+id+'/'+b);if(v)await pput('align/'+id+'/'+b,v)}try{await Sync.pdrop(['align/'+id+'/'])}catch(e){}return'ok'}
root.AlignFixPrivate={fix,run,restore,vers,patch,pget,pput};
if(typeof module!=='undefined')module.exports={fix};
})(typeof window!=='undefined'?window:globalThis);
