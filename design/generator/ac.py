import json,sys
import build as b
from build import *
# ---------- 아이콘 (24x24, W=흰 글리프)
S1='fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"'
F1='fill="#fff"'
G=dict(
guard=f'<path {F1} d="M12 3l7 2.600v5.400c0 4.600-3 8-7 10c-4-2-7-5.400-7-10V5.600z"/>',
ranged=f'<path {S1} d="M8 3.500q10 8.500 0 17M8 3.500L5.500 12L8 20.500M3.500 12H20M16.500 8.500L20 12L16.500 15.500"/>',
seduce=f'<path {F1} d="M2.500 11.500q4.500-5.500 7-5.500q1.500 0 2.500 1.300q1-1.300 2.500-1.300q2.500 0 7 5.500q-4 7-9.500 7t-9.500-7z"/><path d="M4.500 11.700q4 .2 7.500 .9q3.500-.7 7.500-.9" fill="none" stroke="@" stroke-width="1.500"/>',
heal=f'<path {F1} d="M9.500 4h5v5.500H20v5h-5.500V20h-5v-5.500H4v-5h5.500z"/>',
shield=f'<circle cx="12" cy="12" r="8.300" {S1}/><path {S1} d="M8 11a4.500 4.500 0 0 1 4-3.600"/><circle cx="15.300" cy="15" r="1.300" {F1}/>',
faith=f'<circle cx="12" cy="12" r="4.200" {F1}/><path {S1} d="M12 2.800v2.400M12 18.800v2.400M2.800 12h2.400M18.800 12h2.400M5.500 5.500l1.700 1.700M16.800 16.800l1.700 1.700M18.500 5.500l-1.700 1.700M7.200 16.800l-1.700 1.700"/>',
mercenary=f'<path {F1} d="M8.500 3.500h7l-1.600 3.600q5.600 3.400 5.600 8.400q0 5-5.500 5h-4q-5.500 0-5.500-5q0-5 5.600-8.400z"/><path d="M12 10.500l3.300 3.600l-3.300 3.600l-3.300-3.600z" fill="@"/>',
sacrifice=f'<path {F1} d="M12.500 2.500q6.500 6 6.500 11.500a7 7 0 0 1-14 0q0-3.500 3-6q.3 2.300 1.800 2.800q-.6-4.600 2.700-8.300z"/><path d="M12 13q3 2.600 3 4.300a3 3 0 0 1-6 0q0-1.700 3-4.300z" fill="@"/>',
curse=f'<path {F1} d="M12 3a8 8 0 0 0-8 8q0 3.600 3 5.400V20h10v-3.600q3-1.800 3-5.400a8 8 0 0 0-8-8z"/><circle cx="8.800" cy="11.500" r="2.100" fill="@"/><circle cx="15.200" cy="11.500" r="2.100" fill="@"/><path d="M10.300 17v3M13.700 17v3" stroke="@" stroke-width="1.400"/>',
steal=f'<path d="M6.500 4v8a5.500 5.500 0 0 0 11 0V4" fill="none" stroke="#fff" stroke-width="4.600"/><path d="M4 8h5M15 8h5" stroke="@" stroke-width="1.500"/>',
haste=f'<path d="M5 5l6.500 7L5 19M12.500 5l6.500 7l-6.500 7" fill="none" stroke="#fff" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"/>',
free=f'<path {F1} d="M20 3.500q-11 .5-13.500 8.500q-.8 2.700-.3 5q6 .6 9-2.600l-3-.3l4.600-1.600q1.200-1.800 1.600-3.600l-2.600 0l3.200-1.700q.8-2 1-3.700z"/><path {S1} d="M4 21Q6.500 14 13 9" style="stroke:@;stroke-width:1.300"/><path {S1} d="M3.800 21l2.400-4"/>',
duel=f'<path {S1} stroke-width="2.600" d="M4 4l12 12M20 4L8 16M13.500 18.500l5-5M10.500 18.500l-5-5M16.500 16.500l3.500 3.500M7.500 16.500L4 20"/>',
valor=f'<path {S1} d="M6 3v18"/><path {F1} d="M7 4h13l-3.500 4.500L20 13H7z"/>',
turret=f'<path {F1} d="M3.500 10.500L15 4.500l3.300 6L7.500 16.500z"/><circle cx="8" cy="17" r="3.600" {F1}/><circle cx="8" cy="17" r="1.300" fill="@"/><circle cx="20.300" cy="5" r="1.800" {F1}/>',
healtower=f'<path {F1} d="M12 2.500q7 8 7 12a7 7 0 0 1-14 0q0-4 7-12z"/><path d="M12 11v7M8.500 14.500h7" stroke="@" stroke-width="2.200"/>',
)
KC=dict(guard='#2F6FD0',shield='#2AA3D8',faith='#D9A015',heal='#2FA65A',healtower='#2FA65A',ranged='#C9681A',duel='#C9681A',valor='#D13A3A',haste='#12A08C',free='#12A08C',turret='#6B5A4E',seduce='#E0468F',steal='#B5308F',curse='#6C3AA8',sacrifice='#A3252F',mercenary='#A8750A')
KN=dict(KW,healtower='치유탑')
def svg(body,s,st='',lab=''): return f'<svg role="img" aria-label="{lab}" viewBox="0 0 24 24" width="{s:g}" height="{s:g}" style="display: block; flex: none; {st}">{body}</svg>'
def kb(k,s,v=None):
    c=KC[k]
    r=f'<div style="position: relative; flex: none; width: {s:g}px; height: {s:g}px; border-radius: 50%; box-sizing: border-box; background: radial-gradient(circle at 35% 25%, rgba(255,255,255,.38), rgba(255,255,255,0) 55%), {c}; border: {max(3,s*.07):.0f}px solid #F4C95A; box-shadow: 0 0 0 2px #5A3508, 0 4px 5px rgba(0,0,0,.45); display: flex; align-items: center; justify-content: center">{svg(G[k].replace("@",c),s*.62,"",KN[k])}'
    if v: r+=f'<span style="position: absolute; right: {-s*.2:.0f}px; bottom: {-s*.16:.0f}px; font-size: {s*.5:.0f}px; line-height: 1; color: #fff; {OUT("#2a0c14",2)}">{v}</span>'
    return r+'</div>'
COIN='<circle cx="12" cy="12" r="11" fill="#7A4A08"/><circle cx="12" cy="11.500" r="10.300" fill="#FFC93C"/><circle cx="12" cy="11.500" r="7.600" fill="#E39A12"/><path d="M12 6l5 5.500l-5 5.500l-5-5.500z" fill="#FFF0A8"/>'
CARDI='<rect x="5" y="2" width="14" height="20" rx="2.600" fill="#2a0c14"/><rect x="6.300" y="3.300" width="11.400" height="17.400" rx="1.700" fill="#FFF3DA"/><path d="M12 7.500l3.600 4.500l-3.600 4.500L8.400 12z" fill="#D13A5A"/>'
def arr(col,d='r'): return f'<path d="{dict(r="M4 9h8V4l9 8l-9 8v-5H4z",u="M9 21v-9H4l8-9l8 9h-5v9z",d="M9 3v9H4l8 9l8-9h-5V3z")[d]}" fill="{col}"/>'
SW='<path d="M3 3l3.500 .8L17 14.300L14.300 17L3.800 6.500zM21 3l-3.500 .8L7 14.300L9.700 17L20.200 6.500z" fill="#fff" stroke="#4A1B05" stroke-width="1"/><path d="M13 19l6-6M5 13l6 6M17 17l4 4M7 17l-4 4" stroke="#A3252F" stroke-width="2.600" stroke-linecap="round"/>'
CROWN='<path d="M3 19l-1-12l5.500 4.500L12 4l4.500 7.500L22 7l-1 12z" fill="#FFC93C" stroke="#5A3508" stroke-width="1.300"/>'
GOLD=lambda s:svg(COIN,s,'','골드'); CARD=lambda s:svg(CARDI,s,'','카드')
row=lambda x,y,w,h,inner,st='':box(x,y,w,h,inner,f'display: flex; align-items: center; {st}')
def gem(n,s): return img('gem_'+n,f'width: {s}px; height: {s}px; display: block; flex: none; ')
def num(t,fs,c='#fff',o='#2a0c14'): return f'<span style="font-size: {fs}px; line-height: 1; color: {c}; white-space: nowrap; {OUT(o,2)}">{t}</span>'
def kws(c):
    r=[(k,(v if k in VAL else None)) for k,v in (c['kw'] or {}).items() if k in KW]
    if (c['kw'] or {}).get('healAura'): r.append(('healtower',c['kw']['healAura']))
    return r
AK=dict(atk='atk',hp='hp',loyalty='loy')
def aura(c,s,fs):
    a=dict(c['aura'] or {}); pre=''
    if 'atk' in a and a['atk']==a.get('hp'): pre=f'<span style="display: flex; align-items: center; gap: 4px">{gem("atk",s)}{gem("hp",s)}{num(f"+{a.pop(chr(97)+chr(116)+chr(107))}%",fs)}</span>'; a.pop('hp')
    r=pre+''.join(f'<span style="display: flex; align-items: center; gap: 2px">{gem(AK[k],s)}{num(f"+{a[k]}%",fs)}</span>' for k in AK if k in a)
    if a.get('speed'): r+=f'<span style="display: flex; align-items: center; gap: 2px">{gem("spd",s)}{num("+%d"%a["speed"],fs)}</span>'
    for k,v in (a.get('grant') or {}).items(): r+=kb(k,s,v if k in VAL else None)
    return r
def spellf(c,s,fs):
    p=c['spell']; t=p['type']
    if t=='levelUp': return CARD(s)+svg(arr('#2F9E5B','u'),s*.75)+num('+1',fs)
    if t=='gold': return GOLD(s)+num(f'+{p["n"]}',fs)+f'<span style="width: {s*.15:.0f}px"></span>'+CARD(s)+num(f'+{p.get("draw",0)}',fs)
    return ''
def tok(x,y,cid,lv,side,hl=''):
    c=CARDS[cid]; k=c['type']; tur=c['kw'] and 'turret' in c['kw']; s=st(cid,lv,side)
    clip='border-radius: 70px 70px 14px 14px; ' if k=='unit' else 'clip-path: polygon(0 38%, 14% 38%, 14% 20%, 28% 20%, 50% 0, 72% 20%, 86% 20%, 86% 38%, 100% 38%, 100% 100%, 0 100%); '
    h=(box(0,0,216,200,'','border-radius: 92px 92px 26px 26px; '+glow('#9CFF6E')) if hl else '')+img(cid,f'position: absolute; left: 18px; top: 18px; width: 180px; height: 152px; object-fit: cover; object-position: 50% 40%; {clip}',c['nameKo'])+img('A_t'+k,FULL+'filter: drop-shadow(0 8px 7px rgba(0,0,0,.55)); ')
    if k=='unit' or tur:
        h+=gemtx('spd',-12,-8,64,s['spd'])+gemtx('atk',-14,106,76,s['atk'])+gemtx('hp',154,106,76,s['hp'])
        n=1+s['spd']//5+(1 if (c['kw'] or {}).get('haste') else 0)
        if n>1: h+=f'<div style="position: absolute; left: -8px; top: 56px; padding: 2px 9px; border-radius: 14px; background: #E2571C; border: 3px solid #FFE3A0; font-size: 26px; line-height: 1; color: #fff">×{n}</div>'
    if k=='unit': h+=gemtx('loy',164,-8,64,s['loy'])
    q=kws(c)
    if q: h+=row(48,142,120,60,''.join(kb(a,54,v) for a,v in q),'justify-content: center; gap: 4px; ')
    elif k=='building': h+=f'<div style="position: absolute; left: 50%; top: 152px; transform: translateX(-50%); display: flex; align-items: center; gap: 5px; padding: 4px 10px; border-radius: 24px; background: #3A1509; border: 3px solid #F4C95A">{aura(c,30,24)}</div>'
    h+=f'<div style="position: absolute; left: 50%; top: -12px; transform: translateX(-50%); padding: 3px 12px; border-radius: 18px; background: #4A1B05; color: #FFE27A; font-size: 27px; line-height: 1.1; white-space: nowrap">{lv}{stars(lv)}</div>'
    return box(x,y,216,200,h)
def cardAC(cid,w,x,y,rot=0,hl='',side='me'):
    k=w/500; c=CARDS[cid]; t=c['type']; S=lambda v:v*k; s=st(cid,1,side) if side=='me' else dict(hp=c['stats']['hp'],atk=c['stats']['atk'],loy=c['stats']['loyalty'],spd=c['stats']['speed'])
    h=img(cid,f'position: absolute; left: {S(54):.1f}px; top: {S(30):.1f}px; width: {S(392):.1f}px; height: {S(400):.1f}px; object-fit: cover; object-position: 50% 45%; ',c['nameKo'])+img('A_'+t,FULL)
    h+=txt(S(30),S(17),S(440),'1',S(30),'#FFE9A3',C)+txt(S(30),S(395),S(440),c['nameKo'],S(50),'#fff',C+N+OUT('#2a0c14',max(1,S(3))))
    q=kws(c); inner=''.join(kb(a,S(104),v) for a,v in q) or (aura(c,S(70),round(S(50))) if t=='building' else spellf(c,S(92),round(S(58))))
    h+=row(S(60),S(492),S(380),S(108 if t=='unit' else 136),inner,f'justify-content: center; gap: {S(22 if q else 8):.0f}px; ')
    if t=='unit': h+=''.join(gemtx(n,S(xx),S(yy),S(zz),s[n]) for n,xx,yy,zz in(('atk',-14,590,128),('spd',136,608,104),('loy',260,608,104),('hp',386,590,128)))
    return box(x,y,w,w*1.4,h,(f'transform: rotate({rot}deg); ' if rot else '')+f'border-radius: {S(44):.0f}px; filter: drop-shadow(0 {S(16):.0f}px {S(14):.0f}px rgba(0,0,0,.5)); '+(glow(hl) if hl else ''))
def battle():
    s=img('A_bg',FULL)
    for n,y,a in(('wickedness_bust',35,'모르가나'),('honor_bust',1243,'발레리아')): s+=img(n,f'position: absolute; left: 454px; top: {y}px; width: 172px; height: 180px; object-fit: cover; object-position: 50% 50%; border-radius: 80px 80px 22px 22px; ',a)
    s+=row(84,70,330,84,gem('atk',62)+num('+20%',42)+'<span style="width: 10px"></span>'+kb('curse',62,1),'gap: 6px; justify-content: flex-end; ')
    s+=row(650,70,300,84,CARD(70)+num('5',50),'gap: 4px; ')
    for rw,xs,y,side in((EB,BX,262,'en'),(EF,FX,474,'en'),(MF,FX,776,'me'),(MB,BX,988,'me')):
        for e,x in zip(rw,xs):
            if e: s+=tok(x,y,e[0],e[1],side,'1' if e[0]=='honor_03' else '')
    s+=row(84,692,360,66,f'<span style="font-size: 46px; line-height: 1; color: #4A1B05">8<span style="font-size: 32px; opacity: .8">/14</span></span>'+svg(CROWN,48,'','대관식'),'gap: 10px; ')
    s+=row(640,692,350,66,CARD(52)+'<span style="font-size: 44px; line-height: 1; color: #4A1B05">×3</span>'+svg(arr('#4A1B05'),34)+svg(SW,56,'','전투 시작'),'gap: 8px; justify-content: flex-end; ')
    s+=row(792,776,216,200,svg(arr('#9CFF6E','d'),84,'opacity: .9; ','여기에 놓기'),'justify-content: center; ')
    s+=row(112,1250,310,66,hearts(6,7,42,2,'A'))+row(112,1322,310,76,gem('loy',60)+num('×2',42),'gap: 4px; justify-content: center; ')
    s+=row(676,1246,290,72,GOLD(66)+num('14',54)+num('+6',34,'#FFE27A'),'gap: 10px; ')
    s+=f'<button aria-label="버리기, 골드 +1" style="position: absolute; left: 672px; top: 1330px; width: 258px; height: 78px; border: 0; border-radius: 39px; background: linear-gradient(#E88A3A, #B4541A); box-shadow: 0 6px 0 #6B2C0A, inset 0 3px 0 rgba(255,255,255,.45); font: inherit; display: flex; align-items: center; justify-content: center; gap: 8px">{CARD(54)}{svg(arr("#FFF3DA"),34)}{GOLD(52)}{num("+1",38)}</button>'
    for i,(c,x,y,r) in enumerate(zip(HAND,(22,282,544,804),(1534,1502,1502,1534),(-5,-2,2,5))): s+=cardAC(c,254,x,y,r,'#9CFF6E' if i==1 else '')
    return s
def kit():
    s=txt(70,44,1460,'A+C 카드와 아이콘',60,'#FFF3DA','',tag='h1')+txt(70,122,1460,'평소에는 아이콘만, 길게 누르면 설명이 나온다',30,'#E6D8F2')
    for i,(c,n) in enumerate((('honor_02','유닛'),('wealth_03','건물'),('wisdom_02','주문'))):
        s+=cardAC(c,340,70+i*385,200,side='x')+txt(70+i*385,700,340,n,32,'#FFE3A0',C)
    # 길게 누르기 패널
    s+=box(1225,200,305,476,img('honor_03','width: 100%; height: 178px; object-fit: cover; object-position: 50% 40%; display: block; ','결투의 검사')+
      f'<div style="padding: 14px 18px"><div style="font-size: 33px; line-height: 1.2; color: #7B2340">결투의 검사</div><div style="display: flex; align-items: center; gap: 12px; margin-top: 16px">{kb("duel",56)}<div style="font-size: 24px; line-height: 1.25; color: #2B1620; word-break: keep-all">마주 본 적에게<br>피해 ×2</div></div><div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px 8px; margin-top: 18px">'+''.join(f'<div style="display: flex; align-items: center; gap: 8px; font-size: 34px; line-height: 1; color: #2B1620">{gem(g,48)}{v}</div>' for g,v in(('atk',4),('hp',10),('loy',10),('spd',3)))+'</div></div>','border-radius: 22px; overflow: hidden; background: #FFF6DF; border: 8px solid #E2A93A; box-sizing: border-box; box-shadow: 0 0 0 4px #5A3508, 0 14px 20px rgba(0,0,0,.5); ')+txt(1200,700,355,'길게 눌렀을 때',30,'#FFE3A0',C)
    cell=lambda ic,l:f'<div style="display: flex; flex-direction: column; align-items: center; gap: 14px">{ic}<span style="font-size: 28px; line-height: 1; color: #FFF3DA; white-space: nowrap">{l}</span></div>'
    s+=txt(70,830,1460,'키워드 16종',42,'#FFE3A0','',tag='h2')
    s+=box(70,910,1460,340,''.join(cell(kb(k,100,2 if k in VAL or k=='healtower' else None),KN[k]) for k in('guard','shield','faith','heal','healtower','ranged','duel','valor','haste','free','turret','mercenary','seduce','steal','curse','sacrifice')),'display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); row-gap: 36px; align-content: start; ')
    s+=txt(70,1280,1460,'스탯과 조작',42,'#FFE3A0','',tag='h2')
    pair=lambda *a:'<div style="display: flex; align-items: center; gap: 4px; height: 100px">'+''.join(a)+'</div>'
    it=[(gem('atk',96),'공격'),(gem('hp',96),'체력'),(gem('loy',96),'충성도'),(gem('spd',96),'속도'),(pair(GOLD(92)),'골드'),(pair(CARD(96)),'카드'),(pair(svg(CROWN,92)),'대관식'),(pair(svg(SW,92)),'전투 시작')]
    s+=box(70,1360,1460,160,''.join(cell(a,l) for a,l in it),'display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); ')
    it=[(pair(CARD(76),svg(arr('#FFF3DA'),40),GOLD(72),num('+1',46)),'버리기'),(pair(CARD(76),num('×3',46),svg(arr('#FFF3DA'),40),svg(SW,76)),'3장 더 쓰면 전투'),(pair(CARD(76),svg(arr('#2F9E5B','u'),60),num('+1',46)),'레벨 올리기')]
    s+=box(70,1560,1460,170,''.join(cell(a,l) for a,l in it),'display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); ')
    return s
NEW=[('BattleAC','확정 방향 A+C · 준비 화면 v2',1080,1920,battle,'Jua','#3A1526',0,-2400),('KitAC','A+C 카드와 아이콘',1600,1780,kit,'Jua','#2A1A3C',1160,-2400)]
if __name__=='__main__':
    local=sys.argv[1]=='local'; urls=json.load(open('urls.json')); urls['art/A_bg.jpg']='/_blob/a5f2c0d4d5c9d81ffe076da227b2eaa6'
    for n,t,w,h,f,fo,bg,x,y in NEW:
        o=page(n,t,w,h,f,fo,bg,local,urls); assert 'MISSING' not in o
        open(f'local_{n}.html' if local else f'root/project/{n}.dc.html','w').write(o)
    if not local:
        p='root/project/canvas.json'; c=json.load(open(p))
        for n,t,w,h,f,fo,bg,x,y in NEW: c['boards'][n+'.dc.html']={"x":x,"y":y,"w":w,"h":h,"title":t}
        c['order']=[n[0]+'.dc.html' for n in NEW]+[o for o in c['order'] if 'AC.dc' not in o]
        json.dump(c,open(p,'w'),ensure_ascii=False,indent=1)
