'use strict';
/* Редактор оформленного текста для блокнота: панель инструментов, очистка HTML, таблицы, чек-листы, ссылки на стихи.
   Работает поверх contenteditable и document.execCommand (поддерживается во всех браузерах, включая Safari на iPhone/iPad). */
const NBE=(()=>{
  /* ---------- очистка HTML: только разрешённые теги, атрибуты и свойства стиля ---------- */
  const TAGS=new Set(['P','DIV','BR','B','STRONG','I','EM','U','S','STRIKE','SPAN','FONT','H2','H3','BLOCKQUOTE','UL','OL','LI','TABLE','THEAD','TBODY','TR','TH','TD','HR','A','PRE','CODE','SUB','SUP','MARK']);
  const CSS=new Set(['color','background-color','font-family','font-size','text-align','font-weight','font-style','text-decoration','text-decoration-line','padding-left','margin-left']);
  const CLS=new Set(['todo','done','nbr']);
  /* оставляем только то оформление, которое даёт панель: цвета из палитры, наши шрифты, размеры-ключевые слова.
     Так не прилипают «чужие» стили, которые браузер иногда копирует при правке списков. */
  const nc=v=>v.replace(/\s+/g,'').toLowerCase();
  const hex2rgb=h=>{const n=parseInt(h.slice(1),16);return `rgb(${n>>16},${(n>>8)&255},${n&255})`};
  let PAL=null;const pal=()=>PAL||(PAL={c:new Set(COLORS.filter(x=>x[0]).flatMap(([h])=>[nc(h),hex2rgb(h)])),m:new Set(MARKS.filter(x=>x[0]).map(([v])=>nc(v).replace(/,\./g,',0.')))});
  const FONTOK=/literata|manrope|sf mono|menlo|georgia|frank ruhl|gentium/i;
  function styleOK(st){const keep=[];
    for(const d of String(st||'').split(';')){const i=d.indexOf(':');if(i<0)continue;const p=d.slice(0,i).trim().toLowerCase(),v=d.slice(i+1).trim(),w=nc(v);
      if(!CSS.has(p)||/url\(|expression|javascript/i.test(v))continue;
      if(p==='color'&&!pal().c.has(w))continue;
      if(p==='background-color'&&!pal().m.has(w)&&w!=='transparent')continue;
      if(p==='font-family'&&!FONTOK.test(v))continue;
      if(p==='font-size'&&!/^(x-small|small|medium|large|x-large|xx-large|xxx-large)$/.test(w))continue;
      if(p==='font-weight'&&w!=='bold')continue;
      if(p==='font-style'&&w!=='italic')continue;
      if((p==='text-decoration'||p==='text-decoration-line')&&!/underline|line-through/.test(w))continue;
      keep.push(p+':'+v)}
    return keep.join(';')}
  /* та же очистка прямо в редакторе (без перестройки DOM — курсор остаётся на месте) */
  function normalize(r){for(const el of r.querySelectorAll('[style]')){const v=styleOK(el.getAttribute('style'));if(v!==nc(el.getAttribute('style'))&&v!==el.getAttribute('style')){if(v)el.setAttribute('style',v);else el.removeAttribute('style')}
      if(el.tagName==='SPAN'&&!el.attributes.length&&el.childNodes.length===1&&el.firstChild.nodeType===3){const s=getSelection();const inside=s.rangeCount&&el.contains(s.anchorNode);if(!inside)el.replaceWith(el.firstChild)}}}
  function clean(html){
    const t=document.createElement('template');t.innerHTML=html||'';
    const walk=el=>{for(const n of [...el.childNodes]){
      if(n.nodeType===3)continue;
      if(n.nodeType!==1){n.remove();continue}
      if(!TAGS.has(n.tagName)){if(/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|META|LINK|TITLE|HEAD)$/.test(n.tagName)){n.remove();continue}
        walk(n);n.replaceWith(...n.childNodes);continue}
      for(const a of [...n.attributes]){const k=a.name.toLowerCase();
        if(k==='style'){const v=styleOK(a.value);if(v)n.setAttribute('style',v);else n.removeAttribute('style');continue}
        if(k==='class'){const c=a.value.split(/\s+/).filter(x=>CLS.has(x));if(c.length)n.setAttribute('class',c.join(' '));else n.removeAttribute('class');continue}
        if((k==='data-r'||k==='data-e')&&n.tagName==='A')continue;
        if(n.tagName==='FONT'&&(k==='face'||k==='size'||k==='color'))continue;
        if((n.tagName==='TD'||n.tagName==='TH')&&(k==='colspan'||k==='rowspan'))continue;
        n.removeAttribute(a.name)}
      if(n.tagName==='A'){n.setAttribute('contenteditable','false');if(!n.dataset.r)n.replaceWith(...n.childNodes)}
      walk(n)}};
    walk(t.content);return t.innerHTML}
  const fromText=s=>(s||'').split('\n').map(l=>`<div>${l?esc(l):'<br>'}</div>`).join('');
  /* простой текст из HTML: строки по блокам, ячейки таблицы через « | » */
  function toText(root){let out='';
    const blk=/^(P|DIV|H2|H3|BLOCKQUOTE|LI|TR|PRE|TABLE|UL|OL|HR)$/;
    const rec=el=>{for(const n of el.childNodes){
      if(n.nodeType===3){out+=n.nodeValue;continue}if(n.nodeType!==1)continue;
      if(n.tagName==='BR'){out+='\n';continue}
      const b=blk.test(n.tagName);if(b&&out&&!out.endsWith('\n'))out+='\n';
      if(n.tagName==='LI')out+=n.closest('ul.todo')?(n.classList.contains('done')?'☑ ':'☐ '):n.parentElement&&n.parentElement.tagName==='OL'?([...n.parentElement.children].indexOf(n)+1)+'. ':'• ';
      if(n.tagName==='TD'||n.tagName==='TH'){if(n.previousElementSibling)out+=' | '}
      rec(n);if(b&&!out.endsWith('\n'))out+='\n'}};
    rec(root);return out.replace(/ /g,' ').replace(/\n{3,}/g,'\n\n').trim()}

  /* ---------- ссылки на стихи внутри текста ---------- */
  function linkify(root){
    const tw=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement.closest('a.nbr,code,pre')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
    const nodes=[];while(tw.nextNode())nodes.push(tw.currentNode);let changed=false;
    for(const tn of nodes){const s=tn.nodeValue;const RX=/(^|[^\p{L}\d])((?:[1-4]\s?)?\p{Lu}[\p{L}]{0,15}\.?)\s?(\d{1,3})\s?:\s?(\d{1,3})(?:\s?[-–—]\s?(\d{1,3}))?/gu;
      let m,last=0;const frag=document.createDocumentFragment();let any=false;
      while((m=RX.exec(s))){const b=findBook(m[2].replace(/\.$/,''));if(!b)continue;const c=+m[3],v=+m[4];if(c<1||c>b.chapters||v<1)continue;
        const st=m.index+m[1].length,en=m.index+m[0].length;frag.append(s.slice(last,st));
        const a=document.createElement('a');a.className='nbr';a.contentEditable='false';a.dataset.r=`${b.id}.${c}.${v}`;if(m[5]&&+m[5]>v)a.dataset.e=m[5];a.textContent=s.slice(st,en);frag.append(a);last=en;any=true}
      if(any){frag.append(s.slice(last));tn.replaceWith(frag);changed=true}}
    return changed}

  /* ---------- панель инструментов ---------- */
  const COLORS=[['','Обычный'],['#D93025','Красный'],['#E8710A','Оранжевый'],['#B08900','Жёлтый'],['#188038','Зелёный'],['#1A73E8','Синий'],['#8E24AA','Фиолетовый'],['#8D6E63','Коричневый'],['#80868B','Серый']];
  const MARKS=[['','Без фона'],['rgba(255,214,0,.45)','Жёлтый'],['rgba(52,199,89,.35)','Зелёный'],['rgba(64,156,255,.35)','Голубой'],['rgba(255,105,180,.35)','Розовый'],['rgba(255,149,0,.4)','Оранжевый'],['rgba(175,82,222,.3)','Лиловый']];
  const FONTS=[['var(--serif)','Литерата','Книжный'],['var(--ui)','Manrope','Простой'],["'SF Mono',Menlo,Consolas,monospace",'Моно','Моноширинный'],["Georgia,'Times New Roman',serif",'Georgia','Классический'],["'Frank Ruhl Libre','SBL Hebrew',serif",'Иврит','Для иврита'],["'Gentium Plus','SBL Greek',serif",'Греческий','Для греческого']];
  const SIZES=[['2','Мелкий'],['3','Обычный'],['4','Крупный'],['5','Большой'],['6','Огромный']];
  const BLOCKS=[['div','Текст'],['h2','Заголовок'],['h3','Подзаголовок'],['blockquote','Цитата'],['pre','Код / моно']];
  const I=(d,t)=>`<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ic={
    undo:I('<path d="M9 7 4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 0 12h-2" transform="translate(0 -6)"/>'),
    redo:I('<path d="m15 7 5 5-5 5"/><path d="M20 12H10a6 6 0 0 0 0 12h2" transform="translate(0 -6)"/>'),
    ul:I('<circle cx="5" cy="7" r="1.3"/><circle cx="5" cy="12" r="1.3"/><circle cx="5" cy="17" r="1.3"/><path d="M9 7h11M9 12h11M9 17h11"/>'),
    ol:I('<path d="M4 5h1.5v4M4 9h3M4 13.5c.6-.8 2.6-.8 2.6.4 0 1-2.6 1.6-2.6 3.1h2.8"/><path d="M10 7h10M10 12h10M10 17h10"/>'),
    chk:I('<rect x="3.5" y="4.5" width="6" height="6" rx="1.4"/><path d="m4.8 7.6 1.4 1.4 2.4-2.6"/><rect x="3.5" y="13.5" width="6" height="6" rx="1.4"/><path d="M13 7.5h8M13 16.5h8"/>'),
    out:I('<path d="M20 6H10M20 12h-7M20 18H10M7 9l-3 3 3 3"/>'),
    ind:I('<path d="M20 6H10M20 12h-7M20 18H10M4 9l3 3-3 3"/>'),
    al:I('<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>'),ac:I('<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>'),ar:I('<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>'),
    tbl:I('<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 4.5v15M15 4.5v15"/>'),
    hr:I('<path d="M3 12h18"/><path d="M7 7h10M7 17h10" opacity=".35"/>'),
    clr:I('<path d="M6 5h12M12 5 8 19M5 19h6"/><path d="m15 14 5 5M20 14l-5 5"/>'),
    ref:I('<path d="M5 4.5h10a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3z"/><path d="M5 16.5a3 3 0 0 1 3-3h10"/><path d="M9 8.5h5"/>'),
  };
  const btn=(c,t,h,extra='')=>`<button type="button" class="tb" data-cmd="${c}" title="${t}" aria-label="${t}"${extra}>${h}</button>`;
  function toolbar(){return `<div class="nbtb" id="nbtb" role="toolbar" aria-label="Оформление">`+
    btn('undo','Отменить',ic.undo)+btn('redo','Повторить',ic.redo)+'<i class="sep"></i>'+
    btn('m:block','Стиль абзаца','<span class="lbl" id="tbBlock">Текст</span><span class="car">▾</span>',' data-wide')+
    btn('m:font','Шрифт','<span class="lbl" id="tbFont">Шрифт</span><span class="car">▾</span>',' data-wide')+
    btn('m:size','Размер','<span class="lbl">Aa</span><span class="car">▾</span>')+'<i class="sep"></i>'+
    btn('bold','Жирный','<b>B</b>')+btn('italic','Курсив','<i style="font-family:var(--serif)">I</i>')+btn('underline','Подчёркнутый','<u>U</u>')+btn('strikeThrough','Зачёркнутый','<s>S</s>')+
    btn('m:color','Цвет текста','<span class="cA">A<i id="tbCol"></i></span>')+btn('m:mark','Выделение маркером','<span class="cM">ab</span>')+'<i class="sep"></i>'+
    btn('insertUnorderedList','Маркированный список',ic.ul)+btn('insertOrderedList','Нумерованный список',ic.ol)+btn('chk','Чек-лист',ic.chk)+
    btn('outdent','Уменьшить отступ',ic.out)+btn('indent','Увеличить отступ',ic.ind)+'<i class="sep"></i>'+
    btn('m:align','Выравнивание',ic.al)+btn('m:table','Таблица',ic.tbl)+btn('insertHorizontalRule','Линия',ic.hr)+btn('ref','Ссылка на стих',ic.ref)+btn('removeFormat','Очистить оформление',ic.clr)+
    `</div>`}
  const menus={
    block:()=>BLOCKS.map(([v,l])=>`<button data-blk="${v}" class="mb-${v}">${l}</button>`).join(''),
    font:()=>FONTS.map(([v,l,d])=>`<button data-font="${esc(v)}" style="font-family:${esc(v)}">${l}<small>${d}</small></button>`).join(''),
    size:()=>SIZES.map(([v,l])=>`<button data-size="${v}"><span style="font-size:${[0,10,13,16,19,23,28][v]}px">${l}</span></button>`).join(''),
    color:()=>`<div class="sw">${COLORS.map(([v,l])=>`<button data-color="${v}" title="${l}" aria-label="${l}" style="--c:${v||'var(--ink)'}">${v?'':'∅'}</button>`).join('')}</div>`,
    mark:()=>`<div class="sw">${MARKS.map(([v,l])=>`<button data-mark="${v}" title="${l}" aria-label="${l}" class="mk" style="--c:${v||'transparent'}">${v?'':'∅'}</button>`).join('')}</div>`,
    align:()=>[['justifyLeft','По левому краю',ic.al],['justifyCenter','По центру',ic.ac],['justifyRight','По правому краю',ic.ar]].map(([c,l,i])=>`<button data-x="${c}">${i}${l}</button>`).join(''),
    table:()=>{const T=tableAt();return T?['Строка выше|rowA','Строка ниже|rowB','Столбец слева|colL','Столбец справа|colR','Удалить строку|rowX','Удалить столбец|colX','Удалить таблицу|tblX'].map(x=>{const[l,c]=x.split('|');return `<button data-tbl="${c}">${l}</button>`}).join('')
      :`<div class="tgrid" id="tgrid">${Array.from({length:36},(_,i)=>`<i data-tg="${Math.floor(i/6)+1}x${i%6+1}"></i>`).join('')}</div><div class="tgl" id="tgl">Таблица 3 × 3</div>`}
  };

  /* ---------- состояние выделения ---------- */
  let root=null,saved=null,onChange=()=>{},onRef=()=>{};
  const inRoot=n=>root&&n&&root.contains(n.nodeType===1?n:n.parentNode);
  document.addEventListener('selectionchange',()=>{const s=getSelection();if(s.rangeCount&&inRoot(s.anchorNode)){saved=s.getRangeAt(0).cloneRange();state()}});
  const restore=()=>{if(!root)return;const s=getSelection();if(document.activeElement===root&&s.rangeCount&&inRoot(s.anchorNode))return;root.focus({preventScroll:true});if(saved){s.removeAllRanges();s.addRange(saved)}};
  const ex=(c,v=null)=>{restore();document.execCommand('styleWithCSS',false,true);document.execCommand(c,false,v);changed()};
  const changed=()=>{if(root)normalize(root);state();onChange()};
  function curEl(){const s=getSelection();if(!s.rangeCount||!inRoot(s.anchorNode))return null;const n=s.anchorNode;return n.nodeType===1?n:n.parentElement}
  const tableAt=()=>{const e=curEl()||(saved&&(saved.startContainer.nodeType===1?saved.startContainer:saved.startContainer.parentElement));return e&&inRoot(e)?e.closest('table'):null};
  function state(){const tb=$('#nbtb');if(!tb)return;
    for(const c of ['bold','italic','underline','strikeThrough','insertUnorderedList','insertOrderedList']){const b=tb.querySelector(`[data-cmd="${c}"]`);if(b)b.classList.toggle('on',(()=>{try{return document.queryCommandState(c)}catch(e){return false}})())}
    const e=curEl();const ck=tb.querySelector('[data-cmd="chk"]');if(ck)ck.classList.toggle('on',!!(e&&e.closest('ul.todo')));
    if(e){const blk=e.closest('h2,h3,blockquote,pre');const L=$('#tbBlock');if(L)L.textContent=blk?({H2:'Заголовок',H3:'Подзаголовок',BLOCKQUOTE:'Цитата',PRE:'Код'})[blk.tagName]:'Текст';
      const ff=getComputedStyle(e).fontFamily.toLowerCase(),F=$('#tbFont');if(F){const K=['literata','manrope','mono','georgia','frank ruhl','gentium'];let bi=-1,bp=1e9;K.forEach((k,i)=>{const p=ff.indexOf(k);if(p>=0&&p<bp){bp=p;bi=i}});F.textContent=bi>=0?FONTS[bi][1]:'Шрифт'}
      const C=$('#tbCol');if(C)C.style.background=getComputedStyle(e).color;
      const tt=tb.querySelector('[data-cmd="m:table"]');if(tt)tt.classList.toggle('on',!!e.closest('table'))}}

  /* ---------- меню ---------- */
  function openMenu(kind,b){closeMenu();const m=document.createElement('div');m.className='nbmenu m-'+kind;m.id='nbmenu';m.innerHTML=menus[kind]();document.body.appendChild(m);
    const r=b.getBoundingClientRect(),w=m.offsetWidth;m.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px';
    const h=m.offsetHeight;m.style.top=(r.bottom+6+h<innerHeight?r.bottom+6:Math.max(8,r.top-h-6))+'px'}
  const closeMenu=()=>{const m=$('#nbmenu');if(m)m.remove()};

  /* ---------- таблицы и чек-листы ---------- */
  function insertTable(r,c){restore();const h=`<table><tbody>${Array.from({length:r},(_,i)=>`<tr>${Array.from({length:c},()=>i===0?'<th><br></th>':'<td><br></td>').join('')}</tr>`).join('')}</tbody></table><div><br></div>`;
    document.execCommand('insertHTML',false,h.replace('<table>','<table data-new="1">'));
    const T=root.querySelector('table[data-new]');if(T){T.removeAttribute('data-new');caretIn(T.querySelector('th,td'))}changed()}
  function caretIn(cell){if(!cell)return;const r=document.createRange();r.selectNodeContents(cell);r.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(r);saved=r.cloneRange()}
  function tblOp(op){const T=tableAt();if(!T)return;const e=curEl()||saved.startContainer.parentElement,cell=e.closest('td,th'),row=cell&&cell.parentElement;if(!cell&&op!=='tblX')return;
    const ci=cell?[...row.children].indexOf(cell):0,rows=[...T.querySelectorAll('tr')];
    const mk=(tag)=>{const x=document.createElement(tag);x.innerHTML='<br>';return x};
    if(op==='rowA'||op==='rowB'){const nr=document.createElement('tr');for(const _ of row.children)nr.appendChild(mk('td'));op==='rowA'?row.before(nr):row.after(nr)}
    if(op==='colL'||op==='colR')for(const tr of rows){const ref=tr.children[ci];if(!ref)continue;const x=mk(ref.tagName.toLowerCase());op==='colL'?ref.before(x):ref.after(x)}
    if(op==='rowX'){row.remove();if(!T.querySelector('tr'))T.remove()}
    if(op==='colX'){for(const tr of rows){const x=tr.children[ci];if(x)x.remove()}if(!T.querySelector('td,th'))T.remove()}
    if(op==='tblX')T.remove();
    changed()}
  function toggleChk(){restore();let e=curEl();let ul=e&&e.closest('ul,ol');
    if(ul&&ul.classList.contains('todo')){document.execCommand('insertUnorderedList');changed();return}
    if(!ul||ul.tagName==='OL'){document.execCommand('insertUnorderedList');e=curEl();ul=e&&e.closest('ul')}
    if(ul){ul.classList.add('todo');}changed()}

  /* ---------- события ---------- */
  for(const ev of ['pointerdown','mousedown'])document.addEventListener(ev,e=>{if(e.target.closest('#nbtb .tb,#nbmenu button,#nbmenu i'))e.preventDefault()},true);
  document.addEventListener('click',e=>{const t=e.target;
    if(!t.closest('#nbmenu')&&!t.closest('[data-cmd^="m:"]'))closeMenu();
    const b=t.closest('#nbtb [data-cmd]');if(b){const c=b.dataset.cmd;
      if(c.startsWith('m:')){const k=c.slice(2);if($('#nbmenu.m-'+k)){closeMenu();return}openMenu(k,b);return}
      if(c==='chk'){toggleChk();return}
      if(c==='ref'){onRef();return}
      if(c==='removeFormat'){ex('removeFormat');ex('formatBlock','div');return}
      ex(c);return}
    const m=t.closest('#nbmenu');if(m){
      const bl=t.closest('[data-blk]');if(bl){ex('formatBlock',bl.dataset.blk==='div'?'div':bl.dataset.blk);closeMenu();return}
      const f=t.closest('[data-font]');if(f){const v=f.dataset.font.replace(/^var\((--[a-z]+)\)$/,(x,n)=>getComputedStyle(document.documentElement).getPropertyValue(n).trim()||x);ex('fontName',v);closeMenu();return}
      const sz=t.closest('[data-size]');if(sz){ex('fontSize',sz.dataset.size);closeMenu();return}
      const co=t.closest('[data-color]');if(co){if(co.dataset.color)ex('foreColor',co.dataset.color);else{ex('foreColor',getComputedStyle(root).color)}closeMenu();return}
      const mk=t.closest('[data-mark]');if(mk){restore();document.execCommand('styleWithCSS',false,true);if(!document.execCommand('hiliteColor',false,mk.dataset.mark||'transparent'))document.execCommand('backColor',false,mk.dataset.mark||'transparent');changed();closeMenu();return}
      const x=t.closest('[data-x]');if(x){ex(x.dataset.x);closeMenu();return}
      const tg=t.closest('[data-tg]');if(tg){const[r,c]=tg.dataset.tg.split('x').map(Number);closeMenu();insertTable(r,c);return}
      const to=t.closest('[data-tbl]');if(to){closeMenu();tblOp(to.dataset.tbl);return}
      return}
    /* чек-лист: нажатие на квадратик */
    const li=t.closest('#nbtext ul.todo>li');if(li){const r=li.getBoundingClientRect();if(e.clientX-r.left<26){li.classList.toggle('done');changed();e.preventDefault()}}
  });
  document.addEventListener('pointerover',e=>{const g=e.target.closest('#tgrid [data-tg]');if(!g)return;const[r,c]=g.dataset.tg.split('x').map(Number);
    $$('#tgrid [data-tg]').forEach(x=>{const[a,b]=x.dataset.tg.split('x').map(Number);x.classList.toggle('on',a<=r&&b<=c)});const l=$('#tgl');if(l)l.textContent=`Таблица ${r} × ${c}`});
  document.addEventListener('keydown',e=>{if(!root||!inRoot(e.target))return;
    const mod=e.metaKey||e.ctrlKey;
    if(mod&&!e.shiftKey&&/^[biu]$/i.test(e.key)){e.preventDefault();ex({b:'bold',i:'italic',u:'underline'}[e.key.toLowerCase()]);return}
    if(mod&&e.shiftKey&&e.key.toLowerCase()==='x'){e.preventDefault();ex('strikeThrough');return}
    if(e.key==='Tab'){const c=curEl();const cell=c&&c.closest('td,th');if(cell){e.preventDefault();const all=[...cell.closest('table').querySelectorAll('td,th')],i=all.indexOf(cell),n=all[i+(e.shiftKey?-1:1)];
        if(n){const r=document.createRange();r.selectNodeContents(n);r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r)}else if(!e.shiftKey){saved=getSelection().getRangeAt(0);tblOp('rowB');const nn=[...cell.closest('table').querySelectorAll('td,th')][i+1];if(nn){const r=document.createRange();r.selectNodeContents(nn);const s=getSelection();s.removeAllRanges();s.addRange(r)}}return}
      if(c&&c.closest('li')){e.preventDefault();ex(e.shiftKey?'outdent':'indent');return}}
    /* Enter на пустом пункте чек-листа продолжает чек-лист; новые пункты не наследуют галочку */
    if(e.key==='Enter'&&!e.shiftKey){const c=curEl(),li=c&&c.closest('ul.todo>li');if(li)setTimeout(()=>{const n=curEl(),l2=n&&n.closest('li');if(l2&&l2!==li)l2.classList.remove('done')},0)}
  });
  document.addEventListener('paste',e=>{if(!root||!inRoot(e.target))return;const h=e.clipboardData.getData('text/html');if(!h)return;e.preventDefault();
    document.execCommand('insertHTML',false,clean(h).replace(/<a [^>]*>(.*?)<\/a>/g,'$1'));changed()});

  function attach(el,opt){root=el;saved=null;onChange=opt.onChange||(()=>{});onRef=opt.onRef||(()=>{});
    try{document.execCommand('defaultParagraphSeparator',false,'div')}catch(e){}state()}
  function insertRef(a,label){restore();const h=`<a class="nbr" contenteditable="false" data-r="${esc(a.r)}"${a.e?` data-e="${a.e}"`:''}>${esc(label)}</a>&nbsp;`;document.execCommand('insertHTML',false,h);changed()}
  return{normalize,clean,fromText,toText,linkify,toolbar,attach,insertRef,closeMenu};
})();
