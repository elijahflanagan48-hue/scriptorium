import json,re,html
d=json.load(open('bti.json'))
OT=['Gen','Exod','Lev','Num','Deut','Josh','Judg','Ruth','1Sam','2Sam','1Kgs','2Kgs','1Chr','2Chr','Ezra','Neh','Esth','Job','Ps','Prov','Eccl','Song','Isa','Jer','Lam','Ezek','Dan','Hos','Joel','Amos','Obad','Jonah','Mic','Nah','Hab','Zeph','Hag','Zech','Mal']
NT=['Matt','Mark','Luke','John','Acts','Jas','1Pet','2Pet','1John','2John','3John','Jude','Rom','1Cor','2Cor','Gal','Eph','Phil','Col','1Thess','2Thess','1Tim','2Tim','Titus','Phlm','Heb','Rev']
NOTES={}
for T in d['testaments']:
    on=False
    for s in T['sections']:
        if s['title']=='notes':on=True;continue
        if not on:continue
        x=s.get('content_xhtml','')
        for nid,body in re.findall(r'id="n(\d+)"(.*?)(?=id="n\d+"|$)',x,flags=re.S):
            ps=re.findall(r'<html:p>(.*?)</html:p>',body,flags=re.S)
            t=re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>','',' '.join(ps)))).strip()
            NOTES[(T['id'],nid)]=t
def clean(h):
    h=re.sub(r'<html:a [^>]*>\[(\d+)\]</html:a>(?:\s*<html:sup>(?:\s|<[^>]+>)*([^\d<\s]{1,2})(?:\s|<[^>]+>)*</html:sup>)?',lambda m:f'⟦{m.group(1)}|{m.group(2) or ""}⟧',h)
    h=re.sub(r'<html:sup>(?:\s|<[^>]+>)*[^\d<\s]{1,2}(?:\s|<[^>]+>)*</html:sup>','',h)
    h=re.sub(r'<[^>]+>','',h);h=html.unescape(h)
    return re.sub(r'\s+',' ',h).strip()
V={};H={}
for T,names in ((d['testaments'][0],OT),(d['testaments'][1],NT)):
    S=T['sections'];bi=-1;prev=None;book=None;ch=0;started=False;pend=[];last=None
    for s in S:
        t=s['title']
        if t=='notes':break
        if t in ('Cover','Title','Annotation','Ветхий завет','Предисловие','Пояснения, условные знаки и сокращения'):continue
        if t and not t.startswith('Глава') and t!=prev:
            bi+=1;book=names[bi];prev=t;ch=0;started=False;pend=[];last=None
        m=re.match(r'Глава (\d+)',t)
        if m:ch=int(m.group(1));started=True;last=None
        x=s.get('content_xhtml','')
        for cls,inner in re.findall(r'<html:p( class="[^"]*")?>(.*?)</html:p>',x,flags=re.S):
            cls=cls or ''
            if 'subtitle' in cls:
                if started or re.search(r'<html:strong>\d+',x):pend.append(clean(inner))
                continue
            if re.fullmatch(r'\s*<html:em>[^<]*</html:em>\s*',inner) :
                if started:pend.append(clean(inner))
                continue
            has=re.search(r'<html:strong>\d+</html:strong>|<html:sup>\d+',inner)
            if not started and not has:continue
            parts=re.split(r'(<html:strong>\d+</html:strong>|<html:sup>\d+(?:\s*[–-]\s*\d+)?</html:sup>)',inner)
            cur=None
            for part in parts:
                mm=re.fullmatch(r'<html:(strong|sup)>(\d+)(?:\s*[–-]\s*\d+)?</html:\1>',part)
                if mm:
                    n=int(mm.group(2))
                    if mm.group(1)=='strong':ch=n;started=True;cur=(ch,1)
                    else:
                        if ch==0:ch=1;started=True
                        cur=(ch,n)
                    continue
                txt=clean(part)
                if not txt or txt=='⟦':continue
                if cur is None and started and re.match(r'^\d+\s',txt):cur=(ch,int(txt.split()[0]));txt=txt.split(' ',1)[1]
                if cur is None:
                    if started and 'drop' in cls and (ch,1) not in V.get(book,{}):cur=(ch,1)
                    elif started and last:cur=last
                    else:continue
                if pend and cur not in V.get(book,{}):H.setdefault(book,{})[cur]=pend;pend=[]
                V.setdefault(book,{});V[book][cur]=(V[book].get(cur,'')+' '+txt).strip();last=cur
# разобрать сноски
out={}
for b,vs in V.items():
    tid='OT' if b in OT else 'NT';ob={'v':{},'n':{},'h':{}}
    for (c,v),t in vs.items():
        t=re.sub(r'\s+([,.;:!?»)])',r'\1',t);t=re.sub(r'\s+(⟦)',r'\1',t)
        words=t.split();notes=[];clean_w=[]
        for i,w in enumerate(words):
            for m in re.finditer(r'⟦(\d+)\|([^⟧]*)⟧',w):
                lab=m.group(2);nt=NOTES.get((tid,m.group(1)),'')
                nt=re.sub(r'^([а-яa-z]\s+)?\d+:\d+(?:[–-]\d+)?\s+','',nt)
                if nt:notes.append([max(0,len(clean_w)-(0 if re.sub(r'⟦[^⟧]*⟧','',w) else 1)),lab,(lab+' '+nt) if lab else nt])
            w2=re.sub(r'⟦[^⟧]*⟧','',w)
            if w2:clean_w.append(w2)
        s=' '.join(clean_w)
        ob['v'][f'{c}:{v}']=s
        if notes:ob['n'][f'{c}:{v}']=notes
    for (c,v),hs in H.get(b,{}).items():ob['h'][f'{c}:{v}']=hs
    out[b]=ob
json.dump(out,open('bti_epub2.json','w'),ensure_ascii=False)
print(len(NOTES),sum(len(o['v']) for o in out.values()))
o=out['Mark'];print({k:o['v'][k][:50] for k in ['3:1','3:7','3:9']},{k:v for k,v in o['h'].items() if k.startswith('3:')},o['n'].get('3:7'))
o=out['1Cor'];print(o['n'].get('1:1'),o['n'].get('1:2'),{k:v for k,v in o['h'].items() if k.startswith('2:')})
