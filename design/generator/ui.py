import subprocess,math,random,os
from chars import star
os.makedirs('ui',exist_ok=True)
DEFS='''<defs>
<filter id="bev" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur in="SourceAlpha" stdDeviation="4" result="b"/><feSpecularLighting in="b" surfaceScale="7" specularConstant=".85" specularExponent="18" lighting-color="#FFF3C4" result="s"><feDistantLight azimuth="240" elevation="42"/></feSpecularLighting><feComposite in="s" in2="SourceAlpha" operator="in" result="s2"/><feDiffuseLighting in="b" surfaceScale="6" diffuseConstant="1.15" lighting-color="#fff" result="d"><feDistantLight azimuth="240" elevation="52"/></feDiffuseLighting><feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1" k2=".12" k3="0" k4="0" result="m"/><feComposite in="m" in2="s2" operator="arithmetic" k1="0" k2="1" k3=".7" k4="0" result="o"/><feComposite in="o" in2="SourceAlpha" operator="in"/></filter>
<filter id="ds" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="9" stdDeviation="8" flood-color="#000" flood-opacity=".55"/></filter>
<filter id="ds2" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#000" flood-opacity=".5"/></filter>
<filter id="ins" x="-5%" y="-5%" width="110%" height="110%"><feComponentTransfer in="SourceAlpha"><feFuncA type="table" tableValues="1 0"/></feComponentTransfer><feGaussianBlur stdDeviation="11"/><feOffset dy="11" result="o"/><feFlood flood-color="#000" flood-opacity=".8"/><feComposite in2="o" operator="in"/><feComposite in2="SourceAlpha" operator="in" result="sh"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="sh"/></feMerge></filter>
<filter id="wood" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.16 0.0045" numOctaves="4" seed="7"/><feColorMatrix values="0 0 0 0 .12  0 0 0 0 .05  0 0 0 0 .03  2.6 0 0 0 -1.02"/><feComposite in2="SourceGraphic" operator="in" result="t"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="t"/></feMerge></filter>
<filter id="woodh" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.0045 0.16" numOctaves="4" seed="3"/><feColorMatrix values="0 0 0 0 .12  0 0 0 0 .05  0 0 0 0 .03  2.6 0 0 0 -1.02"/><feComposite in2="SourceGraphic" operator="in" result="t"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="t"/></feMerge></filter>
<filter id="felt" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="2"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .9 0 0 0 -.28"/><feComposite in2="SourceGraphic" operator="in" result="t"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="t"/></feMerge></filter>
<filter id="stone" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".013" numOctaves="6" seed="11"/><feColorMatrix values="0 0 0 0 .55  0 0 0 0 .4  0 0 0 0 .7  .24 0 0 0 -.08"/><feComposite in2="SourceGraphic" operator="in" result="t"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="t"/></feMerge></filter>
<filter id="marb" x="0" y="0" width="100%" height="100%"><feTurbulence type="turbulence" baseFrequency=".009 .014" numOctaves="5" seed="5"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 .95  0 0 0 0 .85  -1.1 0 0 0 .34"/><feComposite in2="SourceGraphic" operator="in" result="t"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="t"/></feMerge></filter>
<filter id="paper" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".02" numOctaves="5" seed="9"/><feColorMatrix values="0 0 0 0 .62  0 0 0 0 .42  0 0 0 0 .2  .8 0 0 0 -.3"/><feComposite in2="SourceGraphic" operator="in" result="t"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="t"/></feMerge></filter>
<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE9A3"/><stop offset=".45" stop-color="#E0A93A"/><stop offset="1" stop-color="#9A6317"/></linearGradient>
<linearGradient id="gl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F6DE9C"/><stop offset=".5" stop-color="#B98A3C"/><stop offset="1" stop-color="#EBCB80"/></linearGradient>
<radialGradient id="vig"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".62"/></radialGradient></defs>'''
jobs=[]
def out(name,w,h,body,scale=1.5,bg=''):
    open(f'ui/{name}.html','w').write(f'<body style="margin:0;{bg}"><svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" style="display:block">{DEFS}{body}</svg>')
    jobs.append((name,w,h,scale))
def gear(x,y,r,c='url(#g)',n=12,rot=0,hole=.45):
    p=f'<g transform="translate({x} {y}) rotate({rot})" filter="url(#bev)"><path fill-rule="evenodd" fill="{c}" d="'
    pts=[]
    for i in range(n):
        for da,rr in((-.32,.86),(-.2,1.06),(.2,1.06),(.32,.86)):
            a=(i+da)*2*math.pi/n; pts.append(f'{r*rr*math.cos(a):.1f} {r*rr*math.sin(a):.1f}')
    h=r*hole
    p+='M'+'L'.join(pts)+f'ZM{h} 0A{h} {h} 0 1 0 {-h} 0A{h} {h} 0 1 0 {h} 0Z"/>'
    for i in range(4): p+=f'<rect x="{-r*.06}" y="{-r*.62}" width="{r*.12}" height="{r*1.24}" fill="{c}" transform="rotate({i*45})"/>'
    return p+f'<circle r="{r*.18}" fill="{c}"/></g>'
def scroll(x,y,s=1,sx=1,sy=1,c='url(#gl)',w=3.2):
    # 로코코 모서리 소용돌이(자체 제작)
    return f'<g transform="translate({x} {y}) scale({s*sx} {s*sy})" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round"><path d="M0 118C2 60 14 22 62 10C92 4 106 26 90 40C78 48 64 38 72 28"/><path d="M118 0C60 2 22 14 10 62C4 92 26 106 40 90C48 78 38 64 28 72"/><path d="M14 14C40 34 46 50 44 66M14 14C34 40 50 46 66 44"/><path d="M122 4q22 0 34 10q-18 6 -34 -10M4 122q0 22 10 34q6 -18 -10 -34" fill="{c}"/><circle cx="14" cy="14" r="4" fill="{c}"/></g>'
def div(x,y,w,c='#D2A556'):
    return f'<g transform="translate({x} {y})" fill="none" stroke="{c}" stroke-width="2.4"><path d="M{-w/2} 0H-62M62 0H{w/2}"/><path d="M-62 0c14 -18 34 -14 36 0c-2 14 -22 18 -36 0M62 0c-14 -18 -34 -14 -36 0c2 14 22 18 36 0"/><path d="M0 -13l13 13l-13 13l-13 -13z" fill="#1B1226"/><path d="M0 -6l6 6l-6 6l-6 -6z" fill="{c}"/><circle cx="{-w/2}" cy="0" r="4" fill="{c}"/><circle cx="{w/2}" cy="0" r="4" fill="{c}"/></g>'
def dial(x,y,r,day,face='#FFF6DC',ink='#4A1830',rim='url(#g)',bev=True,n=14):
    s=f'<g filter="url(#ds2)"><circle cx="{x}" cy="{y}" r="{r}" fill="{rim}" {"filter=\'url(#bev)\'" if bev else ""}/></g><circle cx="{x}" cy="{y}" r="{r*.83:.1f}" fill="{face}"/>'
    for i in range(1,n+1):
        a=i*360/n; on=i<=day
        s+=f'<rect x="{x-r*.045:.1f}" y="{y-r*.77:.1f}" width="{r*.09:.1f}" height="{r*(.25 if i%7==0 else .17):.1f}" rx="2" fill="{"#E11D5A" if on else ink}" opacity="{1 if on else .45}" transform="rotate({a:.1f} {x} {y})"/>'
    return s+f'<path d="M{x-r*.07:.1f} {y}l{r*.07:.1f} -{r*.56:.1f}l{r*.07:.1f} {r*.56:.1f}z" fill="{ink}" transform="rotate({day*360/n:.1f} {x} {y})"/><circle cx="{x}" cy="{y}" r="{r*.11:.1f}" fill="{rim}"/>'
# ---------- A 배경
def slots(y,xs,w,h,fn): return ''.join(fn(x,y,w,h) for x in xs)
F=[72+i*240 for i in range(4)]; B=[192+i*240 for i in range(3)]
def archp(x,y,w,h,r=None): 
    r=r or w/2*.82
    return f'M{x} {y+h-24}V{y+r}Q{x} {y} {x+w/2} {y}Q{x+w} {y} {x+w} {y+r}V{y+h-24}Q{x+w} {y+h} {x+w-24} {y+h}H{x+24}Q{x} {y+h} {x} {y+h-24}Z'
def A_bg(title=False):
    s='<rect width="1080" height="1920" fill="#9A5A2E" filter="url(#wood)"/>'
    for x in(0,216,432,648,864): s+=f'<rect x="{x-3}" width="6" height="1920" fill="#2C120A" opacity=".7"/><rect x="{x+3}" width="3" height="1920" fill="#E9A869" opacity=".35"/>'
    s+='<rect width="1080" height="1920" fill="url(#vig)"/>'
    if title: return s
    s+=gear(44,236,96,rot=8)+gear(1040,230,104,rot=3)+gear(20,1250,110,rot=5)+gear(1062,1254,104,rot=9)
    # 나무 쟁반 틀
    s+='<g filter="url(#ds)"><path fill-rule="evenodd" d="M70 222H1010Q1062 222 1062 274V1172Q1062 1224 1010 1224H70Q18 1224 18 1172V274Q18 222 70 222ZM84 250Q46 250 46 288V1158Q46 1196 84 1196H996Q1034 1196 1034 1158V288Q1034 250 996 250Z" fill="#B8703A" filter="url(#bev)"/></g>'
    s+='<path d="M84 250H996Q1034 250 1034 288V724H46V288Q46 250 84 250Z" fill="#7A2346" filter="url(#felt)"/><path d="M46 724H1034V1158Q1034 1196 996 1196H84Q46 1196 46 1158Z" fill="#1F6A70" filter="url(#felt)"/>'
    s+='<path d="M84 250Q46 250 46 288V1158Q46 1196 84 1196H996Q1034 1196 1034 1158V288Q1034 250 996 250Z" fill="none" stroke="#000" stroke-opacity=".4" stroke-width="14"/><path d="M84 250Q46 250 46 288V1158Q46 1196 84 1196H996Q1034 1196 1034 1158V288Q1034 250 996 250Z" fill="none" stroke="url(#g)" stroke-width="7" filter="url(#bev)"/>'
    for (y,xs,c) in((262,B,'#4E1230'),(474,F,'#4E1230'),(776,F,'#0F444A'),(988,B,'#0F444A')):
        for x in xs: s+=f'<path d="{archp(x,y,216,200)}" fill="{c}" filter="url(#ins)"/><path d="{archp(x,y,216,200)}" fill="none" stroke="#FFE9A3" stroke-opacity=".28" stroke-width="3"/>'
    s+='<g filter="url(#ds2)"><rect x="30" y="692" width="1020" height="66" rx="18" fill="url(#g)" filter="url(#bev)"/></g>'
    for x in(54,1026): s+=f'<circle cx="{x}" cy="725" r="11" fill="url(#g)" filter="url(#bev)"/><path d="M{x-7} 725h14" stroke="#5a3508" stroke-width="3"/>'
    s+=dial(540,725,54,8)
    # 상하 초상 받침
    for y in(18,1226):
        s+=f'<g filter="url(#ds)"><path d="{archp(436,y,208,214)}" fill="url(#g)" filter="url(#bev)"/></g><path d="{archp(454,y+17,172,180)}" fill="{"#6E2FA5" if y<500 else "#D9443F"}"/>'
    # 손패 레일
    s+='<g filter="url(#ds)"><path d="M0 1480Q540 1410 1080 1480V1520Q540 1450 0 1520Z" fill="url(#g)" filter="url(#bev)"/></g><path d="M0 1520Q540 1450 1080 1520V1920H0Z" fill="#3A1526" filter="url(#felt)"/><path d="M0 1520Q540 1450 1080 1520V1560Q540 1490 0 1560Z" fill="#000" opacity=".35"/>'
    return s
out('A_bg',1080,1920,A_bg()); out('A_wood',1080,1920,A_bg(True))
# ---------- B 배경
def B_bg():
    s='<rect width="1080" height="1920" fill="#150D1F" filter="url(#stone)"/>'
    s+='<rect y="180" width="1080" height="950" fill="#231634" filter="url(#stone)"/>'
    cx,cy=540,658
    for r,o in((505,.75),(490,.4),(418,.5),(300,.35),(288,.6),(150,.5)): s+=f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="url(#gl)" stroke-width="{3 if o>.55 else 1.6}" opacity="{o}"/>'
    for i in range(1,15):
        a=i*360/14; on=i<=8
        s+=f'<g transform="rotate({a:.2f} {cx} {cy})"><path d="M{cx} {cy-488}l9 22l-9 34l-9 -34z" fill="{"#FFD56B" if on else "#5C4A6E"}"/></g>'
    for i in range(12): s+=f'<path d="M{cx} {cy-284}V{cy-156}" stroke="#D2A556" stroke-width="1.6" opacity=".45" transform="rotate({i*30} {cx} {cy})"/>'
    s+=f'<path d="M{cx-8} {cy}L{cx} {cy-440}L{cx+8} {cy}Z" fill="#FFD56B" opacity=".4" transform="rotate({8*360/14:.1f} {cx} {cy})"/>'
    s+='<rect y="180" width="1080" height="950" fill="url(#vig)"/>'
    for (y,xs) in((200,B),(418,F),(700,F),(918,B)):
        for x in xs: s+=f'<rect x="{x}" y="{y}" width="216" height="206" rx="6" fill="#0E0816" opacity=".72"/><rect x="{x+.5}" y="{y+.5}" width="215" height="205" rx="6" fill="none" stroke="url(#gl)" stroke-width="1.6" opacity=".7"/><path d="M{x+108} {y+86}l17 17l-17 17l-17 -17z" fill="none" stroke="url(#gl)" stroke-width="2" opacity=".5"/>'
    def panel(x,y,w,h,c='#1A1026'):
        t=f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}" filter="url(#stone)"/><rect x="{x+10}" y="{y+10}" width="{w-20}" height="{h-20}" fill="none" stroke="url(#gl)" stroke-width="2.4"/><rect x="{x+17}" y="{y+17}" width="{w-34}" height="{h-34}" fill="none" stroke="url(#gl)" stroke-width="1" opacity=".6"/>'
        k=min(.62,h/330)
        for a,b,p,q in((x+10,y+10,1,1),(x+w-10,y+10,-1,1),(x+10,y+h-10,1,-1),(x+w-10,y+h-10,-1,-1)): t+=scroll(a,b,k,p,q)
        return t
    s+=f'<g filter="url(#ds)">{panel(0,0,1080,184)}</g><g filter="url(#ds)">{panel(0,1146,1080,774)}</g>'
    s+=div(540,1362,960)+div(540,1790,960)
    for x,y,c in((104,92,'#6E2FA5'),(128,1256,'#D9443F')):
        r=76 if y<500 else 86
        s+=f'<circle cx="{x}" cy="{y}" r="{r+8}" fill="#0E0816"/><circle cx="{x}" cy="{y}" r="{r+6}" fill="none" stroke="url(#gl)" stroke-width="3"/><circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/><circle cx="{x}" cy="{y}" r="{r}" fill="none" stroke="url(#gl)" stroke-width="6"/>'
    return s
out('B_bg',1080,1920,B_bg())
# ---------- C 배경
def C_bg():
    s='<rect width="1080" height="1920" fill="#F4E6C8" filter="url(#paper)"/><linearGradient id="cb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A888CC"/><stop offset=".33" stop-color="#CBB4DE"/><stop offset=".345" stop-color="#F0A89C"/><stop offset=".6" stop-color="#F6D9C0"/></linearGradient><rect width="1080" height="1920" fill="url(#cb)" opacity=".62"/>'
    cx,cy=540,650
    s+=f'<circle cx="{cx}" cy="{cy}" r="452" fill="#FFF8E6" opacity=".62"/>'
    for r,w in((468,9),(448,2.5),(360,2.5),(348,2.5)): s+=f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="#C39A4A" stroke-width="{w}"/>'
    for i in range(1,15): s+=f'<circle cx="{cx}" cy="{cy-404}" r="{24 if i%7==0 else 16}" fill="{"#D6336C" if i<=8 else "#E6D3A6"}" stroke="#A97F33" stroke-width="3" transform="rotate({i*360/14:.2f} {cx} {cy})"/>'
    for i in range(24): s+=f'<path d="M{cx} {cy-340}q26 120 0 300q-26 -180 0 -300" fill="#E9C97F" opacity=".3" transform="rotate({i*15} {cx} {cy})"/>'
    s+='<rect x="12" y="12" width="1056" height="1896" rx="26" fill="none" stroke="#A97F33" stroke-width="7"/><rect x="25" y="25" width="1030" height="1870" rx="18" fill="none" stroke="#A97F33" stroke-width="2"/>'
    for (y,xs) in((166,B),(398,F),(690,F),(922,B)):
        for x in xs: s+=f'<rect x="{x}" y="{y}" width="216" height="220" rx="16" fill="#FFF8E6" opacity=".93"/><rect x="{x+5}" y="{y+5}" width="206" height="210" rx="12" fill="none" stroke="#A97F33" stroke-width="3" stroke-dasharray="12 9"/>'
    s+='<rect x="30" y="1300" width="1020" height="590" rx="16" fill="#7B3B52" filter="url(#marb)"/><rect x="38" y="1308" width="1004" height="574" rx="12" fill="none" stroke="#F2D795" stroke-width="3"/>'
    for a,b,p,q in((30,30,1,1),(1050,30,-1,1)): s+=scroll(a,b,.8,p,q,'#A97F33',4)
    return s
out('C_bg',1080,1920,C_bg())
# ---------- 카드 프레임 (500x700, 아트 창은 투명)
def win(kind,x,y,w,h):
    if kind=='unit': r=h*.42; return f'M{x} {y+h}V{y+r}Q{x} {y} {x+w/2} {y}Q{x+w} {y} {x+w} {y+r}V{y+h}Z'
    if kind=='building': return f'M{x} {y+h}V{y+h*.26}H{x+w*.14}V{y+h*.14}H{x+w*.3}L{x+w/2} {y}L{x+w*.7} {y+h*.14}H{x+w*.86}V{y+h*.26}H{x+w}V{y+h}Z'
    r=h/2; c=x+w/2; return f'M{c-r} {y+r}A{r} {r} 0 1 1 {c+r} {y+r}A{r} {r} 0 1 1 {c-r} {y+r}Z'
FC=dict(unit=('#C23A3F','#7F1F2C'),building=('#8A55B8','#4B2A74'),spell=('#3E58C9','#25347F'))
rr=lambda x,y,w,h,r:f'M{x+r} {y}H{x+w-r}Q{x+w} {y} {x+w} {y+r}V{y+h-r}Q{x+w} {y+h} {x+w-r} {y+h}H{x+r}Q{x} {y+h} {x} {y+h-r}V{y+r}Q{x} {y} {x+r} {y}Z'
for k in('unit','building','spell'):
    c,d=FC[k]
    W=win(k,62,44,376,366) if k!='spell' else win(k,62,38,376,372)
    Wo=win(k,44,26,412,394) if k!='spell' else win(k,44,20,412,408)
    s=f'<path fill-rule="evenodd" d="{rr(6,6,488,688,54)}{W}" fill="url(#g)" filter="url(#bev)"/><path fill-rule="evenodd" d="{rr(24,24,452,652,40)}{W}" fill="{c}" filter="url(#wood)"/><path d="{rr(24,24,452,652,40)}" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="5"/>'
    s+=f'<path fill-rule="evenodd" d="{Wo}{W}" fill="url(#g)" filter="url(#bev)"/><path d="{W}" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="5"/>'
    s+=f'<path d="{rr(46,486,408,152,22)}" fill="#F7E4B8" filter="url(#paper)"/><path d="{rr(46,486,408,152,22)}" fill="none" stroke="#6B3A12" stroke-width="5"/>'
    s+=f'<g filter="url(#ds2)"><path d="M12 418l40 -6v78l-40 14l16 -42zM488 418l-40 -6v78l40 14l-16 -42z" fill="{d}"/><path d="M34 408Q250 372 466 408V480Q250 444 34 480Z" fill="{c}" filter="url(#bev)"/><path d="M42 416Q250 382 458 416" fill="none" stroke="#FFE9A3" stroke-width="4"/><path d="M42 470Q250 436 458 470" fill="none" stroke="#FFE9A3" stroke-width="4"/></g>'
    s+=gear(250,36,34,n=10,hole=.5)+f'<circle cx="250" cy="36" r="25" fill="{d}"/>'
    out(f'A_{k}',500,700,s,1.6)
    W=win(k,30,30,440,384) if k!='spell' else win(k,58,30,384,384)
    s=f'<path fill-rule="evenodd" d="{rr(2,2,496,696,10)}{W}" fill="#1A1026" filter="url(#stone)"/><path d="{rr(9,9,482,682,7)}" fill="none" stroke="url(#gl)" stroke-width="4"/><path d="{rr(19,19,462,662,3)}" fill="none" stroke="url(#gl)" stroke-width="1.5"/><path d="{W}" fill="none" stroke="url(#gl)" stroke-width="4"/>'
    for a,b,p,q in((19,19,1,1),(481,19,-1,1),(19,681,1,-1),(481,681,-1,-1)): s+=scroll(a,b,.5 if q<0 else .62,p,q)
    s+=div(250,424,420)+'<path d="M60 606H440" stroke="#D2A556" stroke-width="1.5"/>'+''.join(f'<path d="M{x} 618V664" stroke="#D2A556" stroke-width="1.5"/>' for x in((150,250,350) if k=='unit' else ()))
    out(f'B_{k}',500,700,s,1.6)
    W=rr(42,100,416,286,6) if k=='unit' else (win('building',42,100,416,286) if k=='building' else f'M42 386V243Q42 100 250 100Q458 100 458 243V386Z')
    s=f'<path fill-rule="evenodd" d="{rr(2,2,496,696,28)}{W}" fill="{c}" filter="url(#marb)"/><path d="{rr(5,5,490,690,25)}" fill="none" stroke="#2B1620" stroke-width="7"/><path d="{rr(14,14,472,672,19)}" fill="none" stroke="#F2D795" stroke-width="3.5"/><path d="{W}" fill="none" stroke="#F2D795" stroke-width="5"/>'
    def bar(y,h):
        if k=='unit': p=rr(28,y,444,h,h*.5)
        elif k=='building': p=f'M28 {y}H472V{y+h}H28Z'
        else: p=f'M46 {y}H454L474 {y+h/2}L454 {y+h}H46L26 {y+h/2}Z'
        return f'<path d="{p}" fill="#FBEFD0" filter="url(#paper)"/><path d="{p}" fill="none" stroke="#2B1620" stroke-width="4"/>'
    s+=bar(28,64)+bar(394,50)+f'<path d="{rr(36,452,428,154,8)}" fill="#FFF6DF" filter="url(#paper)"/><path d="{rr(36,452,428,154,8)}" fill="none" stroke="#2B1620" stroke-width="4"/>'
    out(f'C_{k}',500,700,s,1.6)
# 보드 토큰 테두리
for k in('unit','building'):
    o=archp(4,4,208,192) if k=='unit' else f'M4 172V62H32V36H66L108 4L150 36H184V62H212V172Q212 196 188 196H28Q4 196 4 172Z'
    i=archp(20,20,176,146,66) if k=='unit' else 'M20 166V78H48V52H72L108 24L144 52H168V78H196V166Z'
    s=f'<path fill-rule="evenodd" d="{o}{i}" fill="url(#g)" filter="url(#bev)"/><path d="{i}" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="4"/>'
    out(f'A_t{k}',216,200,s,2.2)
    s=f'<path fill-rule="evenodd" d="{rr(1,1,214,204,5)}M9 9H207V140H9Z" fill="#1A1026"/><path d="{rr(3,3,210,200,4)}" fill="none" stroke="url(#gl)" stroke-width="3.4"/><path d="M9 140H207" stroke="#D2A556" stroke-width="2"/>'+scroll(8,8,.26,w=7)+scroll(208,8,.26,-1,w=7)+'<path d="M108 131l9 9l-9 9l-9 -9z" fill="url(#gl)"/>'
    if k=='building': s+='<path d="M0 0H216V30H180L108 4L36 30H0Z" fill="#1A1026"/><path d="M4 32H36L108 6L180 32H212" fill="none" stroke="url(#gl)" stroke-width="3.4"/>'
    out(f'B_t{k}',216,206,s,2.2)
# 보석 4종 (A)
gem={'hp':('M50 92C8 62 2 14 30 10Q46 9 50 26Q54 9 70 10C98 14 92 62 50 92Z','#E5263F','#8F0F25'),'atk':('M50 4L92 50L50 96L8 50Z','#F09A1A','#9B4F06'),'loy':('M50 4L90 27V73L50 96L10 73V27Z','#E64A9B','#8C1C58'),'spd':('M50 4A46 46 0 1 1 49.9 4Z','#2E8BE6','#114A8C')}
for n,(p,c,d) in gem.items():
    out(f'gem_{n}',100,100,f'<defs><radialGradient id="q" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="{c}"/><stop offset="1" stop-color="{d}"/></radialGradient></defs><path d="{p}" fill="url(#g)" filter="url(#bev)"/><g transform="translate(50 50) scale(.8) translate(-50 -50)"><path d="{p}" fill="url(#q)"/><path d="M28 30Q36 16 56 22Q40 28 34 42Z" fill="#fff" opacity=".7"/></g>',2)
    # 선형 아이콘(B/C)
ic={'hp':'M12 21C2 14 2 4 8 4q3 0 4 3q1 -3 4 -3c6 0 6 10 -4 17z','atk':'M18 2h4v4L10 18l3 3l-2 1l-3 -3l-4 4l-2 -2l4 -4l-3 -3l1 -2l3 3z','loy':'M12 2a7 7 0 0 1 4 12l3 8l-4 -1l-2 2l-1 -5l-1 5l-2 -2l-4 1l3 -8a7 7 0 0 1 4 -12zM12 6a3 3 0 1 0 .01 0z','spd':'M12 2a10 10 0 1 0 .01 0zM12 4.500a7.500 7.500 0 1 1 -.01 0zM11 7h2v5l4 2l-1 2l-5 -3z','gold':'M12 2a10 10 0 1 0 .01 0zM12 7l5 5l-5 5l-5 -5z'}
for n,p in ic.items():
    col={'hp':('#FF7285','#B3122E'),'atk':('#FFC65C','#8A4B00'),'loy':('#FF9CCB','#A3246A'),'spd':('#8CC8FF','#14559C'),'gold':('#FFD56B','#8A5A00')}[n]
    for t,c in zip('LD',col): open(f'art/ic_{n}_{t}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96"><path fill-rule="evenodd" d="{p}" fill="{c}"/></svg>')
out('A_sign',760,200,'<g filter="url(#ds)"><path d="M40 30H720Q740 30 740 60Q716 100 740 140Q740 170 720 170H40Q20 170 20 140Q44 100 20 60Q20 30 40 30Z" fill="url(#g)" filter="url(#bev)"/></g><path d="M56 46H704Q718 46 720 62Q700 100 720 138Q718 154 704 154H56Q42 154 40 138Q60 100 40 62Q42 46 56 46Z" fill="#7F1F3C" filter="url(#felt)"/>',1.6)
out('A_stage',900,300,'<g filter="url(#ds)"><path d="M60 120V210Q60 280 450 280T840 210V120Z" fill="#B8703A" filter="url(#bev)"/><path d="M60 150Q60 220 450 220T840 150" fill="none" stroke="url(#g)" stroke-width="12" filter="url(#bev)"/><ellipse cx="450" cy="118" rx="392" ry="78" fill="url(#g)" filter="url(#bev)"/><ellipse cx="450" cy="112" rx="352" ry="62" fill="#D9443F"/><ellipse cx="450" cy="112" rx="352" ry="62" fill="url(#vig)"/></g>'+''.join(f'<rect x="{447}" y="54" width="6" height="14" rx="3" fill="#FFE9A3" transform="rotate({i*30} 450 112) scale(1 1)"/>' for i in()) +gear(826,206,48,n=10,rot=6),1.6)
out('A_btn',560,140,'<g filter="url(#ds)"><path d="'+rr(12,8,536,110,50)+'" fill="url(#g)" filter="url(#bev)"/><path d="'+rr(28,22,504,82,38)+'" fill="#2F9E5B" filter="url(#bev)"/></g>',1.6)
open('jobs.txt','w').write('\n'.join(' '.join(map(str,j)) for j in jobs))
