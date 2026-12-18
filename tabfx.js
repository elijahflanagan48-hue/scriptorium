'use strict';
/* Ad fontes: переход между разделами нижней панели (телефон).
   Раздел показывается сразу, в том же кадре (showSec в app.js); здесь — только короткое сопровождение:
   капсула-«капля» перетекает к новому разделу, значок прорисовывается, страница чуть входит со стороны движения.
   Всё движется через transform и opacity: это делает видеокарта, и анимация не тормозит даже на длинных главах.
   Новое нажатие не ждёт конца прежней анимации. */
const TabFx=(()=>{
  const TB=$('#tabbar');if(!TB||!Element.prototype.animate)return{go(){},tint(){}};
  const RM=matchMedia('(prefers-reduced-motion: reduce)'),calm=()=>S.calm||RM.matches;
  const pill=document.createElement('i');pill.className='tbpill';pill.setAttribute('aria-hidden','true');
  TB.prepend(pill);TB.classList.add('fx');
  const ORDER=['read','lib','search','notes','more'];
  const keyOf=s=>['set','hist','plans'].includes(s)?'more':s||'read';
  const btn=k=>k==='more'?$('#mMore'):TB.querySelector(`[data-sec="${k}"]`);
  let key=null,last=null,G={},pa=null,ea=null;
  /* у каждого раздела свой цвет: Читать — синий, Полки — янтарь, Поиск — бирюза, Заметки — роза, Ещё — фиалка */
  const HUE={read:['#4C7DFF','#2653D6','#9DB8FF'],lib:['#E39A2B','#A8650E','#F2C27E'],search:['#16A3A8','#0B7A7F','#7FDDE0'],notes:['#E2627F','#B63A58','#F4A3B5'],more:['#8B6CF0','#5F45C4','#C4B5FF']};
  const night=()=>{try{return themeById(effTheme()).night}catch(e){return false}};
  let tk='';
  function tint(){const k=key||'read',n=night(),t=k+n;if(t===tk)return;tk=t;const h=HUE[k];TB.style.setProperty('--tbc',h[0]);TB.style.setProperty('--tbi',n?h[2]:h[1])}
  /* место каждой кнопки измеряем один раз, а не при каждом нажатии */
  function geo(k){if(G[k])return G[k];const b=btn(k);if(!b||!isM()||!TB.offsetWidth)return null;
    const t=b.querySelector('.tbi');let x=0,y=0,e=t;while(e&&e!==TB){x+=e.offsetLeft;y+=e.offsetTop;e=e.offsetParent}
    return G[k]={x,y,w:t.offsetWidth,h:t.offsetHeight}}
  function move(k,animate){
    const g=geo(k);if(!g){pill.style.opacity=0;last=null;return}
    const to=`translate(${g.x}px,${g.y}px)`;pill.style.opacity=1;
    if(!last||last.w!==g.w||last.h!==g.h){pill.style.width=g.w+'px';pill.style.height=g.h+'px'}
    pill.style.transform=to;const a=last;last=g;if(pa){pa.cancel();pa=null}
    if(!animate||!a||calm()||a.x===g.x)return;
    const mx=(a.x+g.x)/2,st=Math.min(1.7,1+Math.abs(g.x-a.x)/260);
    pa=pill.animate([{transform:`translate(${a.x}px,${a.y}px) scale(1)`},{transform:`translate(${mx}px,${g.y}px) scale(${st},.84)`,offset:.42},{transform:to+' scale(1)'}],{duration:240,easing:'cubic-bezier(.4,0,.2,1)'});
  }
  function draw(k){
    const b=btn(k),svg=b&&b.querySelector('svg');if(!svg)return;
    svg.querySelectorAll('path:not(.f),rect:not(.f),circle:not(.f)').forEach(el=>{el.setAttribute('pathLength','1');
      el.animate([{strokeDasharray:'1 1',strokeDashoffset:.75},{strokeDasharray:'1 1',strokeDashoffset:0}],{duration:230,easing:'cubic-bezier(.3,.1,.2,1)'})});
  }
  function enter(s,dir){
    const el=s==='read'?$('#reader'):pane(s);if(ea)ea.cancel();
    ea=el.animate([{opacity:.35,transform:`translate3d(${isM()?dir*14:0}px,0,0)`},{opacity:1,transform:'none'}],{duration:isM()?170:120,easing:'cubic-bezier(.2,.8,.2,1)'});
  }
  function go(s,was){
    const k=keyOf(s),from=key;key=k;tint();move(k,from!=null&&from!==k);
    if(calm()||was===s||was==null)return;
    if(from!==k&&isM())draw(k);
    enter(s,Math.sign(ORDER.indexOf(k)-ORDER.indexOf(from||'read'))||1);
  }
  const reset=()=>{G={};last=null;move(key||keyOf(S.sec),false)};
  addEventListener('resize',reset);try{document.fonts.ready.then(reset)}catch(e){}
  const l=document.querySelector('link[href^="style.css"]');if(l&&!l.dataset.ok)l.addEventListener('load',()=>setTimeout(reset,30));
  requestAnimationFrame(()=>{key=keyOf(S.sec);tint();reset()});
  return{go,tint};
})();
