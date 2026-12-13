import json,re
bk=json.load(open('/mnt/user-data/uploads/Claude/Backups/Ad fontes/adfontes-private-backup-2026-12-10-full.json'))['data']
E=json.load(open('bti_epub2.json'))
NT=['Matt','Mark','Luke','John','Acts','Jas','1Pet','2Pet','1John','2John','3John','Jude','Rom','1Cor','2Cor','Gal','Eph','Phil','Col','1Thess','2Thess','1Tim','2Tim','Titus','Phlm','Heb','Rev']
N=lambda s:re.sub(r'[^\w]','',str(s).lower().replace('ё','е'))
def close(a,b):
    a,b=N(a),N(b);k=min(25,len(a),len(b))
    return k>0 and (a[:k]==b[:k] or a[-k:]==b[-k:])
P={}
for b in NT:
    cur=json.loads(bk['tr/BTI/'+b]);ev=E[b]['v']
    for c in sorted({int(k.split(':')[0]) for k in ev}):
        cc=cur.get(str(c),{});vs=sorted(int(k.split(':')[1]) for k in ev if k.startswith(f'{c}:'))
        m=next((v for v in vs if str(cc.get(str(v),'')).strip() and close(cc[str(v)],ev[f'{c}:{v}'])),None)
        if m in (None,1):continue
        p=P.setdefault(b,{'tr':{},'nt':{},'hs':{},'hdel':[],'ch':[]});p['ch'].append([c,m])
        for v in range(1,m):
            k=f'{c}:{v}'
            p['tr'][k]=ev.get(k,'')
            p['nt'][k]=E[b]['n'].get(k,[])
        for k,h in E[b]['h'].items():
            cc_,vv=map(int,k.split(':'))
            if cc_==c and vv<=m:p['hs'][k]=h
# Иоанн 8:1 — в epub заголовок слит со стихом
P.setdefault('John',{'tr':{},'nt':{},'hs':{},'hdel':[],'ch':[]})
P['John']['tr']['8:1']='Иисус же отправился на Масличную гору.';P['John']['ch'].append([8,2]);P['John']['hs']['8:1']=['«Не осуждаю и Я тебя…»']
json.dump(P,open('patch.json','w'),ensure_ascii=False)
print(sum(len(p['tr']) for p in P.values()),len(json.dumps(P,ensure_ascii=False).encode()))
print(P['Mark']);print(P['John']['tr'].get('8:1'),E['John']['v'].get('8:1'),E['John']['h'].get('8:1'),E['John']['h'].get('7:53'))
