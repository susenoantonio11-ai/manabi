"""Tempat kejadian buku 会話, 1000 x 600 satuan, lantai sekitar y = 540. Digambar sendiri oleh MANABI."""
from tokoh import P,garis,LN,G
import math,random
F='font-family="Zen Kaku Gothic New" font-weight="900" text-anchor="middle"'
def R(x,y,w,h,c,e=LN):return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}" {e}/>'
def tx(x,y,s,t,c='#111',e=''):return f'<text x="{x}" y="{y}" font-size="{s}" fill="{c}" {F} {e}>{t}</text>'
O=lambda x,y,r,c,e=LN:f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" {e}/>'
def awan(x,y,s=1,c='#fff'):return f'<path transform="translate({x} {y}) scale({s})" d="M0 0C-26 0 -28 -30 -4 -32C0 -58 44 -62 52 -38C80 -46 96 -4 66 0z" fill="{c}"/>'
def pot(x,y,s=1,b=None):
    o=f'<g transform="translate({x} {y}) scale({s})">'+''.join(P(f'M0 -34C{a} -50 {a*1.5} -80 {a*1.2} -92C{a*.4} -84 0 -60 0 -34z',c,LN) for a,c in((-30,'#3f9a5a'),(30,'#3f9a5a'),(-12,'#56b36f'),(14,'#56b36f')))
    if b:o+=''.join(O(u,v,8,b)+O(u,v,2.6,'#fff6df','') for u,v in((-30,-88),(2,-96),(32,-86)))
    return o+P('M-28 -36H28L20 0H-20z','#c96a3b',LN)+R(-32,-44,64,12,'#d97a49')+'</g>'
def pohon(x,y,s=1,c='#56b36f',c2='#3f9a5a'):return f'<g transform="translate({x} {y}) scale({s})">'+P('M-12 0V-90H12V0z','#8a5a36',LN)+P('M-70 -96C-110 -130 -80 -190 -44 -186C-40 -236 40 -240 48 -190C92 -196 108 -128 68 -98C40 -80 -40 -80 -70 -96z',c,LN)+garis('M-40 -126q18 14 36 0M10 -160q18 14 36 0M0 -112q14 10 28 0',c2,4)+'</g>'
def pagar(x,w,y=440,h=100,c='#cfc6b4'):
    o=R(x,y,w,h,c)
    for j in range(1,4):o+=garis(f'M{x} {y+j*h/4}H{x+w}',G,1.8,'opacity=".45"')
    for j in range(4):
        for i in range(int(w/64)+1):
            u=x+i*64+(32 if j%2 else 0)
            if x<u<x+w:o+=garis(f'M{u} {y+j*h/4}V{y+(j+1)*h/4}',G,1.8,'opacity=".45"')
    return o+R(x-6,y-12,w+12,14,'#e6dfd0')
def jend(x,y,w,h,c='#cfe9f6',k=1,tirai=None):
    o=R(x,y,w,h,c)
    if tirai:o+=P(f'M{x} {y}H{x+w*.3}Q{x+w*.22} {y+h*.6} {x+w*.12} {y+h}H{x}z',tirai,LN)+P(f'M{x+w} {y}H{x+w*.7}Q{x+w*.78} {y+h*.6} {x+w*.88} {y+h}H{x+w}z',tirai,LN)
    elif k:o+=garis(f'M{x+w*.12} {y+h*.5}L{x+w*.34} {y+h*.16}M{x+w*.2} {y+h*.7}L{x+w*.4} {y+h*.4}','#fff',5)
    return o+garis(f'M{x+w/2} {y}V{y+h}')+R(x-6,y+h,w+12,9,'#fff')
def pintu(x,y,no,c='#5f8fb8',w=104,h=196):
    return R(x-8,y-8,w+16,h+8,'#e9e4d8')+R(x,y,w,h,c)+R(x+w*.36,y+26,w*.28,58,'#cfe9f6')+O(x+w-15,y+h*.56,5,'#ffd23f')+R(x+14,y+h*.66,w*.42,11,'#d8d8d2')+R(x+w+16,y+46,40,26,'#fff')+tx(x+w+36,y+66,19,no)+O(x+w+36,y+92,7,'#fff')
def apato(pagi=1):
    """Halaman depan apartemen dua lantai: tangga, kotak surat, pintu."""
    a,b=('#cdeaf8','#fff') if pagi==1 else ('#ffd2a1','#fff1dc') if pagi==0 else ('#c3cedb','#dfe5ec')
    o=R(-600,-400,2200,1000,a,'')
    if pagi==1:o+=O(905,70,38,'#ffd23f')+awan(90,40,1.1)+awan(690,30,.9)+awan(330,-60,1.3)+awan(800,-120,1)
    elif pagi==0:o+=O(880,170,48,'#ff9f4a')+awan(80,90,1.2,b)+awan(620,70,1,b)
    else:o+=awan(60,90,1.5,b)+awan(420,70,1.7,b)+awan(780,96,1.4,b)
    o+=''.join(R(x,y,w,320,c,'opacity=".8"') for x,y,w,c in((760,190,80,'#a9cfe3' if pagi==1 else '#eeb183' if pagi==0 else '#a9b6c6'),(850,240,150,'#b9dbeb' if pagi==1 else '#f3bf95' if pagi==0 else '#b4c0cf')))
    # gedung
    o+=R(40,96,650,420,'#f7e3b8' if pagi else '#f2cf9e')+R(20,70,690,30,'#33507e')+''.join(garis(f'M40 {y}H690',G,1.6,'opacity=".18"') for y in range(124,300,22))
    for i,(x,no) in enumerate(((110,'201'),(320,'202'))):o+=pintu(x,122,no,'#5f8fb8',86,162)
    o+=jend(530,142,110,86,'#fff4cf' if pagi!=1 else '#cfe9f6',1,'#fff')
    o+=R(30,284,670,18,'#e6dfd0')+''.join(garis(f'M{x} 216V284',G,3) for x in range(40,700,22))+garis('M30 214H700',G,8)+garis('M30 214H700','#8fa3b8',3)
    for i,(x,no) in enumerate(((96,'101'),(420,'102'))):o+=pintu(x,328,no,'#c96a3b' if i else '#5c9f63',92,188)
    o+=jend(262,356,112,96,'#fff4cf' if pagi!=1 else '#cfe9f6',1,'#ffd9c2')
    # tangga dan kotak surat
    o+=P('M690 516L816 516V300H784z','#d5dbe2',LN)+''.join(garis(f'M{690+i*13:.0f} {516-i*27}H{790}',G,2.4) for i in range(8))+garis('M676 470L780 238H824V516',G,8)+garis('M676 470L780 238H824V516','#8fa3b8',3)
    o+=R(590,372,76,92,'#e9e4d8')+''.join(R(596+i*34,380+j*40,30,34,'#d00206' if (i,j)==(0,0) else '#8fa3b8')+garis(f'M{602+i*34} {390+j*40}h18','#fff',3) for i in range(2) for j in range(2))
    # tanah
    o+=R(-600,514,2200,90,'#d9d2c3' if pagi else '#d8bd9c')+garis('M-600 514H1600')+garis('M-600 560H1600',G,1.6,'opacity=".3"')+pagar(836,780,430,86)+pagar(-600,632,430,86)
    o+=pot(226,520,.8,'#e5674f')+pot(396,520,.7,'#ffd23f')+pot(562,520,.75,'#b7a4f2')
    return o
def jalan(malam=0):
    """Jalan perumahan siang hari, terik."""
    o=R(-600,-400,2200,1000,'#aee0f7','')+O(150,60,40,'#ffd23f')+''.join(garis(f'M{150+56*math.cos(a):.0f} {60+56*math.sin(a):.0f}L{150+76*math.cos(a):.0f} {60+76*math.sin(a):.0f}','#ff9f4a',7) for a in [i*math.pi/5 for i in range(10)])+awan(560,90,1.5)+awan(830,130,1)
    o+=R(620,200,300,260,'#fbeedd')+P('M590 206L650 120H890L950 206z','#a5503a',LN)+jend(660,250,100,80)+jend(800,250,86,80,'#cfe9f6',1,'#b7dcb9')
    o+=R(60,240,250,220,'#e6ecf1')+P('M36 246L90 170H280L334 246z','#4b6486',LN)+jend(100,280,90,74)+jend(222,280,60,74)
    o+=pohon(430,460,1.25)+pagar(-600,940,410,96,'#e2d8c4')+pagar(560,1040,410,96,'#d7dde3')+pohon(-120,412,1.1)+pohon(1120,412,1.2)
    o+=garis('M560 500V120M530 150H590',G,10)+garis('M560 500V120M530 150H590','#9b8f80',4)+garis('M-600 120Q0 200 560 150Q1060 210 1600 130',G,2.4)+garis('M-600 136Q0 216 560 160Q1060 224 1600 146',G,2.4)
    return o+R(-600,506,2200,100,'#c9ccd0')+garis('M-600 506H1600')+''.join(R(x,556,80,9,'#fff','') for x in range(-580,1600,150))
def hujan(n=170,b=7):
    r=random.Random(b);return ''.join(garis(f'M{x} {y}l-9 30','#fff',3.4,'opacity=".85"') for x,y in((r.randrange(-300,1300),r.randrange(-250,540)) for _ in range(n)))
def genangan():return ''.join(f'<ellipse cx="{x}" cy="{y}" rx="{w}" ry="{w*.16}" fill="#9fb6cc" stroke="#111" stroke-width="2.4"/>' for x,y,w in((230,574,90),(640,584,110),(900,560,60)))
def koridor():
    """Lorong lantai dua, malam. Lampu menyala, kota di luar."""
    o=R(-600,-400,2200,1000,'#26365c','')+''.join(R(x,y,w,340,'#1c2946','')+''.join(R(x+12+i*22,y+16+j*30,11,14,'#ffd23f' if (i*3+j*5+x)%4 else '#3a4d7a','') for i in range(int((w-14)//22)) for j in range(6)) for x,y,w in((560,170,110),(690,230,140),(850,140,130),(1010,210,120),(1150,170,150)))+O(620,84,28,'#fff6df','')
    o+=R(-600,40,1150,480,'#f4e2be')+R(-600,20,1170,26,'#33507e')+pintu(-190,250,'203','#5f8fb8',130,266)+pintu(70,250,'201','#5f8fb8',130,266)+pintu(330,250,'202','#5f8fb8',130,266)+P('M262 46h36l10 22h-56z','#fff',LN)+P('M252 68L170 514H400L308 68z','#fff6c9','opacity=".45"')
    o+=R(-600,514,2200,90,'#b9b2a4')+garis('M-600 514H1600')+''.join(garis(f'M{x} 408V514',G,4) for x in range(566,1600,30))+garis('M552 402H1600',G,12)+garis('M552 402H1600','#8fa3b8',6)+pot(280,518,.72,'#e5674f')
    return o

def teras(x=560,w=420):
    """Atap kecil di depan pintu, tempat berteduh. Dipasang sesudah hujan, jadi di bawahnya kering."""
    return R(x+14,110,12,430,'#9b8f80')+R(x+w-26,110,12,430,'#9b8f80')
def teras_atap(x=560,w=420):return P(f'M{x-20} 112L{x+26} 62H{x+w-26}L{x+w+20} 112z','#33507e',LN)
def hujan_luar(x=560,w=420):
    import re
    return ''.join(m for m in re.findall(r'<path[^>]*/>',hujan()) if not (x-25<float(re.search(r'M(-?\d+) ',m)[1])<x+w+30 and float(re.search(r'M-?\d+ (-?\d+)',m)[1])>40))
def bangku(x,y):return R(x-62,y,124,14,'#c9975a')+R(x-52,y+14,12,200,'#c9975a')+R(x+40,y+14,12,200,'#c9975a')
