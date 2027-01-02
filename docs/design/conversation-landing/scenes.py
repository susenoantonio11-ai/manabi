"""Lima tempat percakapan untuk halaman Daily Conversation. Digambar MANABI, 1000 x 540 satuan."""
import tokoh as t
from tokoh import *
from latar import R,O,tx,pot,jend
def kp_sensei(k):
    d=P('M-32 -360C-38 -388 -32 -414 -6 -421C20 -428 40 -412 37 -384L32 -378C31 -388 27 -394 19 -397C8 -401 -6 -399 -15 -393C-18 -386 -18 -378 -20 -372C-25 -375 -28 -369 -28 -362z','#14100e',LN)
    return '',d+garis('M-16 -410q12 -9 28 -6','#4a4440',2.4)
T['sensei']=dict(k='terang',baju='#1c2552',lengan='#1c2552',celana='#1c2552',sepatu='#15151a',kp=kp_sensei,jenis='jasbuka',tinggi=1.04)
b_=t.badan
def badan(x):
    o=b_(x)
    if x['jenis']=='jasbuka':o+=P('M-14 -316L2 -250L18 -316z','#fff',LN)+garis('M-14 -316L-6 -300L2 -308L10 -300L18 -316',G,2.6)+garis('M-14 -316L-20 -288L2 -250L22 -288L18 -316M2 -250V-184',G,3)
    if x['jenis']=='toko':o+=P('M-26 -300C-20 -270 22 -270 28 -300L36 -186H-35z','#2b6cb0',LN)+R(8,-262,18,11,'#fff',f'stroke="{G}" stroke-width="2"')
    return o
t.badan=badan
def beda(n,asal,**k):T[n]={**T[asal],**k}
beda('kasir','yumi',baju='#fff',lengan='#fff',jenis='toko')
beda('resep','yumi',baju='#bfe0d6',lengan='#bfe0d6',jenis='polos')
beda('ibu','yumi',baju='#f29c8e',lengan='#f29c8e',jenis='celemek',celana='#5d6b8a')
beda('staf','sari',baju='#dbe4f5',lengan='#dbe4f5')
beda('suami','andi',baju='#7fa3d8',lengan='#7fa3d8')
beda('penyiar','kimu',baju='#8b6fc0',lengan='#8b6fc0',jenis='polos')
LENGAN['telp']=((-58,-262),(-34,-338),-75)
W=1000;LT=lambda c,y=470:R(-10,y,1020,90,c,'')+garis(f'M-10 {y}H1010')
def botolan(x,y,n,cs,w=17,h=40):return ''.join(R(x+i*(w+7),y-h,w,h,cs[i%len(cs)],f'stroke="{G}" stroke-width="2.2"')+R(x+i*(w+7)+4,y-h-7,w-8,7,'#fff',f'stroke="{G}" stroke-width="2"') for i in range(n))
def toko(b=(0,0)):
    o=R(-10,-10,1020,560,'#eef4fb','')+R(-10,-260,1020,260,'#dfe8f3','')+''.join(P(f'M{x} -130H{x+150}L{x+170} -108H{x-20}z','#fff',LN) for x in(90,420,750))+garis('M-10 -10H1010')+R(-10,-10,1020,58,'#2b6cb0','')+R(-10,48,1020,9,'#ffd23f','')+R(-10,57,1020,7,'#e5674f','')+garis('M-10 64H1010')
    o+=tx(78,32,30,'コンビニ','#fff')
    # lemari minuman
    o+=R(40,100,330,372,'#dfe9f5')+R(52,112,148,348,'#f7fbff')+R(210,112,148,348,'#f7fbff')
    for j,y in enumerate((188,268,348,428)):
        for x in(60,218):o+=botolan(x,y,5,[['#86d06f','#ffd23f','#62b9ef'],['#ff9f4a','#fff','#86d06f'],['#62b9ef','#e5674f'],['#ffd23f','#b7a4f2','#fff']][j])+garis(f'M{x-6} {y}H{x+138}',G,3)
    o+=garis('M192 250V320M218 250V320',G,6)
    # makanan hangat dan menu di belakang kasir
    o+=R(560,92,400,92,'#fff')+''.join(R(574+i*96,104,82,68,c)+O(615+i*96,134,17,'#fff6df')+P(f'M{600+i*96} 136q15 -18 30 0q-15 14 -30 0z',d,LN) for i,(c,d) in enumerate((('#ffe28a','#d98b3a'),('#ffd0bd','#a5503a'),('#cfe9c4','#e3b45e'),('#cfe3f7','#c96a3b'))))
    o+=R(600,212,112,70,'#3d4757')+R(610,222,74,50,'#22303f')+O(698,236,5,'#ffd23f')+O(698,256,5,'#86d06f')+R(590,282,380,12,'#c9975a')
    o+=LT('#dcd6ca')
    o+=orang('kasir',805,596,1.14,'depan','bicara2',balik=1,bibir='senyum',mata='senyum')
    o+='<g transform="translate(0 62)">'
    # meja kasir
    o+=R(540,352,470,20,'#f3e3c2')+R(552,372,458,150,'#5f8fb8')+R(552,392,458,14,'#ffd23f','')+garis('M552 392H1010M552 406H1010',G,2.4)
    o+=R(868,282,84,54,'#3d4757')+R(876,290,68,34,'#cfe9f6')+R(896,336,26,16,'#3d4757')
    o+=P('M606 318H694L686 352H614z','#fff',LN)+R(600,308,100,12,'#e5674f')+R(630,326,40,15,'#86d06f','stroke="#111" stroke-width="2"')
    o+='</g>'
    o+=orang('andi',450,640,1.2,'santai','bicara2',bibir='buka',tas=1)
    return o
HP='<g transform="translate(-27 -356) rotate(12)">'+R(-8,-24,16,46,'#22303f')+'</g>'
def klinik():
    o=R(-10,-10,1020,560,'#e3f3ee','')+R(60,70,190,130,'#fff')+P('M128 104C140 92 150 104 156 102C162 104 172 92 184 104C194 124 176 136 174 162C170 176 162 166 160 148C158 142 154 142 152 148C150 166 142 176 138 162C136 136 118 124 128 104z','#fff',LN)
    o+=jend(300,80,130,110)+pot(70,474,1.2)+LT('#cfe0d8')+orang('resep',310,530,1.12,'telp','turun2',bibir='buka',bawa_depan=HP)
    o+=R(120,352,380,18,'#fff')+R(130,370,370,160,'#8cc7b4')+R(150,300,84,52,'#3d4757')+R(400,330,56,22,'#fff')
    o+=f'<g>{P("M560 -10H1010V550H500z","#fdf0d5","")}{R(700,70,180,140,"#ffd9a8")}{garis("M700 140H880M790 70V210")}{P("M560 -10L500 550","none",LN)}</g>'+P('M530 470H1010V550H505z','#e3cfa8','')+garis('M509 470H1010')+orang('andi',740,530,1.12,'telp','turun2',balik=1,mata='buka',alis='naik',bawa_depan=HP)
    return o
def rumah():
    o=R(-10,-10,1020,560,'#fdf1dc','')+''.join(garis(f'M{x} -10V470','#ecdcbd',2) for x in range(60,1000,70))
    o+=jend(420,70,190,130,'#cfe9f6',1,'#ffd9c2')+R(60,90,170,384,'#e6ecf3')+garis('M60 220H230')+R(76,130,10,60,'#9fb0c4')+R(76,250,10,80,'#9fb0c4')+R(130,120,60,44,'#ffe28a')+LT('#d9b98c')
    o+=R(330,330,330,16,'#fff')+R(340,346,310,130,'#c9975a')+garis('M443 346V476M546 346V476')+R(560,296,70,34,'#3d4757')+P('M350 330C350 300 430 300 430 330z','#e5674f',LN)
    o+=orang('ibu',300,530,1.12,'dagu','turun2',alis='naik',bibir='buka')+orang('suami',770,530,1.12,'turun','atas2',balik=1,alis='susah',bawa=belanja(-30,-190))
    return o
def kantor():
    o=R(-10,-10,1020,560,'#e9eef6','')+''.join(R(x,60,210,190,'#bfdcf2') +R(x+20,150,50,100,'#9dc3e2','')+R(x+86,120,40,130,'#8db6d8','')+R(x+140,170,48,80,'#9dc3e2','') for x in(60,300,540))+R(800,80,150,190,'#fff')+''.join(garis(f'M{820} {y}h{w}','#9fb0c4',6) for y,w in((116,90),(146,110),(176,70),(206,100)))+LT('#c9cfd9')
    o+=orang('kimu',300,530,1.12,'bicara','turun2',bibir='buka')+orang('staf',660,530,1.14,'depan','depan2',balik=1)+R(632,300,46,60,'#fff')+garis('M640 316h30M640 330h30M640 344h20',G,2)
    o+=R(770,362,250,16,'#c9975a')+R(960,378,16,150,'#c9975a')+R(820,286,110,72,'#3d4757')+R(828,294,94,56,'#cfe9f6')+R(864,350,22,12,'#3d4757')
    return o
def radio():
    o=R(-10,-10,1020,560,'#3a3357','')+''.join(R(x,y,86,86,'#4a4270','stroke="#2b2544" stroke-width="3"') for x in range(20,1000,98) for y in(20,118,216,314))+R(640,70,210,64,'#e5674f')+tx(745,114,34,'放送中','#fff')+LT('#2b2544',440)
    o+=orang('penyiar',430,600,1.25,'bicara','turun2',bibir='buka')+garis('M395 124C390 84 470 76 476 112',G,13)+garis('M395 124C390 84 470 76 476 112','#ddd',5)+R(386,118,22,40,'#ffd23f')
    o+=R(150,400,720,24,'#c9975a')+R(170,424,680,130,'#8a5a36')+garis('M640 400V280L560 220',G,13)+garis('M640 400V280L560 220','#b9c4d8',5)+P('M548 190L578 214L556 240L526 214z','#ddd',LN)+R(700,330,130,70,'#22303f')+''.join(O(724+i*28,352,7,c) for i,c in enumerate(('#86d06f','#ffd23f','#e5674f')))+garis('M716 380h98','#fff',4)
    return o
def telepon2():
    """Menelepon アンディさん: dua tempat dalam satu gambar."""
    o=R(-10,-260,1020,810,'#fdf0d5','')+jend(60,70,150,120,'#cfe9f6',1,'#b7dcb9')+R(40,360,150,110,'#e3b45e')+R(56,330,90,30,'#fff')+pot(160,362,.7)+LT('#e3cfa8')
    o+=orang('sari',300,610,1.15,'telp','turun2',bibir='senyum',bawa_depan=HP)
    o+=P('M567 -260H1010V550H480z','#dcebfa','')+P('M567 -260L480 550','none',LN)+R(620,80,330,120,'#fff')+R(620,80,330,30,'#e5674f')+tx(855,104,22,'アルバイト中','#fff')+''.join(R(640+i*78,126,60,56,c) for i,c in enumerate(('#ffe28a','#cfe9c4','#ffd0bd','#cfe3f7')))+P('M510 470H1010V550H485z','#b9cfe6','')+garis('M489 470H1010')
    o+=orang('andi',730,610,1.15,'telp','turun2',balik=1,alis='susah',bibir='buka',bawa_depan=HP)+R(850,360,170,16,'#fff')+R(860,376,160,160,'#8fa3b8')
    return o
def svg(o,vb='0 0 1000 540'):return f'<svg viewBox="{vb}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{o}</svg>'
def kepala(n,c,balik=0):return f'<svg class="dc-head" viewBox="-54 -438 108 108"><rect x="-54" y="-438" width="108" height="108" fill="{c}"/>{orang(n,0,(T[n].get("tinggi",1)-1)*380,1,mata="senyum",balik=balik)}</svg>'
SC=dict(store=toko,clinic=klinik,home=rumah,office=kantor,radio=radio,call=telepon2)
if __name__=='__main__':
    open('s.html','w').write('<style>body{margin:0;display:grid;grid-template-columns:1fr 1fr;gap:8px}svg{width:100%}</style>'+''.join(svg(f()) for f in SC.values()))
