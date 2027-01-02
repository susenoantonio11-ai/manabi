"""Tokoh buku 会話. Semua gambar vektor, digambar sendiri oleh MANABI.
orang(nama,x,y,s,...) menggambar satu orang utuh. (x,y) = titik di antara kedua telapak kaki, tinggi badan sekitar 400 satuan.
Menghadap ke kanan, balik=1 menghadap ke kiri. Mulut tertutup (m0) dan terbuka (m1) selalu ada, versi bersuara menggerakkannya."""
KULIT=dict(sawo='#d9a06f',terang='#f4cda6',tua='#eec39c')
G='#111'
LN=f'stroke="{G}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"'
def P(d,c,e=''):return f'<path d="{d}" fill="{c}" {e}/>'
def garis(d,c=G,w=3.2,e=''):return f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" {e}/>'
def ruas(T,c,w,ujung='round'):
    """Lengan atau kaki: garis tebal bertepi hitam, sudutnya melengkung."""
    (a,b),(m,n),(p,q)=T;d=f'M{a} {b}Q{m} {n} {p} {q}' if len(T)==3 and w<0 else f'M{a} {b}L{m} {n}L{p} {q}'
    w=abs(w);return f'<path d="{d}" fill="none" stroke="{G}" stroke-width="{w+6.4}" stroke-linejoin="round" stroke-linecap="{ujung}"/><path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="{ujung}"/>'
def tangan(x,y,c,k=0,r=9.5):
    """Telapak dengan ibu jari. k = arah jari dalam derajat (0 = ke kanan)."""
    return f'<g transform="translate({x} {y}) rotate({k})" {LN}>'+P('M-4 -5C-2 -15 6 -18 9 -14C10 -11 5 -9 5 -5z',c)+P('M-8 -8C0 -11 10 -10 16 -6C20 -3 20 4 15 7C8 11 -2 10 -8 8z',c)+garis('M9 1H16',G,2)+'</g>'
def telapak(x,y,c,k=0):
    """Telapak terbuka untuk melambai."""
    j=''.join(f'<path d="M6 {a}L{l} {b}" stroke="#111" stroke-width="10.4"/><path d="M6 {a}L{l} {b}" stroke="{c}" stroke-width="5.6"/>' for a,b,l in((-6,-11,22),(-2,-4,26),(2,3,26),(6,10,22)))
    return f'<g transform="translate({x} {y}) rotate({k})" fill="none" stroke-linecap="round" stroke-linejoin="round">'+f'<path d="M0 -5L6 -18" stroke="#111" stroke-width="10.4"/>{j}<path d="M0 -5L6 -18" stroke="{c}" stroke-width="5.6"/>'+f'<path d="M-6 -7C0 -10 8 -10 11 -7C13 -2 13 3 11 7C6 10 0 10 -6 7z" fill="{c}" stroke="#111" stroke-width="3"/><path d="M4 -6.5V7L11 6V-6z" fill="{c}"/></g>'
def sepatu(x,y,c,sol='#fff'):return f'<g {LN}>'+P(f'M{x-15} {y-20}H{x+11}C{x+14} {y-12} {x+34} {y-12} {x+36} {y}H{x-16}C{x-18} {y-6} {x-17} {y-14} {x-15} {y-20}z',c)+P(f'M{x-16} {y-4}H{x+36}V{y+2}H{x-16}z',sol,'stroke-width="2.6"')+'</g>'
# lengan: (siku, tangan, arah jari). Bahu dekat (-24,-298), bahu jauh (22,-298)
LENGAN=dict(
 turun=((-36,-246),(-30,-196),80), santai=((-34,-248),(-8,-206),40), lambai=((-54,-262),(-58,-322),-90), lambai2=((60,-282),(74,-338),-80),
 bicara=((-30,-244),(18,-250),-20), bicara2=((44,-250),(72,-272),-30), tunjuk=((-14,-262),(44,-300),-35), tunjuk2=((52,-296),(98,-318),-22), atas2=((54,-318),(70,-378),-70),
 depan=((-34,-246),(4,-212),10), depan2=((36,-246),(14,-210),160), tas=((-40,-250),(-14,-286),-60), pegang2=((42,-246),(56,-222),20), turun2=((32,-246),(30,-196),90),
 dagu=((-20,-246),(12,-318),-70), kipas2=((50,-262),(56,-318),-90), sapu=((-34,-244),(26,-236),-10), sapu2=((44,-256),(52,-286),10), payung=((-22,-244),(30,-256),-70), hp2=((40,-250),(52,-292),-60),
)
KAKI=dict(berdiri=((-13,-96),(-15,-2),(13,-96),(15,-2)), jalan=((-26,-98),(-52,-10),(28,-104),(40,-2)), santai=((-14,-96),(-20,-2),(18,-98),(20,-2)))
def muka(kulit,mata,alis,tua=0,pipi=1):
    o=P('M-30 -378C-31 -346 -20 -331 3 -329C22 -329 33 -344 34 -364C35 -392 20 -406 0 -406C-18 -406 -29 -398 -30 -378z',kulit,LN)
    if pipi:o+='<ellipse cx="2" cy="-349" rx="6" ry="3.6" fill="#e5674f" opacity=".32"/><ellipse cx="28" cy="-350" rx="4" ry="3.4" fill="#e5674f" opacity=".32"/>'
    if mata=='buka':o+='<g class="mt"><ellipse cx="6" cy="-363" rx="2.9" ry="4" fill="#111"/><ellipse cx="25" cy="-363" rx="2.7" ry="4" fill="#111"/></g>'
    elif mata=='senyum':o+=garis('M1 -361q5 -6 10 0',G,2.8)+garis('M20 -361q5 -6 9 0',G,2.8)
    elif mata=='tutup':o+=garis('M1 -363q5 4 10 0',G,2.8)+garis('M20 -363q5 4 9 0',G,2.8)
    elif mata=='kaget':o+='<circle cx="6" cy="-363" r="5.6" fill="#fff" stroke="#111" stroke-width="2.2"/><circle cx="25" cy="-363" r="5.2" fill="#fff" stroke="#111" stroke-width="2.2"/><circle cx="7" cy="-363" r="2.2" fill="#111"/><circle cx="26" cy="-363" r="2.2" fill="#111"/>'
    a={'biasa':'M0 -373q6 -4 12 -1M20 -374q5 -3 10 1','susah':'M0 -371q6 -5 12 -6M20 -377q6 1 10 6','naik':'M0 -377q6 -5 12 -2M20 -379q5 -3 10 1'}[alis]
    o+=garis(a,'#a7a19b' if tua else G,2.8)+garis('M17 -362L20 -352L15 -351',G,2.4)
    if tua:o+=garis('M-1 -352q-3 5 -1 9M31 -352q2 4 0 8M-7 -366l-5 -2M-7 -362l-5 1',G,1.6,'opacity=".6"')
    return o
def mulut(b):
    m0=garis('M8 -343q7 6 14 0',G,2.8);m1=P('M7 -345H23C23 -334 9 -333 7 -345z','#8f2a22',f'stroke="{G}" stroke-width="2.6" stroke-linejoin="round"')+P('M10 -339C13 -342 19 -342 20 -339C18 -335 12 -335 10 -339z','#f0907f')
    if b=='datar':m0=garis('M9 -341h11',G,2.8)
    if b=='sedih':m0=garis('M8 -339q7 -5 13 0',G,2.8)
    return f'<g class="m0"{" style=display:none" if b=="buka" else ""}>{m0}</g><g class="m1"{"" if b=="buka" else " style=display:none"}>{m1}</g>'
telinga=lambda c:P('M-22 -371C-31 -376 -35 -362 -29 -356C-26 -352 -21 -353 -20 -357z',c,LN)+garis('M-27 -366q-3 3 1 6',G,2)
# ---- rambut dan kepala tiap tokoh: (belakang, depan)
def kp_andi(k):
    d=P('M-36 -352C-42 -384 -34 -412 -8 -418C16 -424 38 -410 37 -384C36 -379 34 -377 32 -376C28 -386 20 -390 10 -389C0 -388 -8 -391 -13 -388C-17 -384 -17 -376 -19 -371C-24 -374 -28 -371 -29 -364C-30 -358 -31 -354 -30 -346z','#1a120e',LN)
    return '',d+garis('M-14 -409q9 -6 19 -5','#4a3930',3)
def kp_yama(k):
    b=f'<circle cx="-31" cy="-405" r="16" fill="#c9c6c1" {LN}/>'+garis('M-40 -407q8 -7 17 -2',G,1.8)
    d=P('M-33 -350C-40 -384 -34 -410 -8 -414C16 -418 36 -406 36 -380C28 -384 18 -392 10 -399C2 -388 -8 -382 -18 -378C-20 -370 -26 -366 -27 -360C-28 -354 -29 -352 -33 -350z','#d6d3ce',LN)+garis('M8 -400C-4 -404 -18 -400 -26 -390M8 -400C0 -396 -14 -388 -24 -378',G,1.8)
    return b,d
def kp_kimu(k):
    d=P('M-33 -358C-39 -386 -32 -412 -4 -416C22 -419 38 -404 36 -380L31 -376C30 -386 26 -393 18 -396C6 -392 -8 -392 -16 -390C-19 -384 -18 -376 -20 -371C-25 -374 -28 -368 -28 -360z','#2a1d17',LN)
    d+=f'<g fill="#fff" fill-opacity=".35" stroke="{G}" stroke-width="2.6"><rect x="-3" y="-370" width="17" height="14" rx="4"/><rect x="19" y="-370" width="13" height="14" rx="4"/></g>'+garis('M14 -365h5M-3 -365L-20 -367',G,2.4)
    return '',d
def kp_sari(k):
    c='#e98f5a'
    b=P('M-40 -372C-44 -330 -44 -300 -34 -284C-10 -274 18 -276 30 -288C36 -306 38 -340 36 -368z',c,LN)
    d=P('M-41 -340C-48 -388 -34 -418 -2 -419C28 -420 42 -398 40 -366C40 -346 36 -332 26 -322C34 -310 34 -298 28 -286C8 -272 -20 -274 -36 -286C-42 -304 -40 -326 -41 -340zM-14 -372C-16 -350 -8 -331 8 -329C24 -330 33 -346 34 -366C34 -384 24 -393 9 -393C-6 -393 -13 -386 -14 -372z',c,LN+' fill-rule="evenodd"')
    return b,d+garis('M-26 -318C-10 -308 10 -308 24 -320M-32 -298C-12 -288 10 -290 28 -300',G,2)+P('M-15 -372C-13 -390 -4 -398 9 -398C24 -398 34 -390 35 -372C32 -388 22 -392 9 -392C-4 -392 -12 -386 -15 -372z','#fff',f'stroke="{G}" stroke-width="2"')
def kp_yumi(k):
    b=P('M-28 -398C-56 -404 -62 -372 -52 -340C-50 -330 -44 -326 -40 -330C-34 -350 -30 -370 -22 -384z','#5b3420',LN)+f'<circle cx="-29" cy="-391" r="6" fill="#ffd23f" {LN}/>'
    d=P('M-30 -350C-40 -384 -32 -413 -4 -416C24 -419 38 -402 36 -372C32 -376 30 -384 28 -392C20 -384 6 -380 -10 -383C-16 -380 -16 -374 -19 -370C-25 -374 -28 -368 -27 -360C-24 -352 -25 -345 -24 -340C-28 -342 -29 -346 -30 -350z','#5b3420',LN)+garis('M-12 -407q10 -5 20 -3','#96684a',3)
    return b,d
T=dict(
 andi=dict(k='sawo',baju='#3dbdb0',lengan='#3dbdb0',celana='#2f4d7c',sepatu='#fff',kp=kp_andi,jenis='hudi'),
 yama=dict(k='tua',baju='#b7a4f2',lengan='#b7a4f2',celana='#7a6a5a',sepatu='#8a5a36',kp=kp_yama,jenis='celemek',tua=1,tinggi=.9),
 kimu=dict(k='terang',baju='#33415c',lengan='#33415c',celana='#33415c',sepatu='#3a2519',kp=kp_kimu,jenis='jas',tinggi=1.04),
 sari=dict(k='sawo',baju='#fff',lengan='#fff',celana='#33507e',sepatu='#d9534a',kp=kp_sari,jenis='rok',tinggi=.95),
 yumi=dict(k='terang',baju='#ffd23f',lengan='#ffd23f',celana='#6f94c9',sepatu='#fff',kp=kp_yumi,jenis='kaus',tinggi=.95),
)
def badan(t):
    b=t['baju'];j=t['jenis'];o=''
    if j=='rok':o+=P('M-30 -204H30C36 -150 48 -90 52 -30C20 -20 -20 -20 -52 -30C-48 -90 -36 -150 -30 -204z',t['celana'],LN)+garis('M-14 -190C-18 -150 -22 -90 -26 -30M14 -190C18 -150 22 -90 26 -30',G,1.8,'opacity=".45"')
    o+=P('M-34 -294C-28 -312 -14 -317 0 -317C14 -317 28 -312 33 -294C35 -262 34 -222 34 -186C14 -178 -14 -178 -34 -186C-35 -222 -36 -262 -34 -294z',b,LN)
    if j=='hudi':o+=P('M-24 -310C-26 -326 -16 -330 2 -330C20 -330 28 -324 24 -310C12 -300 -10 -300 -24 -310z','#2fa196',LN)+garis('M-6 -302V-276M10 -302V-280','#fff',3)+P('M-18 -226H20L26 -196H-22z','#2fa196',LN)
    if j=='celemek':o+=P('M-18 -300C-16 -276 18 -276 20 -300L24 -272C32 -266 36 -240 40 -140C16 -130 -14 -130 -38 -140C-36 -240 -32 -264 -22 -272z','#fff6df',LN)+P('M-14 -216H16V-184C6 -176 -6 -176 -14 -184z','#fff',LN)
    if j=='jas':o+=P('M-14 -316L2 -262L18 -316z','#fff',LN)+P('M-2 -308H7L10 -268L2 -256L-5 -268z','#c71925',LN)+garis('M-14 -316L-20 -290L2 -256L22 -290L18 -316M2 -256V-184',G,3)
    if j=='rok':o+=garis('M4 -276V-190',G,2)+''.join(f'<circle cx="4" cy="{y}" r="2" fill="#111"/>' for y in(-260,-240,-220,-200))
    if j=='kaus':o+=P('M-32 -262H33V-244H-33z','#fff',f'stroke="{G}" stroke-width="2.4"')
    return o
def ransel():return P('M-36 -304C-62 -304 -68 -280 -66 -240C-66 -214 -56 -206 -34 -206z','#ff9f4a',LN)+P('M-66 -250H-44V-218H-62z','#e57f27',LN)
def bungkuk_(o,k,x=0,y=-190):return f'<g transform="rotate({k} {x} {y})">{o}</g>'
def orang(n,x,y,s=1,kiri='turun',kanan='turun2',kaki='berdiri',mata='buka',alis='biasa',bibir='senyum',balik=0,bungkuk=0,kepala=0,bawa='',bawa_depan='',tas=0,id=None):
    """kiri = lengan dekat, kanan = lengan jauh. bungkuk = derajat 会釈. bawa = gambar di belakang badan, bawa_depan = di depan tangan."""
    t=T[n];k=KULIT[t['k']];s*=t.get('tinggi',1);a,b,c,d=KAKI[kaki];tw=15 if t['jenis']=='rok' else 27;cl='#3a3a3a' if t['jenis']=='rok' else t['celana']
    bw=''
    for p,q,h in((c,d,13),(a,b,-13)):bw+=ruas(((h,-190),p,(q[0],q[1]-14)),cl,tw)+sepatu(*q,t['sepatu'],'#fff' if t['sepatu']!='#fff' else '#d8d8d2')
    def lg(p,X):
        e,h,r=LENGAN[p];u=(telapak if p.startswith(('lambai','kipas')) else tangan)(*h,k,r);dx,dy=h[0]-e[0],h[1]-e[1];g=(dx*dx+dy*dy)**.5;h2=(h[0]-dx/g*7,h[1]-dy/g*7);return ruas(((X,-296),e,h2),t['lengan'],22,'butt' if 0 else 'round')+u
    kb,kd=t['kp'](k);kpl=f'<g class="kpl">{kb}{telinga(k) if n!="sari" else ""}{muka(k,mata,alis,t.get("tua",0))}{mulut(bibir)}{kd}</g>'
    if n=='sari':leher=''
    else:leher=P('M-11 -338V-314C-6 -304 12 -304 16 -314V-336z',k,LN)
    if kepala:kpl=bungkuk_(kpl,kepala,-4,-326)
    at=bawa+(ransel() if tas else '')+lg(kanan,22)+(leher if t['jenis']!='hudi' else '')+badan(t)
    if t['jenis']=='hudi':at=bawa+(ransel() if tas else '')+lg(kanan,22)+badan(t).replace('Z','Z')+leher
    if tas:at+=garis('M-20 -314C-30 -290 -32 -250 -28 -214',G,12)+garis('M-20 -314C-30 -290 -32 -250 -28 -214','#ff9f4a',6)
    at+=kpl+bawa_depan+lg(kiri,-24)
    if bungkuk:at=bungkuk_(at,bungkuk)
    return f'<g class="orang" data-t="{id or n}" transform="translate({x} {y}) scale({-s if balik else s} {s})">{bw}{at}</g>'
# ---- barang di tangan
def sapu():return garis('M8 -292L66 -40',G,9)+garis('M8 -292L66 -40','#c9975a',4)+P('M58 -66L76 -70L104 -6C88 6 60 8 46 4z','#e3b45e',LN)+garis('M66 -44L62 0M72 -46L78 0M76 -48L92 -4',G,1.8)
def payung(c='#62b9ef'):return garis('M29 -236L38 -500',G,8)+garis('M29 -236L38 -500','#ddd',3)+P('M-94 -410C-84 -474 -20 -510 38 -500C98 -494 142 -450 146 -392C130 -404 108 -404 92 -394C76 -410 50 -412 36 -400C14 -414 -14 -416 -30 -404C-48 -418 -76 -420 -94 -410z',c,LN)+garis('M38 -500C10 -476 -22 -440 -30 -404M38 -500C36 -470 36 -430 36 -400M38 -500C66 -474 88 -434 92 -394',G,2)
def belanja(x=-30,y=-190):return garis(f'M{x-14} {y+16}Q{x} {y-14} {x+14} {y+16}',G,3)+P(f'M{x-26} {y+14}H{x+26}L{x+22} {y+76}H{x-22}z','#fff',LN)+P(f'M{x+6} {y+14}C{x+8} {y-8} {x+24} {y-16} {x+30} {y-20}L{x+22} {y+14}z','#86d06f',LN)
def koper():return garis('M-44 -196q14 -12 28 0',G,4)+P('M-62 -192H2V-142H-62z','#8a5a36',LN)+garis('M-62 -172H2',G,2)

def wajah(n,mata='senyum',bibir='senyum',balik=0,c='#fff'):
    """Potret kepala untuk naskah dan kartu tokoh."""
    return f'<svg class="wj" viewBox="-56 -432 112 112"><rect x="-56" y="-432" width="112" height="112" fill="{c}"/>{orang(n,0,(T[n].get("tinggi",1)-1)*380,1,mata=mata,bibir=bibir,balik=balik)}</svg>'

def botol(x,y):return f'<g transform="translate({x} {y})">'+P('M-9 -34H9V-24L14 -14V34H-14V-14L-9 -24z','#bfe3a8',LN)+P('M-14 -4H14V18H-14z','#fff',LN)+P('M-8 -42H8V-33H-8z','#3f9a5a',LN)+'</g>'
def kotak(x,y):return f'<g transform="translate({x} {y})">'+P('M-34 -12H34L28 20H-28z','#fff',LN)+P('M-38 -22H38V-10H-38z','#ff9f4a',LN)+garis('M-12 -32q5 -8 0 -16M10 -32q5 -8 0 -16',G,2.4)+'</g>'
def payung_besar(c='#62b9ef',z=1.5):return f'<g transform="translate(29 -236) scale({z}) translate(-29 236)">{payung(c)}</g>'
