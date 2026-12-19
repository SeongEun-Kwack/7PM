# 평면 도형 캐릭터 (외곽선 없음, 그림자 1단). viewBox 400x560
SK='#FFD9BF'; SD='#F2B795'
def face(iris,brow,mouth='smile',skin=SK,sd=SD,eyes='open',blush='#FF9E9E',lash=None,y=0):
    lash=lash or brow
    s=f'<rect x="130" y="{108+y}" width="140" height="150" rx="66" fill="{skin}"/>'
    for x,d in((170,-1),(230,1)):
        if eyes=='closed':
            s+=f'<path d="M{x-15} {190+y}q15 15 30 0" fill="none" stroke="{lash}" stroke-width="7" stroke-linecap="round"/>'
        elif eyes=='half':
            s+=f'<ellipse cx="{x}" cy="{192+y}" rx="14" ry="17" fill="#fff"/><ellipse cx="{x+2}" cy="{194+y}" rx="9" ry="13" fill="{iris}"/><circle cx="{x+2}" cy="{196+y}" r="5" fill="#1d1226"/><path d="M{x-17} {192+y}a17 20 0 0 1 34 0z" fill="{lash}"/><path d="M{x+d*12} {192+y}l{d*12} -9l{-d*2} 9z" fill="{lash}"/>'
        else:
            s+=f'<ellipse cx="{x}" cy="{192+y}" rx="15" ry="19" fill="#fff"/><ellipse cx="{x+1}" cy="{194+y}" rx="11" ry="15" fill="{iris}"/><circle cx="{x+1}" cy="{195+y}" r="8" fill="#1d1226"/><circle cx="{x+5}" cy="{188+y}" r="4" fill="#fff"/><path d="M{x-16} {184+y}q16 -18 32 0" fill="none" stroke="{lash}" stroke-width="6" stroke-linecap="round"/>'
    s+=f'<ellipse cx="150" cy="{218+y}" rx="12" ry="7" fill="{blush}" opacity=".75"/><ellipse cx="250" cy="{218+y}" rx="12" ry="7" fill="{blush}" opacity=".75"/>'
    s+=f'<path d="M196 {204+y}q8 6 8 8q-4 5 -10 2" fill="{sd}"/>'
    b={'smile':'M184 228q16 14 32 0','smirk':'M186 231q18 6 32 -8','firm':'M188 231h24','small':'M191 229q9 8 18 0'}
    if mouth=='open': s+=f'<path d="M180 {224+y}h40a20 22 0 0 1 -40 0z" fill="#8C2440"/><path d="M189 {240+y}a13 9 0 0 1 22 0a20 18 0 0 1 -22 0z" fill="#FF7A8A"/><path d="M183 {224+y}h34v5h-34z" fill="#fff"/>'
    else: s+=f'<path d="{b[mouth]}" transform="translate(0 {y})" fill="none" stroke="#B23A52" stroke-width="6" stroke-linecap="round"/>'
    return s
def brows(c,kind='soft',y=0):
    p={'soft':'M156 166q12 -8 26 -2M218 164q14 -6 26 2','firm':'M156 162l28 4M216 166l28 -4','sly':'M154 160l30 11M216 171l30 -11','up':'M156 162q12 -12 26 -4M218 158q14 -8 26 4'}[kind]
    return f'<path d="{p}" transform="translate(0 {y})" fill="none" stroke="{c}" stroke-width="6" stroke-linecap="round"/>'
def star(x,y,r,c,k=.28,n=4):
    import math
    p=[]
    for i in range(n*2):
        a=math.pi*i/n-math.pi/2; R=r if i%2==0 else r*k
        p.append(f'{x+R*math.cos(a):.1f},{y+R*math.sin(a):.1f}')
    return f'<polygon points="{" ".join(p)}" fill="{c}"/>'
def rose(x,y,r,a,b,c):
    return (f'<circle cx="{x}" cy="{y}" r="{r}" fill="{a}"/><path d="M{x-r} {y}a{r} {r} 0 0 0 {2*r} 0a{r} {r*.6} 0 0 1 -{2*r} 0z" fill="{b}"/>'
            f'<circle cx="{x}" cy="{y-r*.1:.1f}" r="{r*.58:.1f}" fill="{b}"/><circle cx="{x-r*.08:.1f}" cy="{y-r*.16:.1f}" r="{r*.42:.1f}" fill="{a}"/><path d="M{x-r*.25:.1f} {y-r*.1:.1f}a{r*.2:.1f} {r*.2:.1f} 0 1 1 {r*.35:.1f} {r*.1:.1f}" fill="none" stroke="{c}" stroke-width="{r*.14:.1f}" stroke-linecap="round"/>')
def leaf(x,y,l,w,rot,c): return f'<path d="M0 0q{w} -{l/2} 0 -{l}q-{w} {l/2} 0 {l}z" transform="translate({x} {y}) rotate({rot})" fill="{c}"/>'
def pearls(pts,r=5,c='#FFF6EA'): return ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>' for x,y in pts)
def arc(x0,y0,x1,y1,sag,n):
    o=[]
    for i in range(n+1):
        t=i/n; o.append((round(x0+(x1-x0)*t,1),round(y0+(y1-y0)*t+sag*4*t*(1-t),1)))
    return o
def shoes(c,x1=172,x2=228,y=538): return f'<ellipse cx="{x1}" cy="{y}" rx="24" ry="12" fill="{c}"/><ellipse cx="{x2}" cy="{y}" rx="24" ry="12" fill="{c}"/>'
def neck(y=0): return f'<rect x="182" y="{240+y}" width="36" height="44" rx="12" fill="{SD}"/>'
G='#F7C531';GD='#D79A17';GL='#FFE680'

def wealth():
    H='#FFC93C';HD='#E9A21C'
    s=shoes('#8A5A12')
    # 아주 넓은 종 모양 드레스
    s+='<path d="M200 300C120 318 34 420 26 520q0 20 22 20h304q22 0 22 -20C366 420 280 318 200 300z" fill="#FF9F1C"/>'
    s+='<path d="M200 300C280 318 366 420 374 520q0 20 -22 20h-92C286 450 262 360 200 300z" fill="#E67E0A"/>'
    s+='<path d="M200 318c-34 60 -46 140 -44 222h88c2 -82 -10 -162 -44 -222z" fill="#FFF0C9"/><path d="M200 318c34 60 46 140 44 222h-32c4 -80 4 -160 -12 -222z" fill="#F5D996"/>'
    for x0,x1 in((36,156),(244,364)): s+=pearls(arc(x0,470,x1,470,34,10),6)
    for x in(62,130,270,338): s+=f'<circle cx="{x}" cy="{440 if x in(130,270) else 452}" r="15" fill="{G}"/><circle cx="{x}" cy="{440 if x in(130,270) else 452}" r="9" fill="{GD}"/>'
    s+='<path d="M152 290q48 -24 96 0l-10 66q-38 18 -76 0z" fill="#C85F00"/><path d="M200 279q26 0 48 11l-10 66q-18 9 -38 9z" fill="#A94C00"/>'
    # 팔 + 주화
    s+=f'<path d="M156 300C118 318 104 350 112 384" stroke="{SK}" stroke-width="24" fill="none" stroke-linecap="round"/><path d="M244 300C290 306 312 296 322 262" stroke="{SK}" stroke-width="24" fill="none" stroke-linecap="round"/>'
    s+='<circle cx="156" cy="304" r="28" fill="#FFB84D"/><circle cx="244" cy="304" r="28" fill="#E67E0A"/>'
    s+=f'<circle cx="328" cy="222" r="36" fill="{GD}"/><circle cx="324" cy="219" r="36" fill="{G}"/><circle cx="324" cy="219" r="26" fill="{GD}"/><path d="M324 201l16 18l-16 18l-16 -18z" fill="{GL}"/>'
    # 뒤쪽 높은 올림머리
    s+=f'<circle cx="200" cy="74" r="50" fill="{HD}"/><path d="M152 82a50 50 0 0 1 80 -46c-26 4 -56 22 -80 46z" fill="{H}"/><circle cx="122" cy="162" r="38" fill="{HD}"/><circle cx="278" cy="162" r="38" fill="{HD}"/>'
    s+=neck()+face('#E08A00','#A86408','small')+brows('#B8740F','up')
    s+=f'<path d="M122 180C112 110 150 82 200 82s88 28 78 98c-14 -34 -44 -50 -70 -54c-20 22 -56 34 -86 54z" fill="{H}"/><path d="M208 126c26 4 56 20 70 54c8 -56 -14 -84 -46 -94c14 12 8 32 -24 40z" fill="{HD}"/>'
    s+=f'<path d="M126 112q74 -44 148 0l-6 16q-68 -38 -136 0z" fill="{GD}"/>'
    for x,y,r in((144,98,15),(170,82,18),(200,70,23),(230,82,18),(256,98,15)): s+=f'<circle cx="{x}" cy="{y}" r="{r}" fill="{G}"/><circle cx="{x}" cy="{y}" r="{r*.58:.1f}" fill="{GL}"/>'
    s+=pearls(arc(112,190,120,250,0,5),6)+pearls(arc(288,190,280,250,0,5),6)+pearls(arc(158,278,242,278,12,8),6)
    return s
def honor():
    H='#B5502B';HD='#8A3517';R='#E0303C';RD='#B01A2E'
    s=''
    # 망토(역삼각), 포니테일
    s+='<path d="M96 292h208l-26 232q-78 26 -156 0z" fill="#8F1226"/>'
    s+=f'<path d="M252 92C330 92 350 170 322 250c-6 18 -26 14 -26 -2C300 190 284 150 248 140z" fill="{HD}"/><path d="M286 108l44 -22l-6 40zM286 112l14 46l20 -34z" fill="{R}"/>'
    s+='<rect x="160" y="430" width="32" height="104" fill="#FFF3E2"/><rect x="208" y="430" width="32" height="104" fill="#EAD3BC"/><path d="M152 486h44v46q0 10 -10 10h-40q0 -18 6 -22z" fill="#3A1A22"/><path d="M204 486h44v34q6 4 6 22h-40q-10 0 -10 -10z" fill="#2A1018"/>'
    s+=f'<path d="M134 290q66 -22 132 0l-6 100l18 78q-78 26 -156 0l18 -78z" fill="{R}"/><path d="M200 279q36 0 66 11l-6 100l18 78q-36 12 -78 13z" fill="{RD}"/>'
    s+=f'<path d="M136 382h128v20h-128z" fill="{GD}"/><rect x="186" y="376" width="28" height="32" rx="6" fill="{G}"/>'
    for y in(308,332,356): s+=f'<path d="M168 {y}h64" stroke="{G}" stroke-width="7" stroke-linecap="round"/><circle cx="200" cy="{y}" r="7" fill="{GL}"/>'
    s+=f'<path d="M270 304C304 330 312 356 306 384" stroke="{RD}" stroke-width="32" fill="none" stroke-linecap="round"/><circle cx="306" cy="396" r="16" fill="#FFF3E2"/>'
    s+=f'<rect x="298" y="212" width="16" height="170" rx="4" fill="#E9F0F7"/><path d="M298 216l8 -26l8 26zM306 190l8 26v166h-8z" fill="#B9C7D8"/><rect x="278" y="376" width="56" height="13" rx="6" fill="{G}"/><rect x="300" y="388" width="12" height="32" rx="5" fill="{GD}"/>'
    # 큰 방패
    s+=f'<path d="M44 322q58 -26 116 0v84q0 74 -58 108q-58 -34 -58 -108z" fill="{GD}"/><path d="M56 332q46 -18 92 0v74q0 60 -46 90q-46 -30 -46 -90z" fill="#FFF3E2"/><path d="M102 323q24 0 46 9v74q0 60 -46 90z" fill="#EBD2B4"/><circle cx="102" cy="400" r="31" fill="{R}"/><path d="M102 369a31 31 0 0 1 0 62z" fill="{RD}"/><circle cx="102" cy="400" r="22" fill="#FFF3E2"/><path d="M99 402v-18h6v13l10 7l-4 5z" fill="{RD}"/>'+leaf(70,440,24,9,-60,G)+leaf(84,452,24,9,-80,G)+leaf(134,440,24,9,60,GD)+leaf(120,452,24,9,80,GD)
    s+=f'<path d="M100 296q24 -30 66 -14l-6 28q-30 14 -62 4z" fill="{G}"/><path d="M300 296q-24 -30 -66 -14l6 28q30 14 62 4z" fill="{GD}"/>'
    s+=pearls([(104,318),(118,322),(132,322),(146,320)],6,GD)+pearls([(296,318),(282,322),(268,322),(254,320)],6,'#B97F0C')
    s+=neck()+f'<path d="M172 262h56v28q-28 14 -56 0z" fill="{RD}"/><path d="M172 262h56v8h-56z" fill="#FFF3E2"/>'+face('#C9971A','#6B2710','firm')+brows('#7A2E14','firm')
    s+=f'<path d="M120 196C106 112 150 84 204 84c56 0 88 36 74 112c-8 -30 -20 -44 -34 -52c-40 4 -80 -4 -98 -18c-6 22 -18 40 -26 70z" fill="{H}"/><path d="M244 144c14 8 26 22 34 52c12 -66 -10 -102 -54 -110c24 18 30 40 20 58z" fill="{HD}"/>'
    for i,(x,y,q) in enumerate(((128,206,15),(124,230,15),(126,254,14),(131,276,12))): s+=f'<ellipse cx="{x}" cy="{y}" rx="{q}" ry="15" fill="{H if i%2 else HD}"/>'
    s+=f'<path d="M120 286h24l4 12h-32z" fill="{R}"/><path d="M122 298h22l-4 22l-8 -8l-10 8z" fill="{RD}"/>'
    for i in range(6):
        x=134+i*11; y=122-i*8
        s+=leaf(x,y,30,11,-52+i*8,G)+leaf(400-x,y,30,11,52-i*8,GD)
    s+=f'<circle cx="200" cy="80" r="9" fill="{GL}"/>'
    return s
def beauty():
    H='#FFB26B';HD='#EE8A45';P='#FF6FA8';PD='#E0467F'
    s=f'<path d="M200 80C84 76 76 170 92 230c14 54 -44 70 -40 132c4 50 54 54 60 92q40 -20 36 -90L200 250l52 114q-4 70 36 90c6 -38 56 -42 60 -92c4 -62 -54 -78 -40 -132c16 -60 8 -154 -108 -150z" fill="{HD}"/>'
    s+=f'<path d="M140 92c-56 30 -58 90 -48 138c14 54 -44 70 -40 132c4 50 54 54 60 92c22 -12 30 -40 24 -70c-6 -34 -26 -50 -10 -100z" fill="{H}"/>'
    # 머메이드 드레스
    s+=f'<path d="M156 288q44 -16 88 0c8 40 -18 60 -12 96c6 44 44 90 84 156H84c40 -66 78 -112 84 -156c6 -36 -20 -56 -12 -96z" fill="{P}"/><path d="M200 281q22 0 44 7c8 40 -18 60 -12 96c6 44 44 90 84 156H210c20 -60 6 -110 -2 -156z" fill="{PD}"/>'
    for i in range(8): s+=f'<circle cx="{98+i*29}" cy="530" r="17" fill="{"#FFC4DA" if i<5 else "#FF9DC2"}"/>'
    s+=f'<path d="M150 292q50 26 100 0l4 22q-54 26 -108 0z" fill="#FFE3EE"/>'
    s+=f'<path d="M158 304C124 330 128 372 166 376" stroke="{SK}" stroke-width="22" fill="none" stroke-linecap="round"/><path d="M242 304C280 320 300 306 300 276" stroke="{SK}" stroke-width="22" fill="none" stroke-linecap="round"/>'
    # 부채
    s+='<g transform="translate(302 262)">'+''.join(f'<path d="M0 0L{-14} -78q14 -12 28 0z" transform="rotate({a})" fill="{"#FFFFFF" if i%2 else "#FF8FBC"}"/>' for i,a in enumerate((-52,-31,-10,11,32,53)))+f'<circle r="9" fill="{G}"/></g>'
    s+=neck()+f'<rect x="180" y="262" width="40" height="13" rx="6" fill="#fff"/><path d="M200 300c-16 -12 -14 -24 -6 -24q5 0 6 6q1 -6 6 -6c8 0 10 12 -6 24z" fill="#E11D74"/>'
    s+=face('#A855F7','#A04B1B','smile')+brows('#C26A2C','soft')
    s+=f'<path d="M120 214C100 110 150 82 200 82s100 28 80 132c-10 -40 -34 -72 -68 -90c-26 20 -78 30 -92 90z" fill="{H}"/><path d="M212 124c34 18 58 50 68 90c14 -76 -8 -110 -40 -124c10 14 0 28 -28 34z" fill="{HD}"/>'
    s+=leaf(112,92,34,14,-70,'#3FA66B')+leaf(168,64,34,14,20,'#3FA66B')+leaf(106,140,30,12,-120,'#2E8A55')
    s+=rose(136,92,32,'#FF8FBC','#F0568F','#C92C69')+rose(178,78,20,'#FFC4DA','#FF8FBC','#E0467F')+rose(112,130,19,'#FFC4DA','#FF8FBC','#E0467F')
    return s
def holiness():
    V='#F4F8FF';VD='#C9D8F7';B='#8FB4FF'
    s=f'<circle cx="200" cy="112" r="104" fill="none" stroke="{GL}" stroke-width="13"/>'+''.join(f'<rect x="196" y="-6" width="8" height="{20 if i%2 else 12}" rx="4" fill="{GL}" transform="rotate({i*30} 200 112)"/>' for i in range(12) if i not in(5,6,7))
    s+=f'<path d="M200 70C120 70 108 150 100 240C88 360 60 460 34 540h332C340 460 312 360 300 240C292 150 280 70 200 70z" fill="{V}"/><path d="M200 70c80 0 92 80 100 170c12 120 40 220 66 300H262c10 -160 8 -330 -62 -470z" fill="{VD}"/>'
    for i in range(12): s+=f'<circle cx="{46+i*28}" cy="534" r="13" fill="{"#fff" if i<8 else V}"/>'
    s+=f'<path d="M150 292q50 -20 100 0l26 248H124z" fill="{B}"/><path d="M200 282q26 0 50 10l26 248h-60q0 -140 -16 -258z" fill="#6A92EC"/><path d="M190 340h20v200h-20z" fill="#fff"/><path d="M200 340h10v200h-10z" fill="{VD}"/>'
    s+=f'<path d="M144 300q-10 50 46 74M256 300q10 50 -46 74" stroke="#FFFFFF" stroke-width="30" fill="none" stroke-linecap="round"/><path d="M256 300q10 50 -46 74" stroke="{VD}" stroke-width="30" fill="none" stroke-linecap="round"/>'
    s+=f'<path d="M184 384q-6 -44 16 -58q22 14 16 58q-16 10 -32 0z" fill="{SK}"/><path d="M200 326q22 14 16 58q-8 5 -16 5z" fill="{SD}"/>'
    s+=f'<path d="M128 150c-12 60 -8 110 -14 150c24 6 34 -40 30 -90zM272 150c12 60 8 110 14 150c-24 6 -34 -40 -30 -90z" fill="#FFF0B8"/>'
    s+=neck()+face('#7CA6FF','#B08B3E','small',eyes='closed')+brows('#D9BB6A','soft')
    s+=f'<path d="M122 200C112 112 150 92 200 92s88 20 78 108c-12 -36 -40 -60 -78 -72c-38 12 -66 36 -78 72z" fill="#FFF0B8"/><path d="M200 128c38 12 66 36 78 72c8 -72 -18 -98 -52 -106c6 16 -6 28 -26 34z" fill="#EFD584"/>'
    s+=f'<path d="M140 100l-8 -42l26 20l14 -34l28 -22l28 22l14 34l26 -20l-8 42q-60 -22 -120 0z" fill="{G}"/><path d="M200 22l28 22l14 34l26 -20l-8 42q-28 -11 -60 -11z" fill="{GD}"/><circle cx="200" cy="64" r="9" fill="#fff"/>'
    return s
def wisdom():
    C='#5B3FC4';CD='#42299A';H='#5A3A2E'
    s=shoes('#2A1A66')
    s+=f'<path d="M200 262C96 270 56 380 62 486q4 52 60 52h156q56 0 60 -52C344 380 304 270 200 262z" fill="{C}"/><path d="M200 262c104 8 144 118 138 224q-4 52 -60 52h-60C268 440 262 340 200 262z" fill="{CD}"/>'
    for x,y,r in((96,440,9),(122,500,7),(92,382,6),(300,470,8),(312,400,6)): s+=star(x,y,r*1.8,G)
    # 고깔 후드
    s+=f'<path d="M252 14C150 22 96 100 98 196c2 64 44 104 102 104s100 -40 102 -104C304 110 270 70 252 14z" fill="{C}"/><path d="M252 14c18 56 52 96 50 182c-2 64 -44 104 -102 104c70 -40 92 -180 52 -286z" fill="{CD}"/>'
    s+=f'<rect x="114" y="84" width="172" height="196" rx="84" fill="{G}"/><rect x="123" y="93" width="154" height="180" rx="75" fill="#2A1A66"/>'
    s+=f'<path d="M126 150h36v112q-4 22 -18 22q-18 -20 -18 -60zM274 150h-36v112q4 22 18 22q18 -20 18 -60z" fill="{H}"/>'
    s+=neck()+face('#C98A1B','#3A2219','small')+brows('#4A2D22','soft')
    s+=f'<path d="M125 206C118 130 150 100 200 100s82 30 75 106c-6 -34 -32 -62 -75 -72c-43 10 -69 38 -75 72z" fill="{H}"/><path d="M200 134c43 10 69 38 75 72c6 -64 -16 -94 -48 -102c4 14 -6 26 -27 30z" fill="#3F261D"/>'
    s+=f'<circle cx="170" cy="192" r="24" fill="none" stroke="{G}" stroke-width="5"/><circle cx="230" cy="192" r="24" fill="none" stroke="{G}" stroke-width="5"/><path d="M194 190q6 -5 12 0" stroke="{G}" stroke-width="5" fill="none"/>'
    # 펼친 책
    s+=f'<path d="M96 388q52 -24 104 4q52 -28 104 -4v86q-52 -22 -104 6q-52 -28 -104 -6z" fill="#FFF3D6"/><path d="M200 392q52 -28 104 -4v86q-52 -22 -104 6z" fill="#EBD7A8"/><path d="M92 396l-10 92q62 -18 118 8q56 -26 118 -8l-10 -92v80q-54 -18 -108 10q-54 -28 -108 -10z" fill="#8B2F6B"/>'
    s+='<path d="M114 412q34 -12 68 2M114 432q34 -12 68 2M114 452q30 -10 50 0" stroke="#C9B285" stroke-width="5" fill="none" stroke-linecap="round"/>'+star(252,426,26,G)
    s+=f'<circle cx="94" cy="430" r="15" fill="{SK}"/><circle cx="306" cy="430" r="15" fill="{SD}"/>'
    s+=f'<path d="M160 322q40 -34 80 0q-40 34 -80 0z" fill="{G}"/><circle cx="200" cy="322" r="15" fill="#2F8CFF"/><circle cx="195" cy="317" r="5" fill="#BFE0FF"/>'
    return s
def wickedness():
    D='#3B1E5C';DD='#25103F';H='#2A1638';P='#B23CFF'
    s=''
    s+=f'<path d="M166 330h68l26 60l70 150l-40 -22l-14 28l-32 -26l-18 30l-26 -28l-26 28l-18 -30l-32 26l-14 -28l-40 22l70 -150z" fill="{D}"/><path d="M200 330h34l26 60l70 150l-40 -22l-14 28l-32 -26l-18 30l-26 -28z" fill="{DD}"/>'
    s+=f'<path d="M180 400l-34 120M200 400v118M220 400l34 120" stroke="{P}" stroke-width="5" stroke-linecap="round"/>'
    # 뾰족한 깃
    s+=f'<path d="M200 330L72 196l58 22l-14 -44l70 92h28l70 -92l-14 44l58 -22z" fill="#7B1FA8"/><path d="M200 330l14 -64l70 -92l-14 44l58 -22z" fill="#5C1285"/>'
    s+=f'<path d="M160 284q40 -14 80 0l-12 66q-28 10 -56 0z" fill="{D}"/><path d="M200 279q20 0 40 5l-12 66q-14 5 -28 5z" fill="{DD}"/>'
    s+=f'<path d="M166 300L118 352l44 26" stroke="{DD}" stroke-width="20" fill="none" stroke-linejoin="round" stroke-linecap="round"/><path d="M236 300l66 18l26 -58" stroke="{DD}" stroke-width="20" fill="none" stroke-linejoin="round" stroke-linecap="round"/><circle cx="330" cy="256" r="14" fill="{SK}"/>'
    s+=f'<path d="M332 254q10 -46 -2 -92" stroke="#3FA66B" stroke-width="8" fill="none"/><path d="M336 216l16 -12l-14 -6z" fill="#3FA66B"/>'+rose(328,148,28,'#8E2BD1','#641A9C','#3B0D66')
    s+=f'<path d="M200 22C120 10 82 60 104 110c-26 30 -18 70 8 92l24 -60h128l24 60c26 -22 34 -62 8 -92C318 60 280 10 200 22z" fill="{H}"/>'
    s+=neck()+'<rect x="178" y="262" width="44" height="14" fill="#140823"/>'
    s+=face('#A63CFF','#1A0C28','smirk',skin='#FBE0D8',sd='#E4B2AE',eyes='half',blush='#E88BC0')+brows('#1A0C28','sly')
    s+=f'<path d="M122 206C112 112 150 84 200 84s88 28 78 122l-20 -54l-14 22l-26 -46l-42 34l-32 -10z" fill="{H}"/><path d="M218 128l26 46l14 -22l20 54c8 -76 -12 -106 -44 -116z" fill="#170A24"/>'
    s+=f'<path d="M126 106l-18 -66l36 34l12 -58l28 46l16 -66l16 66l28 -46l12 58l36 -34l-18 66q-74 -30 -148 0z" fill="{G}"/><path d="M200 -4l16 66l28 -46l12 58l36 -34l-18 66q-36 -15 -74 -15z" fill="{GD}"/><path d="M200 50l10 16l-10 16l-10 -16z" fill="{P}"/><path d="M152 70l7 12l-7 12l-7 -12zM248 70l7 12l-7 12l-7 -12z" fill="{P}"/>'
    s+=f'<path d="M184 290a16 15 0 0 1 32 0v8h-6v10h-20v-10h-6z" fill="{G}"/><circle cx="194" cy="291" r="4.5" fill="#140823"/><circle cx="206" cy="291" r="4.5" fill="#140823"/>'
    return s
def freedom():
    H='#E9DFA6';HD='#CDBB72';M='#2CC9A7';MD='#159C82'
    s='<g transform="rotate(-6 200 300)">'
    # 바람 리본
    s+='<path d="M262 300C340 280 350 350 392 330" stroke="#8FF0DA" stroke-width="18" fill="none" stroke-linecap="round"/><path d="M140 316C70 330 70 400 12 384" stroke="#8FF0DA" stroke-width="18" fill="none" stroke-linecap="round"/>'
    s+=f'<path d="M180 440L128 496l-34 -22" stroke="{SK}" stroke-width="25" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M224 440l30 92" stroke="{SD}" stroke-width="25" fill="none" stroke-linecap="round"/>'
    s+='<path d="M108 452q-30 -4 -38 26q18 16 44 8z" fill="#B8742F"/><path d="M76 458q-30 -14 -46 -4q10 10 22 10q-10 6 -8 12q18 4 34 -6z" fill="#fff"/><path d="M240 516l28 -6q26 18 20 36h-40z" fill="#8F551D"/><path d="M276 522q22 -20 42 -16q-6 12 -16 14q10 4 10 10q-16 8 -30 4z" fill="#fff"/>'
    s+=f'<path d="M158 290q42 -16 84 0l-6 62l66 72l-34 24l-30 -12l-32 22l-34 -22l-32 18l-42 -36l66 -66z" fill="{M}"/><path d="M200 282q22 0 42 8l-6 62l66 72l-34 24l-30 -12l-32 22q10 -90 -6 -176z" fill="{MD}"/><path d="M160 344h78v14h-78z" fill="#fff"/>'
    s+=f'<path d="M160 304L92 270L54 206" stroke="{SK}" stroke-width="22" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M240 304l70 -28l40 -62" stroke="{SK}" stroke-width="22" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="158" cy="300" r="21" fill="#fff"/><circle cx="242" cy="300" r="21" fill="#D6F5EC"/>'
    s+=f'<path d="M262 120C340 110 340 180 396 176C372 214 330 206 318 240C306 262 270 256 262 236z" fill="{HD}"/><path d="M262 130c40 4 60 50 100 58c-30 14 -50 8 -62 30c-14 18 -38 14 -40 6z" fill="{H}"/><path d="M136 130C112 150 104 190 112 232q10 14 26 6z" fill="{HD}"/>'
    s+=neck()+face('#17B89A','#8C7A35','open')+brows('#A8944A','up')
    s+=f'<path d="M122 196C110 112 150 88 200 88s92 24 80 112c-8 -38 -30 -62 -60 -74c-30 16 -78 22 -98 70z" fill="{H}"/><path d="M220 126c30 12 52 36 60 74c10 -70 -16 -100 -46 -108c10 14 4 28 -14 34z" fill="{HD}"/>'
    for a,l,c,c2 in((-58,96,'#fff','#D6F5EC'),(-34,118,'#6FE3CB',M),(-10,100,'#fff','#D6F5EC')):
        s+=f'<g transform="translate(148 106) rotate({a})"><path d="M0 0C30 -{l*.3:.0f} 26 -{l*.8:.0f} 0 -{l}C-26 -{l*.8:.0f} -30 -{l*.3:.0f} 0 0z" fill="{c}"/><path d="M0 0C30 -{l*.3:.0f} 26 -{l*.8:.0f} 0 -{l}z" fill="{c2}"/></g>'
    for i in range(5):
        import math
        a=i*72*math.pi/180; s+=f'<circle cx="{148+13*math.cos(a):.1f}" cy="{108+13*math.sin(a):.1f}" r="11" fill="#C9FFF1"/>'
    s+=f'<circle cx="148" cy="108" r="8" fill="{G}"/></g>'
    return s
def midnight():
    N='#24408E';ND='#172B66';H='#1B2350'
    s=f'<path d="M200 60C96 56 78 150 70 250C60 370 30 470 4 540h392C370 470 340 370 330 250C322 150 304 56 200 60z" fill="#3B5FC0"/><path d="M200 60c104 -4 122 90 130 190c10 120 40 220 66 290H280C310 340 300 160 200 60z" fill="#2C4BA3"/>'
    for x,y,r in((62,430,12),(40,500,16),(88,350,9),(340,440,12),(362,510,15),(318,350,9),(86,250,8),(316,260,8)): s+=star(x,y,r,GL)
    s+=f'<path d="M150 290q50 -18 100 0c20 40 70 120 78 250H72c8 -130 58 -210 78 -250z" fill="{N}"/><path d="M200 281q26 0 50 9c20 40 70 120 78 250H220c14 -90 6 -180 -20 -259z" fill="{ND}"/>'
    # 시계 치마
    s+=f'<circle cx="200" cy="446" r="76" fill="{GD}"/><circle cx="200" cy="446" r="66" fill="#FFF6DC"/><path d="M200 380a66 66 0 0 1 0 132z" fill="#F0DFB2"/>'
    s+=''.join(f'<rect x="196" y="386" width="8" height="{17 if i%3==0 else 10}" rx="3" fill="{ND}" transform="rotate({i*30} 200 446)"/>' for i in range(12))
    s+=f'<path d="M193 446l7 -52l7 52zM196 446l4 -40l4 40z" fill="{ND}"/><circle cx="200" cy="446" r="11" fill="{GD}"/>'
    s+=f'<path d="M154 302C110 330 106 366 130 386" stroke="{N}" stroke-width="26" fill="none" stroke-linecap="round"/><path d="M246 302C290 330 294 366 270 386" stroke="{ND}" stroke-width="26" fill="none" stroke-linecap="round"/><circle cx="134" cy="390" r="14" fill="{SK}"/><circle cx="266" cy="390" r="14" fill="{SD}"/>'
    s+=f'<circle cx="118" cy="170" r="36" fill="{H}"/><circle cx="282" cy="170" r="36" fill="#10163A"/>'
    s+=neck()+pearls(arc(160,274,240,274,16,8),7,'#0E1433')+face('#3C8BFF','#0E1433','firm',skin='#F8E1DA',sd='#DDB4B4',eyes='half')+brows('#0E1433','firm')
    s+=f'<path d="M120 204C108 108 150 80 200 80s92 28 80 124c-10 -40 -38 -70 -80 -82c-42 12 -70 42 -80 82z" fill="{H}"/><path d="M200 122c42 12 70 42 80 82c10 -78 -14 -110 -48 -120c6 18 -8 34 -32 38z" fill="#10163A"/>'
    s+=f'<path d="M116 112l-14 -62l34 26l14 -46l26 30h48l26 -30l14 46l34 -26l-14 62q-84 -34 -168 0z" fill="{G}"/><path d="M200 60h24l26 -30l14 46l34 -26l-14 62q-42 -17 -84 -17z" fill="{GD}"/>'
    s+=f'<circle cx="200" cy="48" r="35" fill="{GD}"/><circle cx="200" cy="48" r="27" fill="{ND}"/><path d="M196 50l4 -24l4 24z" fill="{GL}"/><circle cx="200" cy="50" r="5" fill="{GL}"/>'
    for a in(0,90,180,270): s+=f'<circle cx="200" cy="28" r="2.6" fill="{GL}" transform="rotate({a} 200 48)"/>'
    s+=star(200,-2,24,GL)+star(102,48,13,GL)+star(298,48,13,GL)
    return s
ALL=dict(wealth=wealth,honor=honor,beauty=beauty,holiness=holiness,wisdom=wisdom,wickedness=wickedness,freedom=freedom,midnight=midnight)
V=dict(wealth='40 4 320 304',honor='48 34 300 285',beauty='50 24 300 285',holiness='40 -6 320 304',wisdom='40 4 320 304',wickedness='40 -10 320 304',freedom='26 -4 320 304',midnight='35 -26 330 313')
def write():
    for k,f in ALL.items():
        b=f()
        open(f'art/{k}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -40 400 600" width="800" height="1200">{b}</svg>')
        open(f'art/{k}_bust.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{V[k]}" width="640" height="608">{b}</svg>')
if __name__=='__main__': write()
