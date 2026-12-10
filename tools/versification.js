/* Приведение нумерации стихов перевода к еврейской (BHS/WLC) — для переводов, которые хранятся на сервере (закрытые).
   Таблица известных расхождений английской/синодальной нумерации с еврейской; каждая правка применяется к главе,
   только если после неё текст по словарю перевода (t2s) заметно лучше совпадает с оригиналом, и только если
   глава ещё в «старой» нумерации (проверка числа стихов). Псалмы: сдвиг на 1–2 стиха из-за надписаний — по сходству.
   Перенесённые стихи получают новое словарное выравнивание (как tools/lexalign.py).
   Использует: AlignFixPrivate (запуск в приложении), можно гонять и в node (module.exports). */
(function(root){
'use strict';
const nk=t=>t.toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}]/gu,'');
function hits(text,ws,t2s){const S=new Set(ws.map(w=>w[1]).filter(Boolean));let n=0,h=0;
  for(const tok of String(text||'').split(/\s+/)){const k=nk(tok),c=t2s[k];if(!c||k.length<4)continue;n++;if(c.slice(0,3).some(e=>S.has(e[0])))h++}return [h,n]}
const sim=(text,ws,t2s)=>{const [h,n]=hits(text,ws||[],t2s);return n?h/n:0};
function lexAlign(text,ws,t2s){const toks=String(text).trim().split(/\s+/);return toks.map((tok,j)=>{const c=(t2s[nk(tok)]||[]).slice(0,3);let best=null;
  c.forEach(([s,n],rank)=>{if(n<2)return;ws.forEach((w,i)=>{if(w[1]!==s)return;const d=Math.abs((j+.5)/toks.length-(i+.5)/ws.length);const key=[-rank,n,-d];
    if(!best||key[0]>best[0][0]||(key[0]===best[0][0]&&(key[1]>best[0][1]||(key[1]===best[0][1]&&key[2]>best[0][2]))))best=[key,i]})});return best?best[1]:-1})}
function bestSplit(text,wa,wb,t2s){const re=/[.;:!?][’”"')»]*\s+/g;let m,best=null;
  while((m=re.exec(text))){const a=text.slice(0,m.index+m[0].length).trim(),b=text.slice(m.index+m[0].length).trim();if(a.split(/\s+/).length<3||b.split(/\s+/).length<2)continue;
    const sc=hits(a,wa,t2s)[0]-hits(a,wb,t2s)[0]+hits(b,wb,t2s)[0]-hits(b,wa,t2s)[0];if(!best||sc>best[0])best=[sc,a,b]}return best}

/* шаги: mv [глава, с, по] -> [глава, с]; sp: разрезать стих на два; ap: присоединить стих к другому */
const R=(c,a,b,dc,d)=>({mv:[c,a,b,dc,d]});
const TABLE={
 Gen:[[R(31,55,55,32,1),R(32,1,32,32,2)]],
 Exod:[[R(8,1,4,7,26),R(8,5,32,8,1)],[R(22,1,1,21,37),R(22,2,31,22,1)]],
 Lev:[[R(6,1,7,5,20),R(6,8,30,6,1)]],
 Num:[[R(12,16,16,13,1),R(13,1,33,13,2)],[R(13,1,1,12,16),R(13,2,34,13,1)],[R(16,36,50,17,1),R(17,1,13,17,16)],[R(29,40,40,30,1),R(30,1,16,30,2)]],
 Deut:[[R(12,32,32,13,1),R(13,1,18,13,2)],[R(22,30,30,23,1),R(23,1,25,23,2)],[R(29,1,1,28,69),R(29,2,29,29,1)]],
 '1Sam':[[R(21,1,15,21,2),{sp:[20,42,20,42,21,1]}],[R(23,29,29,24,1),R(24,1,22,24,2)]],
 '2Sam':[[R(18,33,33,19,1),R(19,1,43,19,2)]],
 '1Kgs':[[R(4,21,34,5,1),R(5,1,18,5,15)],[{sp:[22,43,22,43,22,44]},R(22,44,53,22,45)]],
 '2Kgs':[[R(11,21,21,12,1),R(12,1,21,12,2)]],
 '1Chr':[[R(6,1,15,5,27),R(6,16,81,6,1)],[{sp:[12,4,12,4,12,5]},R(12,5,40,12,6)]],
 '2Chr':[[R(2,1,1,1,18),R(2,2,18,2,1)],[R(14,1,1,13,23),R(14,2,15,14,1)]],
 Neh:[[R(4,1,6,3,33),R(4,7,23,4,1)],[{ap:[7,68,7,67]},R(7,69,73,7,68)],[R(9,38,38,10,1),R(10,1,39,10,2)]],
 Job:[[R(41,1,8,40,25),R(41,9,34,41,1)]],
 Eccl:[[R(5,1,1,4,17),R(5,2,20,5,1)]],
 Song:[[R(6,13,13,7,1),R(7,1,13,7,2)]],
 Josh:[[R(5,16,16,6,1),R(6,1,27,6,2)]],
 Isa:[[R(9,1,1,8,23),R(9,2,21,9,1)],[{ap:[64,1,63,19]},R(64,2,12,64,1)]],
 Jer:[[R(9,1,1,8,23),R(9,2,26,9,1)]],
 Ezek:[[R(20,45,49,21,1),R(21,1,32,21,6)]],
 Dan:[[R(4,1,3,3,31),R(4,4,37,4,1)],[R(5,31,31,6,1),R(6,1,28,6,2)]],
 Hos:[[R(1,10,11,2,1),R(2,1,23,2,3)],[R(11,12,12,12,1),R(12,1,14,12,2)],[R(13,16,16,14,1),R(14,1,9,14,2)]],
 Joel:[[R(2,28,32,3,1),R(3,1,21,4,1)]],
 Jonah:[[R(1,17,17,2,1),R(2,1,10,2,2)]],
 Mic:[[R(5,1,1,4,14),R(5,2,15,5,1)]],
 Nah:[[R(1,15,15,2,1),R(2,1,13,2,2)]],
 Zech:[[R(1,18,21,2,1),R(2,1,13,2,5)]],
 Mal:[[R(4,1,6,3,19)]],
 Ps:[[R(13,1,5,13,2),{ap:[13,6,13,6]}],[{ap:[90,2,90,1]},R(90,3,5,90,2),{sp:[90,6,90,5,90,6]}]]
};
const clone=x=>JSON.parse(JSON.stringify(x));
/* применить одну группу шагов к книге (из снимка); вернуть новую книгу или null, если предусловия не выполнены */
function applyGroup(tr,steps,o,t2s){const src=tr,out=clone(tr),has=(c,v)=>src[c]&&src[c][v]!=null&&String(src[c][v]).trim()!=='';
  for(const st of steps){if(st.mv){const [c,a]=st.mv;if(!has(c,a))return null}
    if(st.sp&&!has(st.sp[0],st.sp[1]))return null;if(st.ap&&!has(st.ap[0],st.ap[1]))return null}
  /* фаза 1: убрать источники переносов и присоединений */
  for(const st of steps){if(st.mv){const [c,a,b]=st.mv;for(let v=a;v<=b;v++)delete out[c][v]}if(st.ap)delete out[st.ap[0]][st.ap[1]]}
  /* фаза 2: переносы (из исходного снимка) */
  for(const st of steps)if(st.mv){const [c,a,b,dc,d]=st.mv;for(let v=a;v<=b;v++)if(has(c,v))(out[dc]=out[dc]||{})[d+v-a]=src[c][v]}
  /* фаза 3: разрезы и присоединения (цель — уже в новой нумерации) */
  for(const st of steps){
    if(st.sp){const [c,v,c1,v1,c2,v2]=st.sp;const s2=bestSplit(src[c][v],(o[c1]||{})[v1]||[],(o[c2]||{})[v2]||[],t2s);
      if(s2){(out[c1]=out[c1]||{})[v1]=s2[1];(out[c2]=out[c2]||{})[v2]=s2[2]}else (out[c1]=out[c1]||{})[v1]=src[c][v]}
    if(st.ap){const [c,v,dc,dv]=st.ap;if(!(out[dc]&&out[dc][dv]!=null))return null;out[dc][dv]=String(out[dc][dv]).trimEnd()+' '+String(src[c][v]).trim()}}
  return out}
const KNOWN=new Set(['Phil 1','Num 2','Num 7','Isa 3']);   // ложные срабатывания: порядок стихов TR/SBLGNT, однотипные списки
function suspicious(tc,oc,t2s){let n=0;for(const v in tc){if(!oc[v])continue;const s0=sim(tc[v],oc[v],t2s);const nb=[-1,1].map(d=>oc[+v+d]?sim(tc[v],oc[+v+d],t2s):null).filter(q=>q!=null);
  if(nb.length&&Math.max(...nb)>=.5&&Math.max(...nb)-s0>=.3)n++}return n}
function* candidates(tc,oc,t2s){const ks=Object.keys(tc).map(Number).sort((a,b)=>a-b),n=ks.length?ks[ks.length-1]:0;
  for(let p=1;p<=n;p++){
    if(tc[p]!=null&&tc[p+1]!=null){const ch={};for(const v of ks){if(v<p)ch[v]=tc[v];else if(v===p)ch[v]=tc[p]+' '+tc[p+1];else if(v>p+1)ch[v-1]=tc[v]}yield{ch,what:'слиты '+p+'–'+(p+1)}}
    if(tc[p]!=null&&oc[p]&&oc[p+1]){const sp=bestSplit(tc[p],oc[p],oc[p+1],t2s);if(sp){const ch={};for(const v of ks){if(v<p)ch[v]=tc[v];else if(v===p){ch[p]=sp[1];ch[p+1]=sp[2]}else ch[v+1]=tc[v]}yield{ch,what:'разрезан '+p}}}
    {const ch={};for(const v of ks){if(v<p)ch[v]=tc[v];else ch[v+1]=tc[v]}yield{ch,what:'сдвиг +1 с '+p}}
    if(p>1&&String(tc[p-1]||'').trim()===''&&tc[p]!=null){const ch={};for(const v of ks){if(v<p-1)ch[v]=tc[v];else if(v>=p)ch[v-1]=tc[v]}yield{ch,what:'сдвиг −1 с '+p}}
  }}
const chScore=(trc,oc,t2s)=>Object.entries(trc||{}).reduce((s,[v,x])=>s+((oc||{})[v]?sim(x,oc[v],t2s):0),0);

/* books: {Книга:{tr, al, orig}} (al — базовое выравнивание). Меняет tr и al на месте. Возвращает список правок. */
function fixVersification(books,t2s){const log=[];
  for(const b in books){const B=books[b],o=B.orig;let tr=B.tr;const before=clone(tr);
    for(const steps of (TABLE[b]||[])){
      const chs=new Set();steps.forEach(st=>{const x=st.mv||st.sp||st.ap;chs.add(String(x[0]));if(st.mv)chs.add(String(x[3]));if(st.sp){chs.add(String(x[2]));chs.add(String(x[4]))}if(st.ap)chs.add(String(x[2]))});
      const nt=applyGroup(tr,steps,o,t2s);if(!nt)continue;
      let s0=0,s1=0;for(const c of chs){s0+=chScore(tr[c],o[c],t2s);s1+=chScore(nt[c],o[c],t2s)}
      const cnt=x=>Object.values(x||{}).filter(t=>String(t).trim()!=='').length;
      const fitB=[...chs].every(c=>cnt(tr[c])===Object.keys(o[c]||{}).length),fitA=[...chs].every(c=>cnt(nt[c])===Object.keys(o[c]||{}).length);
      if(s1>s0+1||(fitA&&!fitB&&s1>=s0-1)){tr=nt;log.push(b+' '+[...chs].join('/'))}}
    /* надписания псалмов: в русской традиции двустишное еврейское надписание — один стих [ ... ] */
    if(b==='Ps')for(const c in tr){const tc=tr[c],oc=o[c]||{};if(!tc[1]||!/^\s*\[/.test(tc[1])||Object.keys(oc).length!==Object.keys(tc).length+1)continue;
      const br=tc[1].indexOf(']');const sp=(br>0&&tc[1].slice(br+1).trim().split(/\s+/).length>=2)?[0,tc[1].slice(0,br+1).trim(),tc[1].slice(br+1).trim()]:bestSplit(tc[1],oc[1]||[],oc[2]||[],t2s);if(!sp)continue;const ch={1:sp[1],2:sp[2]};for(const v in tc)if(+v>1)ch[+v+1]=tc[v];
      if(chScore(ch,oc,t2s)>chScore(tc,oc,t2s)+1){tr[c]=ch;log.push('Ps '+c+' надписание')}}
    /* общий поиск внутри главы для оставшихся сдвигов (синодальная традиция: слияния, вставки, потерянные надписания) */
    for(const c in tr){if(KNOWN.has(b+' '+c))continue;const oc=o[c]||{};let tc=tr[c];
      for(let round=0;round<2;round++){if(suspicious(tc,oc,t2s)<3)break;const base=chScore(tc,oc,t2s);let best=null;
        for(const cand of candidates(tc,oc,t2s)){const sc=chScore(cand.ch,oc,t2s);if(sc>base+2&&(!best||sc>best.sc))best={sc,...cand}}
        if(!best)break;tc=best.ch;tr[c]=tc;log.push(b+' '+c+' '+best.what)}}
    if(b==='Ps'){for(const c in tr){const oc=o[c]||{},tc=tr[c];const nO=Object.keys(oc).length,nT=Object.keys(tc).length;
      for(const k of [1,2]){if(nT+k!==nO)continue;const sh={};for(const v in tc)sh[+v+k]=tc[v];
        if(chScore(sh,oc,t2s)>chScore(tc,oc,t2s)+1){tr[c]=sh;log.push('Ps '+c+' +'+k);break}}}}
    /* выравнивание перенесённых и изменённых стихов — заново */
    for(const c in tr)for(const v in tr[c]){const x=tr[c][v];if(before[c]&&before[c][v]===x&&B.al[c]&&B.al[c][v]&&B.al[c][v].length===String(x).trim().split(/\s+/).length)continue;
      const ws=(o[c]||{})[v];(B.al[c]=B.al[c]||{})[v]=ws?lexAlign(x,ws,t2s):String(x).trim().split(/\s+/).map(()=>-1)}
    for(const c in B.al)for(const v in B.al[c])if(!(tr[c]&&v in tr[c]))delete B.al[c][v];
    for(const c in tr)if(!Object.keys(tr[c]).length)delete tr[c];
    B.tr=tr;B.changed=JSON.stringify(before)!==JSON.stringify(tr)}
  return log}
/* карта «старый стих/слово -> новый стих/слово» по текстам до и после (перенос, слияние, разрез) */
function verseMap(before,after){const toks=t=>String(t||'').trim().split(/\s+/).filter(Boolean);const map={};const used=new Set();
  const olds=[];for(const c in before)for(const v in before[c])olds.push([c+':'+v,String(before[c][v]).trim()]);
  const near=(a,b)=>{const [c1,v1]=a.split(':').map(Number),[c2,v2]=b.split(':').map(Number);return Math.abs(c1-c2)*1000+Math.abs(v1-v2)};
  for(const c in after)for(const v in after[c]){const nk2=c+':'+v,x=String(after[c][v]).trim(),nT=toks(x).length;
    const exact=olds.filter(([k,t])=>t===x&&!used.has(k)).sort((p,q)=>near(p[0],nk2)-near(q[0],nk2))[0];
    if(exact){map[exact[0]]=(map[exact[0]]||[]).concat([[nk2,0,nT,0]]);used.add(exact[0]);continue}
    // слияние: x = A + ' ' + B ; разрез: x — начало или конец старого стиха
    for(const [k,t] of olds.slice().sort((p,q)=>near(p[0],nk2)-near(q[0],nk2))){const n=toks(t).length;
      if(x.startsWith(t+' ')&&!used.has(k)){map[k]=(map[k]||[]).concat([[nk2,0,n,0]]);used.add(k);
        const rest=x.slice(t.length).trim();const kb=olds.find(([k2,t2])=>t2===rest&&!used.has(k2));if(kb){map[kb[0]]=(map[kb[0]]||[]).concat([[nk2,0,toks(rest).length,n]]);used.add(kb[0])}break}
      if(t.startsWith(x+' ')){map[k]=(map[k]||[]).concat([[nk2,0,nT,0]]);break}
      if(t.endsWith(' '+x)){map[k]=(map[k]||[]).concat([[nk2,n-nT,n,-(n-nT)]]);break}}}
  return map}
/* переложить данные с ключами «глава:стих» (примечания [[номер слова, …], …] или заголовки [...]) */
function remapKeyed(obj,map,withTok){const out={};
  for(const k in obj){const segs=map[k];
    if(!segs){if(out[k])out[k]=out[k].concat(obj[k]);else out[k]=obj[k];continue}
    if(!withTok){const nk=segs[0][0];out[nk]=(out[nk]||[]).concat(obj[k]);continue}
    for(const e of obj[k]){const i=e[0];const sg=segs.find(([nk,a,b])=>i>=a&&i<b)||segs[segs.length-1];const ne=e.slice();ne[0]=Math.max(0,i+sg[3]);(out[sg[0]]=out[sg[0]]||[]).push(ne)}}
  return out}
root.Versification={fixVersification,sim,lexAlign,verseMap,remapKeyed};
if(typeof module!=='undefined')module.exports={fixVersification,sim,lexAlign,verseMap,remapKeyed,TABLE};
})(typeof window!=='undefined'?window:globalThis);
