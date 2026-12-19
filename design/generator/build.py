import json,glob,os,sys,html
from units import U
CARDS={c['id']:c for c in (lambda d:d if isinstance(d,list) else d['cards'])(json.load(open(glob.glob('/tmp/claude-tool-results/*/*rn4h8t*')[0])))}
for _c in CARDS.values(): _c.setdefault('kw',None); _c.setdefault('aura',None)
KW=dict(guard='수호',ranged='원거리',seduce='유혹',heal='치유',shield='보호막',faith='신앙',mercenary='용병',sacrifice='희생',curse='저주',steal='영구 포섭',haste='신속',free='자유',duel='결투',valor='기백',turret='포탑')
KD=dict(valor='공격 + 현재 충성도',guard='적이 먼저 공격하는 대상',duel='마주 본 적에게 피해 ×2')
VAL={'seduce','heal','sacrifice','curse'}
TY=dict(unit='유닛',building='건물',spell='주문')
FA=dict(honor='명예',wealth='부',wisdom='현명함',wickedness='사악함')
def st(cid,lv,side='me'):
    s=CARDS[cid]['stats']; star=lv//3; m=lv*2**star
    r=dict(hp=s['hp']*m,atk=s['atk']*m,loy=s['loyalty']*m,spd=s['speed']*2**star)
    if side=='me': r['loy']*=2             # 발레리아 패시브
    else: r['atk']=round(r['atk']*1.2)     # 모르가나 패시브
    return r
def img(n,style,alt=''): return f'<img src="@@{n}@@" alt="{alt}" style="{style}">'
def box(x,y,w,h,inner='',st=''): return f'<div style="position: absolute; left: {x:g}px; top: {y:g}px; width: {w:g}px; height: {h:g}px; {st}">{inner}</div>'
def txt(x,y,w,t,size,color,st='',tag='div'): return f'<{tag} style="position: absolute; margin: 0; left: {x:g}px; top: {y:g}px; width: {w:g}px; font-size: {size:g}px; line-height: 1.25; color: {color}; {st}">{t}</{tag}>'
C='text-align: center; '; N='white-space: nowrap; '
OUT=lambda c,w=2:'text-shadow: '+', '.join(f'{a*w}px {b*w}px 0 {c}' for a in(-1,0,1) for b in(-1,0,1) if a or b)+f', 0 {w+2}px 4px rgba(0,0,0,.5); '
FULL='position: absolute; inset: 0; width: 100%; height: 100%; display: block; '
def stars(lv): return '★'*(lv//3)
def ktx(c): return ' · '.join(KW[k]+(f' {v}' if k in VAL else '') for k,v in (c['kw'] or {}).items() if k in KW)
def rule(c):
    if c['type']=='building' and c['aura']:
        a=c['aura']; n=dict(atk='공격',hp='체력',loyalty='충성도'); r=[]
        if 'atk' in a and a['atk']==a.get('hp'): r.append(f"공격·체력 +{a['atk']}%")
        else: r+= [f'{n[k]} +{a[k]}%' for k in n if k in a]
        return '인접 전열 '+', '.join(r)
    if c['type']=='spell': return c['text']
    return ''
def gemtx(n,x,y,s,v,fs=None):
    v=str(v); fs=fs or s*(.46 if len(v)<3 else .36)
    return box(x,y,s,s,img('gem_'+n,FULL)+f'<div style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: {fs:.0f}px; line-height: 1; color: #fff; {OUT("#2a0c14",2)}">{v}</div>')
def glow(c): return f'box-shadow: 0 0 0 5px {c}, 0 0 34px 8px {c}; '
# --- 보드 토큰 ---
def tokA(x,y,cid,lv,side,hl=''):
    c=CARDS[cid]; b=c['type']; tur=c['kw'] and 'turret' in c['kw']; s=st(cid,lv,side); clip='border-radius: 70px 70px 14px 14px; ' if b=='unit' else 'clip-path: polygon(0 38%, 14% 38%, 14% 20%, 28% 20%, 50% 0, 72% 20%, 86% 20%, 86% 38%, 100% 38%, 100% 100%, 0 100%); '
    h=(box(0,0,216,200,'','border-radius: 92px 92px 26px 26px; '+glow('#9CFF6E')) if hl else '')+img(cid,f'position: absolute; left: 18px; top: 18px; width: 180px; height: 152px; object-fit: cover; object-position: 50% 40%; {clip}',c['nameKo'])+img('A_t'+b,FULL+'filter: drop-shadow(0 8px 7px rgba(0,0,0,.55)); ')
    h+=txt(14,168,188,c['nameKo'],22,'#4A1B05',C+N)
    if b=='unit': h+=gemtx('spd',-10,-8,58,s['spd'])+gemtx('loy',168,-8,58,s['loy'])
    if b=='unit' or tur: h+=gemtx('atk',-12,106,66,s['atk'])+gemtx('hp',162,106,66,s['hp'])
    if tur: h+=gemtx('spd',-10,-8,58,s['spd'])
    h+=f'<div style="position: absolute; left: 50%; top: -10px; transform: translateX(-50%); padding: 2px 12px; border-radius: 16px; background: #4A1B05; color: #FFE27A; font-size: 22px; line-height: 1.25; white-space: nowrap">Lv{lv} {stars(lv)}</div>'
    return box(x,y,216,200,h)
def statrow(s,keys,t,fs,col,gap=''):
    return ''.join(f'<div style="display: flex; align-items: center; justify-content: center; gap: 3px; font-size: {fs}px; line-height: 1; font-weight: 700; color: {col}"><img src="@@ic_{k}_{t}@@" alt="" style="width: {fs*.92:.0f}px; height: {fs*.92:.0f}px">{s[k]}</div>' for k in keys)
def tokB(x,y,cid,lv,side,hl=''):
    c=CARDS[cid]; b=c['type']; tur=c['kw'] and 'turret' in c['kw']; s=st(cid,lv,side); ks=['atk','hp','loy','spd'] if b=='unit' else ['atk','hp','spd'] if tur else []
    h=img(cid,'position: absolute; left: 8px; top: 8px; width: 200px; height: 133px; object-fit: cover; object-position: 50% 62%; ',c['nameKo'])+box(8,84,200,57,'','background: linear-gradient(rgba(14,8,22,0), rgba(14,8,22,.92)); ')+img('B_t'+b,FULL)
    h+=txt(10,106,196,c['nameKo'],22,'#FBE7B5',C+N+'font-weight: 700; ')
    h+=box(8,148,200,50,statrow(s,ks,'L',24 if len(ks)==4 else 27,'#FFF6E0') if ks else '<div style="font-size: 22px; line-height: 1.15; color: #E9D6A6; grid-column: 1 / -1; align-self: center; text-align: center; white-space: nowrap">'+rule(c).replace('인접 전열 ','').replace(', ','<br>')+'</div>',f'display: grid; grid-template-columns: repeat({ {4:2,3:3,0:1}[len(ks)]}, minmax(0, 1fr)); ')
    h+=f'<div style="position: absolute; right: 12px; top: 12px; padding: 1px 8px; background: rgba(14,8,22,.86); color: #FFD56B; font-size: 21px; line-height: 1.3; white-space: nowrap">{lv} {stars(lv)}</div>'
    return box(x,y,216,206,h,'box-shadow: 0 10px 18px rgba(0,0,0,.6); '+(glow('#FFD56B') if hl else ''))
def tokC(x,y,cid,lv,side,hl=''):
    c=CARDS[cid]; b=c['type']; tur=c['kw'] and 'turret' in c['kw']; s=st(cid,lv,side); ks=['atk','hp','loy','spd'] if b=='unit' else ['atk','hp','spd'] if tur else []
    col={'unit':'#C23A3F','building':'#7A4AA8'}[b] if side=='me' else {'unit':'#6E3A96','building':'#4B2A74'}[b]
    sh={'unit':'16px','building':'0'}[b]
    h=f'<div style="position: absolute; inset: 0; border-radius: 14px; background: {col}; border: 4px solid #2B1620; box-sizing: border-box; box-shadow: inset 0 0 0 2px #F2D795"></div>'
    h+=img(cid,'position: absolute; left: 11px; top: 45px; width: 194px; height: 82px; object-fit: cover; object-position: 50% 46%; ',c['nameKo'])
    bar='background: #FBEFD0; border: 2px solid #2B1620; box-sizing: border-box; '
    h+=box(9,9,198,36,f'<span style="flex: 1; min-width: 0">{c["nameKo"]}</span><span style="color: #A3246A">{lv}{stars(lv)}</span>',bar+f'border-radius: {sh}; display: flex; align-items: center; padding: 0 9px; font-size: 20px; font-weight: 700; letter-spacing: -.5px; color: #2B1620; white-space: nowrap; ')
    h+=box(9,125,198,30,ktx(c) or '건물 · '+FA[c['princess']],bar+f'border-radius: {sh}; display: flex; align-items: center; justify-content: center; font-size: 18px; font-weight: 600; letter-spacing: -.5px; color: #2B1620; white-space: nowrap; ')
    h+=box(9,158,198,53,statrow(s,ks,'D',23 if len(ks)==4 else 27,'#2B1620') if ks else f'<div style="grid-column: 1 / -1; align-self: center; text-align: center; font-size: 20px; line-height: 1.2; font-weight: 700; color: #2B1620; white-space: nowrap">{rule(c).replace("인접 전열 ","").replace(", ","<br>")}</div>','background: #FFF6DF; border-radius: 5px; '+f'display: grid; grid-template-columns: repeat({ {4:2,3:3,0:1}[len(ks)]}, minmax(0, 1fr)); ')
    return box(x,y,216,220,h,'border-radius: 14px; box-shadow: 0 8px 14px rgba(60,20,30,.4); '+(glow('#FFB020') if hl else ''))
# --- 큰 카드 (500x700 기준, 배율 k) ---
def card(d,cid,w,lv=1,side='x',x=0,y=0,rot=0,hl='',flav=True):
    k=w/500; c=CARDS[cid]; t=c['type']; S=lambda v:v*k; s=st(cid,lv,side) if side=='me' else {a:c['stats'][b]*(lv*2**(lv//3) if a!='spd' else 2**(lv//3)) for a,b in(('hp','hp'),('atk','atk'),('loy','loyalty'),('spd','speed'))}
    nm=c['nameKo']; kw=ktx(c); ru=rule(c); fl=c['text'] if t!='spell' and flav else ''
    art=lambda l,t2,a,b,cl='':img(cid,f'position: absolute; left: {S(l):.1f}px; top: {S(t2):.1f}px; width: {S(a):.1f}px; height: {S(b):.1f}px; object-fit: cover; object-position: 50% 45%; {cl}',nm)
    tx=lambda l,t2,a,tt,sz,co,ss='':txt(S(l),S(t2),S(a),tt,S(sz),co,ss)
    fr=img(f'{d}_{t}',FULL)
    z=1 if flav else 1.2
    body=lambda kc,rc,fc,ks,fs:(f'<div style="font-size: {S(ks*z):.1f}px; font-weight: 700; color: {kc}">{kw}</div>' if kw else '')+''.join(f'<div style="font-size: {S(ks*.9*z):.1f}px; color: {rc}">{KD[q]}</div>' for q in (c['kw'] or {}) if q in KD)+(f'<div style="font-size: {S(ks*z):.1f}px; font-weight: 700; color: {rc}">{ru}</div>' if ru else '')+(f'<div style="font-size: {S(fs):.1f}px; color: {fc}; word-break: keep-all">{fl}</div>' if fl else '')
    if d=='A':
        h=art(54,30,392,400)+fr
        h+=tx(210,17,80,str(lv),30,'#FFE9A3',C)+tx(40,401,420,nm,40,'#fff',C+N+OUT('#2a0c14',max(1,S(3))))
        h+=box(S(60),S(496),S(380),S(132 if t!='unit' else 112),body('#8F1226','#4A1B05','#6B4423',31,26),C+'display: flex; flex-direction: column; justify-content: center; line-height: 1.22; word-break: keep-all; ')
        if t=='unit': h+=''.join(gemtx(n,S(xx),S(yy),S(zz),s[n]) for n,xx,yy,zz in(('atk',-12,592,118),('spd',142,618,88),('loy',268,618,88),('hp',394,592,118)))
        else: h+=tx(100,640,300,TY[t]+' · '+FA[c['princess']],25,'#FFE9A3',C)
    if d=='B':
        h=art(28,28,444,388)+fr
        h+=tx(20,440,460,nm,40,'#FFE3A0',C+N+'font-weight: 700; ')+tx(20,486,460,f'{TY[t]} · {FA[c["princess"]]} · Lv{lv}',25,'#D6C4EA',C+N)
        h+=box(S(40),S(520),S(420),S(84),body('#FF9CCB','#FBEFD6','#D8C9E6',25,21),C+'display: flex; flex-direction: column; justify-content: center; line-height: 1.2; word-break: keep-all; ')
        if t=='unit': h+=box(S(50),S(612),S(400),S(58),statrow(s,['atk','hp','loy','spd'],'L',round(S(38)),'#FFF6E0'),'display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); ')
        else: h+=tx(40,624,420,'후열 전용' if t=='building' else '즉시 효과',26,'#E9D6A6',C)
    if d=='C':
        h=art(42,100,416,286)+fr
        h+=box(S(50),S(28),S(400),S(64),f'<span>{nm}</span><span style="color: #A3246A; font-size: {S(30):.0f}px">Lv{lv}</span>',f'display: flex; align-items: center; justify-content: space-between; font-size: {S(38):.0f}px; font-weight: 700; color: #2B1620; white-space: nowrap; line-height: 1; ')
        h+=box(S(50),S(394),S(400),S(50),f'<span>{TY[t]} · {FA[c["princess"]]}</span><span>{kw.split(" · ")[0] if kw else ("후열" if t=="building" else "즉시")}</span>',f'display: flex; align-items: center; justify-content: space-between; font-size: {S(27):.0f}px; font-weight: 600; color: #2B1620; white-space: nowrap; line-height: 1; ')
        h+=box(S(50),S(456),S(400),S(146),body('#A3246A','#2B1620','#6A4A3A',31,27),'display: flex; flex-direction: column; justify-content: center; gap: %.0fpx; line-height: 1.22; word-break: keep-all; '%S(5))
        if t=='unit': h+=box(S(36),S(614),S(428),S(62),''.join(f'<div style="display: flex; align-items: center; justify-content: center; background: #FFF6DF; border: {max(2,S(3)):.0f}px solid #2B1620; border-radius: {S(12):.0f}px">{e}</div>' for e in [statrow(s,[q],'D',round(S(38)),'#2B1620') for q in('atk','hp','loy','spd')]),f'display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: {S(8):.0f}px; ')
        else: h+=tx(36,628,428,'스탯 없음' if t=='spell' else '공격 · 체력 오라',26,'#FFF6DF',C+'font-weight: 700; ')
    r=f'transform: rotate({rot}deg); ' if rot else ''
    return box(x,y,w,w*1.4,h,r+f'border-radius: {S(44 if d=="A" else 10 if d=="B" else 28):.0f}px; filter: drop-shadow(0 {max(6,S(16)):.0f}px {max(6,S(14)):.0f}px rgba(0,0,0,.5)); '+(glow(hl) if hl else ''))
# --- 상황: 8일차 발레리아 vs 모르가나 ---
EF=[('wickedness_01',3),('wickedness_06',4),('wickedness_02',3),('wickedness_05',3)]; EB=[None,('wickedness_03',3),None]
MF=[('honor_01',4),('honor_02',5),('honor_03',2),None]; MB=[('honor_07',2),None,('honor_04',2)]
HAND=['honor_06','honor_03','honor_05','honor_01']
FX=[72+i*240 for i in range(4)]; BX=[192+i*240 for i in range(3)]
def board(tok,ys):
    s=''
    for row,xs,y,side in((EB,BX,ys[0],'en'),(EF,FX,ys[1],'en'),(MF,FX,ys[2],'me'),(MB,BX,ys[3],'me')):
        for e,x in zip(row,xs):
            if e: s+=tok(x,y,e[0],e[1],side,'1' if e[0]=='honor_03' else '')
    return s
def hearts(n,tot,sz,gap,kind):
    r=''
    for i in range(tot):
        on=i<n
        r+=f'<img src="@@{"gem_hp" if kind=="A" else "ic_hp_"+("L" if kind=="B" else "D")}@@" alt="" style="width: {sz}px; height: {sz}px; {"" if on else "filter: grayscale(1) brightness(.5); opacity: .6; "}">'
    return f'<div role="img" aria-label="하트 {n}/{tot}" style="display: flex; gap: {gap}px">{r}</div>'
def A():
    s=img('A_bg',FULL)
    s+=img('wickedness_bust','position: absolute; left: 454px; top: 35px; width: 172px; height: 180px; object-fit: cover; object-position: 50% 50%; border-radius: 80px 80px 22px 22px; ','모르가나')
    s+=img('honor_bust','position: absolute; left: 454px; top: 1243px; width: 172px; height: 180px; object-fit: cover; object-position: 50% 50%; border-radius: 80px 80px 22px 22px; ','발레리아')
    s+=txt(40,50,370,'모르가나',46,'#FFE9A3',OUT('#2a0c14',3))+txt(40,108,380,'사악함 · 공격 +20%, 저주 1',28,'#FFF3DA',OUT('#2a0c14',2))
    s+=txt(670,50,370,'<span style="color: #FFE9A3">“너의 심장을 걸어 봐.”</span>' if 0 else '도전장',34,'#FFE9A3','text-align: right; '+OUT('#2a0c14',2))+txt(670,96,370,'카드 5장',30,'#FFF3DA','text-align: right; '+OUT('#2a0c14',2))
    s+=board(tokA,(262,474,776,988))
    s+=txt(84,702,360,'8일째 <span style="opacity: .75">/ 14일</span>',36,'#4A1B05',N)+txt(610,704,380,'3장 더 쓰면 전투!',33,'#4A1B05','text-align: right; '+N)
    s+=box(792,776,216,200,'<div style="font-size: 25px; line-height: 1.3; color: #CFF7EE; text-align: center">여기에<br>놓기</div>','display: flex; align-items: center; justify-content: center; ')
    s+=box(116,1262,300,80,hearts(6,7,40,2,'A'),'display: flex; align-items: center; ')+txt(122,1340,300,'발레리아 · 충성도 ×2',28,'#FFF3DA',N+OUT('#2a0c14',2))
    s+=box(682,1254,270,66,'<img src="@@ic_gold_L@@" alt="" style="width: 46px; height: 46px"><span>14</span><span style="font-size: 26px; color: #FFE9A3">+6/일</span>',f'display: flex; align-items: center; gap: 12px; font-size: 48px; line-height: 1; color: #fff; {OUT("#2a0c14",2)}')
    s+=f'<button style="position: absolute; left: 676px; top: 1330px; width: 250px; height: 66px; border: 0; border-radius: 33px; background: linear-gradient(#E88A3A, #B4541A); box-shadow: 0 6px 0 #6B2C0A, inset 0 3px 0 rgba(255,255,255,.45); font: inherit; font-size: 30px; color: #fff; {OUT("#6B2C0A",1)}">버리기 +1골드</button>'
    for i,(c,x,y,r) in enumerate(zip(HAND,(30,284,536,792),(1530,1500,1500,1530),(-5,-2,2,5))): s+=card('A',c,244,1,'me',x,y,r,flav=False,hl='#9CFF6E' if i==1 else '')
    return s
def B():
    s=img('B_bg',FULL)
    for n,x,y,r in(('wickedness_bust',104,92,72),('honor_bust',128,1256,82)): s+=img(n,f'position: absolute; left: {x-r}px; top: {y-r}px; width: {2*r}px; height: {2*r}px; object-fit: cover; object-position: 50% 50%; border-radius: 50%; ')
    s+=txt(212,38,400,'모르가나',46,'#FFE3A0','font-weight: 700; ')+txt(212,98,480,'사악함 · 공격 +20%, 저주 1',28,'#E6D8F2')
    s+=txt(720,38,310,'8 <span style="font-size: 30px; color: #CBB8DE">/ 14일</span>',54,'#FFE3A0','text-align: right; font-weight: 700; ')+txt(690,108,340,'대관식까지 6일',26,'#E6D8F2','text-align: right; ')
    s+=board(tokB,(200,418,700,918))
    s+=box(230,632,620,60,'카드를 3장 더 쓰면 전투가 시작됩니다','display: flex; align-items: center; justify-content: center; background: #1A1026; border: 2px solid #D2A556; box-sizing: border-box; font-size: 30px; color: #FFE3A0; white-space: nowrap; ')
    s+=txt(792,838,216,'비어 있음',24,'#CBB8DE',C)
    s+=txt(248,1182,420,'발레리아',44,'#FFE3A0','font-weight: 700; ')+txt(440,1196,300,'명예 · 충성도 ×2',27,'#E6D8F2',N)
    s+=box(248,1252,380,52,hearts(6,7,42,7,'B'),'display: flex; align-items: center; ')
    s+=box(800,1182,230,60,'<img src="@@ic_gold_L@@" alt="" style="width: 42px; height: 42px"><span>14</span><span style="font-size: 25px; font-weight: 400; color: #E6D8F2">+6/일</span>','display: flex; align-items: center; justify-content: flex-end; gap: 10px; font-size: 46px; font-weight: 700; line-height: 1; color: #FFE3A0; ')
    s+='<button style="position: absolute; left: 790px; top: 1254px; width: 240px; height: 64px; border: 2px solid #D2A556; background: #2A1A3C; box-shadow: inset 0 0 0 4px #1A1026, inset 0 0 0 5px #8A6A34; font: inherit; font-size: 27px; color: #FFE3A0">버리기 +1골드</button>'
    for i,c in enumerate(HAND): s+=card('B',c,248,1,'me',29+i*258,1410 if i!=1 else 1394,0,flav=False,hl='#FFD56B' if i==1 else '')
    s+=txt(60,1812,960,'<b style="color: #FFE3A0">결투의 검사</b> — 같은 카드 위에 놓으면 Lv3, 별 1개로 진화',28,'#F1E6FA',C)
    return s
def Cc():
    s=img('C_bg',FULL)
    s+=f'<div style="position: absolute; left: 110px; top: 40px; width: 112px; height: 112px; border-radius: 16px; overflow: hidden; background: #6E2FA5; border: 5px solid #2B1620; box-sizing: border-box">{img("wickedness_bust","width: 100%; height: 100%; object-fit: cover; object-position: 50% 50%; display: block; ","모르가나")}</div>'
    s+=txt(240,42,440,'모르가나',42,'#3B1446','font-weight: 700; ')+txt(240,100,460,'사악함 · 공격 +20%, 저주 1',26,'#3B1446','font-weight: 600; ')
    s+=txt(690,42,280,'8 <span style="font-size: 28px">/ 14일</span>',46,'#3B1446','text-align: right; font-weight: 700; ')+txt(690,102,280,'대관식까지 6일',25,'#3B1446','text-align: right; font-weight: 600; ')
    s+=board(tokC,(166,398,690,922))
    s+=box(230,628,620,52,'카드를 3장 더 쓰면 전투 시작','display: flex; align-items: center; justify-content: center; background: #7B2340; border: 3px solid #F2D795; border-radius: 26px; box-sizing: border-box; box-shadow: 0 0 0 4px #2B1620; font-size: 29px; font-weight: 700; color: #FFF6DF; ')
    s+=txt(792,786,216,'빈 전열',25,'#7B4A2A',C+'font-weight: 600; ')
    s+=f'<div style="position: absolute; left: 44px; top: 1166px; width: 120px; height: 120px; border-radius: 16px; overflow: hidden; background: #D9443F; border: 5px solid #2B1620; box-sizing: border-box">{img("honor_bust","width: 100%; height: 100%; object-fit: cover; object-position: 50% 50%; display: block; ","발레리아")}</div>'
    s+=txt(184,1164,240,'발레리아',40,'#5A1424','font-weight: 700; ')+txt(360,1176,300,'명예 · 충성도 ×2',26,'#5A1424',N+'font-weight: 600; ')
    s+=box(184,1226,380,52,hearts(6,7,42,7,'C'),'display: flex; align-items: center; ')
    s+=box(640,1170,180,110,'<img src="@@ic_gold_D@@" alt="" style="width: 42px; height: 42px"><span>14</span><span style="font-size: 24px">+6/일</span>','display: flex; align-items: center; gap: 8px; font-size: 44px; font-weight: 700; line-height: 1; color: #5A3A00; white-space: nowrap; ')
    s+='<button style="position: absolute; left: 838px; top: 1190px; width: 200px; height: 72px; border: 4px solid #2B1620; border-radius: 14px; background: #FBEFD0; font: inherit; font-weight: 700; font-size: 25px; color: #7B2340">버리기 +1골드</button>'
    for i,c in enumerate(HAND): s+=card('C',c,242,1,'me',46+i*249,1326,0,flav=False,hl='#FFB020' if i==1 else '')
    s+=box(60,1694,960,160,'<div style="font-size: 32px; font-weight: 700; color: #7B2340">결투의 검사 · 유닛 · 명예</div><div style="font-size: 27px; color: #2B1620; font-weight: 600">결투: 전열에서 마주 본 적에게 피해 ×2</div><div style="font-size: 27px; color: #2B1620">같은 카드 위에 놓으면 Lv3, 별 1개로 진화</div>','display: flex; flex-direction: column; justify-content: center; gap: 5px; padding: 0 30px; box-sizing: border-box; background: #FFF6DF; border: 4px solid #2B1620; border-radius: 14px; ')
    return s
PR=[('wealth','아우렐리아','부','금화와 진주, 넓은 종 모양'),('honor','발레리아','명예','군복과 방패, 네모난 어깨'),('beauty','로잘린','아름다움','장미와 부채, S자 곡선'),('holiness','셀레스트','성스러움','후광과 베일, 삼각형'),('wisdom','미네르바','현명함','고깔 후드와 책, 달걀형'),('wickedness','모르가나','사악함','가시 깃과 왕관, 뾰족한 선'),('freedom','리베르타','자유(임시)','깃털과 리본, 뛰는 동작'),('midnight','자정의 여왕','보스','시계 왕관, 가장 큰 덩치')]
PC=dict(wealth='#F4D9A8',honor='#F6BDB5',beauty='#FFD3E2',holiness='#8FA9E8',wisdom='#D3CBF5',wickedness='#E0BFF2',freedom='#C2F1E5',midnight='#AFC0EE')
def line():
    s=txt(70,48,1460,'공주 7명과 자정의 여왕',64,'#2B1640','',tag='h1')+txt(70,132,1460,'외곽선 없음 · 둥근 도형 · 그림자 1단. 실루엣만으로 구분되게 설계',30,'#4A3560')
    g=''
    for i,(k,n,t,d) in enumerate(PR):
        g+=f'<div style="position: relative; height: 640px; border-radius: 32px; background: {PC[k]}; overflow: hidden">{img(k,"position: absolute; left: 10px; top: 14px; width: 330px; height: 495px; object-fit: contain; ",n)}<div style="position: absolute; left: 0; right: 0; bottom: 0; padding: 14px 10px 18px; background: #2B1640; text-align: center"><div style="font-size: 34px; line-height: 1.2; color: #fff">{n} <span style="font-size: 26px; color: #FFD56B">{t}</span></div><div style="font-size: 23px; line-height: 1.35; color: #E6DAF5">{d}</div></div></div>'
    s+=box(70,200,1460,1304,g,'display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 24px 20px; ')
    s+=txt(70,1534,600,'실루엣 테스트',34,'#2B1640')
    s+=box(70,1584,1460,236,''.join(img(k,'width: 154px; height: 231px; object-fit: contain; filter: brightness(0); opacity: .88; ') for k,*_ in PR),'display: flex; justify-content: space-between; ')
    return s
def sheet():
    s=txt(70,44,1500,'카드 프레임 · 유닛 / 건물 / 주문',60,'#FFF3DA','',tag='h1')+txt(70,124,1500,'창 모양으로 종류를 구분: 유닛은 아치, 건물은 지붕, 주문은 원형 계열',29,'#E6D8F2')
    for r,(d,t,f) in enumerate((('A','A 태엽 장난감 상자','Jua'),('B','B 자정의 알현실','Gowun Batang'),('C','C 운명의 서','Hahmlet'))):
        y=196+r*640
        s+=txt(70,y+230,215,t,38,'#FFE3A0',f"font-family: '{f}', sans-serif; font-weight: 700; word-break: keep-all; ")
        s+=box(0,y,1600,690,''.join(card(d,c,400,1,'x',300+i*430,0,0) for i,c in enumerate(('honor_02','wealth_03','wisdom_02'))).replace('',''),f"font-family: '{f}', 'Gowun Batang', sans-serif; ")
    return s
def title():
    s=img('A_wood',FULL)+box(160,46,760,200,img('A_sign',FULL)+txt(0,60,760,'세븐 프린세스 매치',66,'#FFE9A3',C+N+OUT('#2a0c14',3),tag='h1'))
    s+=box(90,820,900,300,img('A_stage',FULL))
    s+=img('honor','position: absolute; left: 275px; top: 258px; width: 530px; height: 795px; object-fit: contain; filter: drop-shadow(0 14px 8px rgba(0,0,0,.45)); ','발레리아')
    s+=txt(140,1112,800,'명예의 공주 발레리아',56,'#FFE9A3',C+N+OUT('#2a0c14',3))+txt(140,1188,800,'아군 충성도 ×2',36,'#fff',C+OUT('#2a0c14',2))
    ks=[p for p in PR if p[0]!='midnight']; bgc=dict(wealth='#8E5CC0',honor='#D9443F',beauty='#FF9DBE',holiness='#8FB0F5',wisdom='#8F7BE8',wickedness='#8E4CC8',freedom='#4CC4AB')
    for i,(k,n,t,_) in enumerate(ks):
        x=(72+i*240) if i<4 else 192+(i-4)*240; y=1262 if i<4 else 1490; sel=k=='honor'
        s+=box(x,y,216,200,(box(0,0,216,200,'','border-radius: 92px 92px 26px 26px; '+glow('#9CFF6E')) if sel else '')+f'<div style="position: absolute; left: 18px; top: 18px; width: 180px; height: 152px; border-radius: 70px 70px 14px 14px; background: {bgc[k]}; overflow: hidden">{img(k+"_bust","width: 100%; height: 100%; object-fit: cover; object-position: 50% 50%; display: block; ",n)}</div>'+img('A_tunit',FULL+'filter: drop-shadow(0 8px 7px rgba(0,0,0,.55)); ')+txt(10,168,196,t,23,'#4A1B05',C+N))
    s+=f'<button style="position: absolute; left: 260px; top: 1738px; width: 560px; height: 140px; border: 0; background: none; padding: 0; font: inherit">{img("A_btn",FULL)}<span style="position: absolute; left: 0; right: 0; top: 34px; font-size: 50px; line-height: 1.2; color: #fff; {OUT("#0f4a27",3)}">운명 시작</span></button>'
    return s
BO=[('Main','캐릭터 라인업',1600,1860,line,'Jua','#F3ECFB',0,0),('BattleA','준비 화면 A · 태엽 장난감 상자',1080,1920,A,'Jua','#3A1526',0,2500),('BattleB','준비 화면 B · 자정의 알현실',1080,1920,B,'Gowun Batang','#150D1F',1160,2500),('BattleC','준비 화면 C · 운명의 서',1080,1920,Cc,'Hahmlet','#F4E6C8',2320,2500),('CardFrames','카드 프레임 3종',1600,2130,sheet,'Jua','#2A1A3C',1680,0),('Title','공주 선택 화면 (A안 기준)',1080,1920,title,'Jua','#3A1A0E',3360,0)]
GF='https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&amp;family=Hahmlet:wght@400;600;700&amp;family=Jua&amp;display=swap'
def page(name,ttl,w,h,fn,font,bgc,local,urls):
    b=fn()
    import re
    def u(m):
        n=m[1]; p=next(f'art/{n}.{e}' for e in('svg','png','jpg') if os.path.exists(f'art/{n}.{e}'))
        USED.add(p); return f'/home/claude/concept/{p}' if local else urls.get(p,'MISSING')
    b=re.sub('@@(.+?)@@',u,b)
    root=f"<div style=\"position: relative; width: {w}px; height: {h}px; overflow: hidden; background: {bgc}; font-family: '{font}', 'Gowun Batang', sans-serif\">\n{b}\n</div>"
    if local:
        L=''.join(f'<link rel="stylesheet" href="/home/claude/concept/fonts/node_modules/@fontsource/{f}.css">' for f in('jua/index','gowun-batang/400','gowun-batang/700','hahmlet/400','hahmlet/600','hahmlet/700'))
        return f'<!doctype html><meta charset="utf-8">{L}<body style="margin:0">{root}'
    return f'''<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<title>{ttl}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="{GF}">
<style>
body{{margin:0}}
a{{color:#7B2340}}a:hover{{color:#A3246A}}
</style>
</helmet>
{root}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>
'''
USED=set()
if __name__=='__main__':
    local=sys.argv[1]=='local'; urls=json.load(open('urls.json')) if not local else {}
    for n,t,w,h,f,fo,bg,x,y in BO:
        open(f'local_{n}.html' if local else f'root/project/{n}.dc.html','w').write(page(n,t,w,h,f,fo,bg,local,urls))
    json.dump(sorted(USED),open('used.json','w'))
    if not local:
        import datetime; now=datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
        json.dump({"v":3,"createdOnFiles":{"v":1,"at":now},"title":"7PM 콘셉트 아트 시안 v1","launch":{"view":"canvas"},"pages":[],"boards":{f'{n}.dc.html':{"x":x,"y":(y if y else 0),"w":w,"h":h,"title":t} for n,t,w,h,f,fo,bg,x,y in BO},"order":[b[0]+'.dc.html' for b in BO],"notes":{},"designSystems":[]},open('root/project/canvas.json','w'),ensure_ascii=False,indent=1)
