from chars import *
# 카드 아트: viewBox 0 0 400 400 (얼굴 중심 200,180)
BG=dict(honor=('#F2665E','#D9443F'),wealth=('#7B4BA8','#63388D'),beauty=('#FFC2D6','#FFA6C4'),holiness=('#BFD3FF','#A3BEFA'),wisdom=('#3E58C9','#2F45A8'),wickedness=('#8A43C4','#6E2FA5'),freedom=('#8EE6D1','#6AD3BA'))
def bg(f,kind=0):
    a,b=BG[f]
    s=f'<rect width="400" height="400" fill="{a}"/>'
    if kind==0: s+=f'<circle cx="200" cy="190" r="170" fill="{b}"/>'
    if kind==1: s+=f'<path d="M0 300q100 -60 200 -20t200 -30v150H0z" fill="{b}"/>'
    if kind==2: s+=''.join(f'<path d="M200 200L{-24} -420h48z" transform="rotate(0)" fill="{b}" opacity="0"/>' for _ in (0,))+''.join(f'<path d="M0 0L-38 -320h76z" transform="translate(200 210) rotate({i*45})" fill="{b}"/>' for i in range(8))
    return s
def torso(c,d): return f'<path d="M70 400q4 -112 80 -120h100q76 8 80 120z" fill="{c}"/><path d="M200 280h50q76 8 80 120h-118z" fill="{d}"/>'
def hair(H,HD): return f'<path d="M120 200C108 110 150 84 200 84s92 26 80 116c-10 -38 -34 -60 -66 -70c-30 16 -78 22 -94 70z" fill="{H}"/><path d="M222 122c30 12 50 38 58 78c10 -72 -14 -102 -46 -110c10 14 4 26 -12 32z" fill="{HD}"/>'
def swd(x,y,r,l=200): return f'<g transform="translate({x} {y}) rotate({r})"><path d="M-8 0v-{l}l8 -22l8 22v{l}z" fill="#E9F0F7"/><path d="M0 -{l+22}l8 22v{l}h-8z" fill="#B9C7D8"/><rect x="-30" y="-4" width="60" height="14" rx="7" fill="{G}"/><rect x="-6" y="8" width="12" height="36" rx="5" fill="{GD}"/></g>'
R='#E0303C';RD='#B01A2E'
def honor_01(): # 시계태엽 근위병: 투구+방패
    s=bg('honor',2)+torso('#C7CFDB','#98A5B8')+neck()+face('#5A7BB0','#4A2A1C','firm')+brows('#6B3A20','firm')
    s+=f'<path d="M116 190C112 100 150 78 200 78s88 22 84 112l-28 -26h-112z" fill="{G}"/><path d="M200 78c50 0 88 22 84 112l-28 -26h-56z" fill="{GD}"/><path d="M200 84C190 30 230 6 286 20C276 44 250 44 240 88z" fill="{R}"/><path d="M286 20C276 44 250 44 240 88h-20c4 -34 26 -58 66 -68z" fill="{RD}"/>'
    s+=f'<rect x="196" y="158" width="9" height="46" rx="4" fill="{GD}"/>'
    s+=f'<path d="M96 268h208v132H96z" fill="{R}"/><path d="M200 268h104v132H200z" fill="{RD}"/><path d="M96 262h208v16H96z" fill="{G}"/><circle cx="200" cy="346" r="48" fill="{G}"/>'
    s+=''.join(f'<rect x="191" y="286" width="18" height="18" rx="4" fill="{G}" transform="rotate({i*45} 200 346)"/>' for i in range(8))+'<circle cx="200" cy="346" r="34" fill="#FFF3E2"/><path d="M196 348v-24h8v19l14 8l-4 7z" fill="#8F1226"/>'
    return s
def honor_02():
    s=bg('honor',1)+f'<rect x="58" y="60" width="12" height="340" rx="6" fill="{GD}"/><path d="M70 76h92l-20 36l20 36h-92z" fill="#FFF3E2"/><path d="M84 112l14 -18l14 18l-14 18z" fill="{R}"/>'+torso('#F3F6FB','#C5D0DF')+f'<path d="M160 282h80l-40 60z" fill="{R}"/>'+neck()+face('#3F8F5B','#5B3214','smile')+brows('#8B5523','firm')+hair('#A8672E','#86491A')
    for i in range(5): s+=leaf(140+i*12,116-i*8,28,10,-50+i*8,G)+leaf(260-i*12,116-i*8,28,10,50-i*8,GD)
    return s+swd(332,340,14,210)+f'<circle cx="326" cy="366" r="20" fill="{SK}"/>'
def honor_03():
    s=bg('honor',0)+f'<path d="M268 120C340 110 360 190 330 270q-18 14 -26 -10C306 210 290 170 264 160z" fill="#1E1A33"/>'+torso(R,RD)
    for y in(318,350,382): s+=f'<path d="M160 {y}h80" stroke="{G}" stroke-width="9" stroke-linecap="round"/>'
    s+=neck()+face('#7A5AE0','#14102A','smirk',eyes='half',skin='#E9B48F',sd='#CC8E68')+brows('#14102A','sly')+hair('#2A2547','#1A1633')
    s+=swd(86,392,-24,240)+'<path d="M300 84q-8 -34 10 -32q8 2 8 20q0 -30 14 -28q10 2 4 30q8 -22 18 -16q8 6 -6 34l-10 26h-30q-26 -16 -28 -34q6 -12 20 0z" fill="#fff"/><path d="M304 112h34l-4 14h-30z" fill="#D6C7DE"/>'
    return s
def honor_06():
    s=bg('honor',1)+torso('#8F1226','#6E0B1B')+'<path d="M150 284h100l22 116H128z" fill="#fff"/><path d="M200 284h50l22 116h-72z" fill="#E4DDF0"/>'+neck()+face('#2F7FD1','#3A2219','small')+brows('#5B3A2A','up')+hair('#6E4632','#523120')
    s+='<path d="M122 132q78 -66 156 0q-6 -50 -30 -56q-10 -20 -26 -10q-22 -18 -44 0q-16 -10 -26 10q-24 6 -30 56z" fill="#fff"/><path d="M200 102q42 2 78 30q-6 -50 -30 -56q-10 -20 -26 -10q-10 -9 -22 -9z" fill="#E4DDF0"/>'
    s+='<circle cx="290" cy="326" r="72" fill="#B9C7D8"/><circle cx="290" cy="326" r="56" fill="#F3F7FC"/><path d="M290 270a56 56 0 0 1 0 112z" fill="#D5DFEB"/><circle cx="290" cy="326" r="18" fill="#8F1226"/><circle cx="200" cy="200" r="186" fill="#fff" opacity=".13"/>'
    return s
def wickedness_01():
    s=bg('wickedness',1)+torso('#2E8A55','#1F6B40')+'<path d="M128 400l22 -118l50 60l50 -60l22 118z" fill="#25103F"/>'+neck()+face('#B23CFF','#1A0C28','smirk',eyes='half',skin='#DDE3B8',sd='#B5BE88',blush='#C58BD0')+brows('#1A0C28','sly')
    s+='<path d="M116 180C100 100 140 60 200 74C230 40 280 60 300 40C302 90 296 120 284 184c-6 -30 -30 -44 -60 -48c-40 8 -90 -4 -108 44z" fill="#3FA66B"/><path d="M300 40C302 90 296 120 284 184c-6 -30 -30 -44 -60 -48c40 -10 66 -40 76 -96z" fill="#2E8A55"/>'
    return s+'<path d="M96 400q-12 -60 6 -110" stroke="#1F6B40" stroke-width="10" fill="none"/>'+leaf(96,350,36,14,-60,'#3FA66B')+rose(104,268,42,'#B23CFF','#7B1FA8','#4A0E73')+'<path d="M132 300q12 18 0 26q-12 -8 0 -26z" fill="#C6FF5E"/>'
def wickedness_02():
    s=bg('wickedness',0)+'<path d="M200 60C70 60 104 260 60 400h280C296 260 330 60 200 60z" fill="#1A0C28"/>'+torso('#5C1285','#3F0A60')+neck()+face('#FF4FA0','#1A0C28','smirk',eyes='half',skin='#CDB2F0',sd='#A688D6',blush='#FF6FA8')+brows('#1A0C28','sly')
    s+='<path d="M118 260C96 110 150 76 200 76s104 34 82 184C280 180 240 140 180 116C160 140 124 170 118 260z" fill="#2A1638"/><path d="M180 116c60 24 100 64 102 144c14 -94 -4 -150 -40 -172c4 20 -24 30 -62 28z" fill="#170A24"/>'
    return s+'<path d="M142 80C120 60 116 34 124 14C136 34 154 46 172 58zM258 80C280 60 284 34 276 14C264 34 246 46 228 58z" fill="#E11D74"/><path d="M322 330c-46 -34 -50 -84 -20 -88q16 -1 20 18q4 -19 20 -18c30 4 26 54 -20 88z" fill="#FF4FA0"/><path d="M322 330c46 -34 50 -84 20 -88q-16 -1 -20 18z" fill="#C92C69"/>'
def wickedness_05():
    s=bg('wickedness',2)+torso('#3B1E5C','#25103F')+'<rect x="182" y="240" width="36" height="46" fill="#CFC4B0"/><path d="M122 170c0 -60 36 -84 78 -84s78 24 78 84c0 40 -18 54 -26 62v28h-104v-28c-8 -8 -26 -22 -26 -62z" fill="#FFF6E0"/><path d="M200 86c42 0 78 24 78 84c0 40 -18 54 -26 62v28h-52z" fill="#E2D5B8"/>'
    s+=f'<ellipse cx="168" cy="182" rx="24" ry="27" fill="#25103F"/><ellipse cx="232" cy="182" rx="24" ry="27" fill="#25103F"/><circle cx="168" cy="184" r="9" fill="#C6FF5E"/><circle cx="232" cy="184" r="30" fill="none" stroke="{G}" stroke-width="10"/><circle cx="232" cy="184" r="12" fill="#C6FF5E"/><path d="M200 204l10 18h-20z" fill="#25103F"/><path d="M168 240v20M184 240v20M200 240v20M216 240v20M232 240v20" stroke="#25103F" stroke-width="5"/>'
    s+=f'<path d="M128 112h144l-14 -20v-66H142v66z" fill="#5C1285"/><path d="M200 26h58v66l14 20h-72z" fill="#3F0A60"/><path d="M104 104h192v18H104z" fill="#3F0A60"/><path d="M142 78h116v16H142z" fill="{G}"/>'
    return s+gear(312,330,52,'#FFF6E0','#E2D5B8')
def gear(x,y,r,a,b,n=10):
    return f'<g transform="translate({x} {y})">'+''.join(f'<rect x="{-r*.14:.1f}" y="{-r*1.2:.1f}" width="{r*.28:.1f}" height="{r*.4:.1f}" rx="{r*.05:.1f}" fill="{a if i<n/2+1 else b}" transform="rotate({i*360/n-90:.1f})"/>' for i in range(n))+f'<circle r="{r}" fill="{a}"/><path d="M0 -{r}a{r} {r} 0 0 1 0 {2*r}z" fill="{b}"/><circle r="{r*.42:.1f}" fill="{b}"/><circle r="{r*.28:.1f}" fill="#3B1E5C"/></g>'
def wickedness_06():
    s=bg('wickedness',1)+torso('#25103F','#170A24')+'<path d="M200 330L90 210l62 34l48 40l48 -40l62 -34z" fill="#B01A6E"/>'+neck()+face('#FF3B5C','#140823','firm',eyes='half',skin='#F3D3D6',sd='#D2A0AC')+brows('#E8E0F2','sly')
    s+='<path d="M118 290C92 120 150 80 200 80s108 40 82 210C276 190 246 150 200 126C154 150 124 190 118 290z" fill="#F0EAFA"/><path d="M200 126c46 24 76 64 82 164c18 -116 -6 -168 -40 -192c4 14 -14 28 -42 28z" fill="#C9BCE0"/><path d="M130 112l-8 -62l36 30l20 -44l22 34l22 -34l20 44l36 -30l-8 62q-70 -30 -140 0z" fill="#3B1E5C"/><circle cx="200" cy="88" r="9" fill="#FF3B5C"/>'
    return s+f'<path d="M60 250C120 330 250 300 330 330" stroke="#FF4FA0" stroke-width="6" fill="none"/><rect x="318" y="270" width="26" height="110" rx="10" fill="#FF4FA0"/><path d="M308 262h46v14h-46zM308 374h46v14h-46z" fill="{G}"/>'
def tower(f,b1,b2,roof,roof2): return bg(f,1)+f'<rect x="130" y="140" width="140" height="230" fill="{b1}"/><rect x="200" y="140" width="70" height="230" fill="{b2}"/><path d="M110 360h180v28H110z" fill="{b2}"/><path d="M112 130h176v22H112z" fill="{G}"/><path d="M200 130h88v22h-88z" fill="{GD}"/><path d="M122 130L200 24l78 106z" fill="{roof}"/><path d="M200 24l78 106h-78z" fill="{roof2}"/>'
def clk(x,y,r,h=0,m=0,c='#3B1E5C'): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{GD}"/><circle cx="{x}" cy="{y}" r="{r*.82:.1f}" fill="#FFF6DC"/>'+''.join(f'<rect x="{x-r*.04:.1f}" y="{y-r*.74:.1f}" width="{r*.08:.1f}" height="{r*(.2 if i%3==0 else .12):.1f}" fill="{c}" transform="rotate({i*30} {x} {y})"/>' for i in range(12))+f'<rect x="{x-r*.06:.1f}" y="{y-r*.45:.1f}" width="{r*.12:.1f}" height="{r*.45:.1f}" rx="2" fill="{c}" transform="rotate({h} {x} {y})"/><rect x="{x-r*.045:.1f}" y="{y-r*.64:.1f}" width="{r*.09:.1f}" height="{r*.64:.1f}" rx="2" fill="{c}" transform="rotate({m} {x} {y})"/><circle cx="{x}" cy="{y}" r="{r*.1:.1f}" fill="{GD}"/>'
def wealth_03():
    s=tower('wealth','#FFD75E','#F0B021','#FF9F1C','#E67E0A')+clk(200,216,56)+f'<path d="M170 388v-54a30 30 0 0 1 60 0v54z" fill="#8A5A12"/><circle cx="200" cy="22" r="13" fill="{GL}"/>'
    for x,y in((84,372),(108,352),(120,384),(300,366),(322,384),(286,390),(60,392),(344,360)): s+=f'<circle cx="{x}" cy="{y}" r="17" fill="{GD}"/><circle cx="{x-2}" cy="{y-3}" r="17" fill="{G}"/><circle cx="{x-2}" cy="{y-3}" r="9" fill="{GL}"/>'
    return s
def wickedness_03():
    s=bg('wickedness',1)+'<path d="M150 390l14 -210l-26 -20l34 -14L200 10l28 136l34 14l-26 20l14 210z" fill="#3B1E5C"/><path d="M200 10l28 136l34 14l-26 20l14 210h-50z" fill="#25103F"/>'+clk(200,226,44,-60,-130,'#7B1FA8')
    s+='<path d="M120 390C90 320 180 330 150 280S230 300 250 340S300 340 290 390" stroke="#1F6B40" stroke-width="13" fill="none" stroke-linecap="round"/>'
    return s+rose(118,362,24,'#B23CFF','#7B1FA8','#4A0E73')+rose(286,360,28,'#B23CFF','#7B1FA8','#4A0E73')+rose(152,296,18,'#D98BFF','#9A3BCB','#641A9C')
def honor_04():
    s=bg('honor',2)+f'<path d="M70 350h260v38H70z" fill="#8F1226"/><path d="M96 316h208v36H96z" fill="#B01A2E"/><path d="M136 170h128l-14 148H150z" fill="{G}"/><path d="M200 170h64l-14 148h-50z" fill="{GD}"/><path d="M118 148h164v28H118z" fill="#FFF3E2"/><path d="M160 190h80v96l-40 -24l-40 24z" fill="{R}"/><path d="M200 190h40v96l-40 -24z" fill="{RD}"/>'
    for i in range(6): s+=leaf(152-(i if i<3 else 6-i)*8,128-i*17,32,11,-66+i*14,G)+leaf(248+(i if i<3 else 6-i)*8,128-i*17,32,11,66-i*14,GD)
    return s+star(200,84,36,GL)
def honor_07():
    s=bg('honor',1)+f'<path d="M126 220h148v170H126z" fill="#FFF3E2"/><path d="M200 220h74v170h-74z" fill="#E6CDB0"/><path d="M110 196h28v20h22v-20h28v20h24v-20h28v20h22v-20h28v44H110z" fill="{R}"/><path d="M104 372h192v20H104z" fill="#8F1226"/>'
    s+=f'<g transform="rotate(-28 200 190)"><rect x="140" y="138" width="180" height="64" rx="18" fill="{GD}"/><rect x="140" y="138" width="180" height="32" rx="16" fill="{G}"/><rect x="304" y="128" width="26" height="84" rx="9" fill="{GL}"/><circle cx="146" cy="170" r="36" fill="{GD}"/></g>'
    return s+'<circle cx="338" cy="76" r="26" fill="#fff"/><circle cx="366" cy="52" r="20" fill="#FFE1DC"/><circle cx="362" cy="94" r="16" fill="#fff"/>'+clk(200,300,40)
def honor_05():
    s=bg('honor',2)+f'<circle cx="200" cy="200" r="120" fill="#FFF3E2" opacity=".3"/>'+swd(200,290,0,220)
    for i in range(8): s+=leaf(110-18*(1-abs(i-3.5)/3.5),310-i*26,40,14,-40+i*9,G)+leaf(290+18*(1-abs(i-3.5)/3.5),310-i*26,40,14,40-i*9,GD)
    return s+f'<path d="M150 250q50 34 100 -2l30 40l-34 -4l-10 30l-36 -44l-36 44l-10 -30l-34 4z" fill="{R}"/>'+star(200,70,44,GL)
def wisdom_02():
    s=bg('wisdom',0)+star(80,90,24,G)+star(330,120,18,G)+star(90,310,16,G)
    return s+f'<path d="M130 84h140q0 70 -52 112q52 42 52 112H130q0 -70 52 -112q-52 -42 -52 -112z" fill="#DDF1FF"/><path d="M200 84h70q0 70 -52 112q52 42 52 112h-70z" fill="#B5DBF7"/><path d="M146 130h108q-12 34 -44 58h-20q-32 -24 -44 -58zM138 308q6 -44 62 -52q56 8 62 52z" fill="#2F8CFF"/><rect x="197" y="186" width="6" height="80" fill="#2F8CFF"/><rect x="108" y="62" width="184" height="28" rx="14" fill="{G}"/><rect x="108" y="302" width="184" height="28" rx="14" fill="{GD}"/>'
U={f.__name__:f for f in(honor_01,honor_02,honor_03,honor_06,honor_04,honor_05,honor_07,wealth_03,wickedness_01,wickedness_02,wickedness_03,wickedness_05,wickedness_06,wisdom_02)}
def wu():
    for k,f in U.items(): open(f'art/{k}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="600" height="600">{f()}</svg>')
if __name__=='__main__': wu()
