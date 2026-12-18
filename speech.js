/* Озвучка и условная транскрипция слов оригинала (кириллицей) */
'use strict';
const Speech=(()=>{
  const GR={α:'а',β:'б',γ:'г',δ:'д',ε:'э',ζ:'дз',η:'э',θ:'т',ι:'и',κ:'к',λ:'л',μ:'м',ν:'н',ξ:'кс',ο:'о',π:'п',ρ:'р',σ:'с',ς:'с',τ:'т',υ:'ю',φ:'ф',χ:'х',ψ:'пс',ω:'о'};
  const GRV=new Set('αεηιουω'.split(''));
  function grc(str){
    const s=str.normalize('NFD').toLowerCase();
    const L=[];                                   // [{c,rough,diaer}]
    for(const ch of s){
      if(/\p{L}/u.test(ch)&&!/\p{M}/u.test(ch))L.push({c:ch,rough:false,dia:false});
      else if(L.length){if(ch==='̔')L[L.length-1].rough=true;if(ch==='̈')L[L.length-1].dia=true}
    }
    let out='';
    for(let i=0;i<L.length;i++){
      const a=L[i],b=L[i+1],p=a.c+(b?b.c:'');
      const initial=i===0;
      const asp=(a.rough&&GRV.has(a.c)&&(initial||(i>0&&L[i-1].c==='ρ')))?'х':'';
      if(b&&!b.dia){
        const d={αι:'ай',ει:'эй',οι:'ой',υι:'юй',ου:'у',αυ:'ау',ευ:'эу',ηυ:'эу',γγ:'нг',γκ:'нк',γξ:'нкс',γχ:'нх'}[p];
        if(d){out+=asp+d;i++;continue}
      }
      if(a.c==='ρ'&&a.rough&&initial){out+='рх';continue}
      out+=asp+(GR[a.c]||'');
    }
    return out;
  }
  const HC={'א':'','ב':['в','б'],'ג':'г','ד':'д','ה':'х','ו':'в','ז':'з','ח':'х','ט':'т','י':'й','כ':['х','к'],'ך':'х','ל':'л','מ':'м','ם':'м','נ':'н','ן':'н','ס':'с','ע':'','פ':['ф','п'],'ף':'ф','צ':'ц','ץ':'ц','ק':'к','ר':'р','ש':'ш','ת':'т'};
  const HV={'ֱ':'э','ֲ':'а','ֳ':'о','ִ':'и','ֵ':'э','ֶ':'э','ַ':'а','ָ':'а','ֹ':'о','ֺ':'о','ֻ':'у'};
  function heb(str){
    const s=str.replace(/[֑-ֽֿ֯׀׃-ׇ]/g,'');
    const parts=s.split(/־/);
    return parts.map(w=>{
      const U=[];const re=/([א-ת])([ְ-ּׁׂ]*)/g;let m;
      while((m=re.exec(w)))U.push({c:m[1],m:m[2]});
      let out='',pv='';
      U.forEach((u,i)=>{
        const dag=u.m.includes('ּ'),vow=[...u.m].find(x=>HV[x]||x==='ְ')||'';
        const last=i===U.length-1;
        if(u.c==='י'&&!vow&&'ִֵֶ'.includes(pv||'x')&&pv){pv='';return}
        if(u.c==='ו'&&vow==='ֹ'){out+='о';pv=vow;return}
        if(u.c==='ו'&&!vow&&dag){out+='у';pv='';return}
        if(u.c==='ה'&&last&&!vow&&!dag&&pv){pv='';return}
        let c=HC[u.c];if(Array.isArray(c))c=dag?c[1]:c[0];
        if(u.c==='ש')c=u.m.includes('ׂ')?'с':'ш';
        let v=vow==='ְ'?(i===0?'э':''):(HV[vow]||'');
        if((u.c==='ח'||u.c==='ע'||(u.c==='ה'&&last))&&last&&vow==='ַ'){out+=v+c;pv=vow;return}   // патах-furtive
        out+=c+v;pv=vow;
      });
      return out;
    }).join('-');
  }
  const tr=(txt,isH)=>isH?heb(txt):grc(txt);
  /* политоника -> монотоника: ударение оставляем (голосу так проще поставить его правильно), придыхания и йоту подписную убираем */
  const stripGrc=t=>t.normalize('NFD').replace(/[\u0300\u0342]/g,'\u0301').replace(/[\u0313\u0314\u0345\u0343]/g,'').normalize('NFC');
  /* иврит: огласовки и дагеш оставляем, знаки кантилляции, метег и пасек убираем */
  const keepNiqqud=t=>t.replace(/[\u0591-\u05AF\u05BD\u05C0\u05C3\u05C6]/g,'').replace(/\u05BE/g,' ');
  let VS=[];const loadV=()=>{try{VS=speechSynthesis.getVoices()||[]}catch(e){VS=[]}};
  if('speechSynthesis' in window){loadV();try{speechSynthesis.addEventListener('voiceschanged',loadV)}catch(e){speechSynthesis.onvoiceschanged=loadV}}
  const stripHeb=t=>t.replace(/[֑-ֽֿ֯׀׃-ׇ]/g,'');
  function pick(lang){if(!VS.length)loadV();const vs=VS.filter(v=>v.lang.toLowerCase().replace('_','-').startsWith(lang)||(lang==='he'&&/^iw/i.test(v.lang)));return vs.find(v=>/premium|enhanced|natural/i.test(v.name))||vs.find(v=>v.localService)||vs[0]||null}
  /* записанные слова: <AUDIO>/<heb|grc>/<id>.m4a, id = первые 12 знаков sha1 от нормализованного слова.
     Правила те же, что в tools/audio/norm.py. Пока записей нет, AUDIO в config.js пустой и сюда ничего не доходит. */
  const AB=((window.SCRIPT_CFG||{}).audio||'').replace(/\/$/,'');
  const normW=(t,isH)=>(isH?t.normalize('NFC').replace(/[\u0591-\u05AF\u05BD\u05BE\u05BF\u05C0\u05C3-\u05C5\u05F3\u05F4]/g,''):t.normalize('NFC').replace(/[·;·.,;:!?()\[\]{}"'«»<>*†‡—–\-‹›·]/g,'').replace(/\u0345/g,'')).normalize('NFC').trim();
  function sha1(s){const b=[...new TextEncoder().encode(s)],n=b.length;b.push(128);while(b.length%64!==56)b.push(0);const bl=n*8;for(let i=7;i>=0;i--)b.push(Math.floor(bl/2**(i*8))&255);
    let h=[0x67452301,0xEFCDAB89,0x98BADCFE,0x10325476,0xC3D2E1F0];const rl=(x,k)=>(x<<k|x>>>32-k)>>>0;
    for(let o=0;o<b.length;o+=64){const w=[];for(let i=0;i<80;i++)w[i]=i<16?(b[o+i*4]<<24|b[o+i*4+1]<<16|b[o+i*4+2]<<8|b[o+i*4+3])>>>0:rl(w[i-3]^w[i-8]^w[i-14]^w[i-16],1);
      let[a,c,d,e,f]=h;for(let i=0;i<80;i++){const[g,k]=i<20?[c&d|~c&e,0x5A827999]:i<40?[c^d^e,0x6ED9EBA1]:i<60?[c&d|c&e|d&e,0x8F1BBCDC]:[c^d^e,0xCA62C1D6];const t=(rl(a,5)+(g>>>0)+f+k+w[i])%4294967296;f=e;e=d;d=rl(c,30);c=a;a=t}
      h=[a,c,d,e,f].map((x,i)=>(x+h[i])%4294967296)}
    return h.map(x=>x.toString(16).padStart(8,'0')).join('')}
  const wid=(t,isH)=>sha1(normW(t,isH)).slice(0,12);
  let AU=null;
  /* один проигрыватель на всё приложение: iOS разрешает звук только прямо из касания, поэтому src и play() — без ожиданий */
  function rec(text,isH,fallback){AU=AU||new Audio();let once=false;const no=()=>{if(once)return;once=true;fallback()};
    AU.onerror=no;AU.src=`${AB}/${isH?'heb':'grc'}/${wid(text,isH)}.m4a`;const p=AU.play();if(p)p.catch(e=>{if(e&&e.name!=='AbortError')no()})}
  /** mode: 'native' — голос греческого/иврита; 'tr' — транскрипция русским голосом */
  function say(text,isH,mode){
    if(AB&&mode!=='t'&&mode!=='tr'){rec(text,isH,()=>synth(text,isH,mode));return{ok:true}}
    return synth(text,isH,mode)}
  function synth(text,isH,mode){
    if(!('speechSynthesis' in window))return{ok:false,why:'Браузер не поддерживает озвучку.'};
    speechSynthesis.cancel();
    let phrase,lang,why='';
    if(mode==='t')mode='tr';
    if(mode==='tr'){phrase=tr(text,isH).replace(/-/g,' ');lang='ru'}
    else{phrase=isH?keepNiqqud(text):stripGrc(text);lang=isH?'he':'el'}
    const v=pick(lang);
    if(!v&&mode!=='tr')why=`На этом устройстве нет голоса для ${isH?'иврита':'греческого'}. iPhone/iPad: Настройки → Универсальный доступ → Устно → Голоса → ${isH?'Иврит (Carmit)':'Греческий (Melina)'}. Пока можно нажать «Как читается».`;
    if(!v&&mode!=='tr'&&VS.length)return{ok:false,why};
    const u=new SpeechSynthesisUtterance(phrase);if(v){u.voice=v;u.lang=v.lang}else u.lang=mode==='tr'?'ru-RU':isH?'he-IL':'el-GR';u.rate=mode==='tr'?.75:.8;
    try{speechSynthesis.resume()}catch(e){}speechSynthesis.speak(u);return{ok:true};
  }
  return{tr,say,wid};
})();
