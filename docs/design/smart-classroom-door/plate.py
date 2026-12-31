# Latar page 1 dari gambar user: isi layar dan tulisan dihapus, laptop dan tanaman dipisah supaya tetap di depan layar.
from PIL import Image, ImageDraw, ImageFilter
im=Image.open('ref.png').convert('RGB');W,H=im.size;px=im.load();src=im.copy();sp=src.load()
def neon(x):
    b=[y for y in range(225,300) if sp[x,y][2]>200 and sp[x,y][0]<140]
    u=(x-835)/835;return 293-52*u*u if not b else None
import math
top=lambda x:297-34*min(1,abs((x-835)/560))**2.6   # tepat di bawah garis neon atas
bot=lambda x:775 if abs(x-835)<330 else 775+ (abs(x-835)-330)/230*2
fg=Image.new('L',(W,H),0);d=ImageDraw.Draw(fg)
f=fg.load()
for x in range(1228,1362):
    for y in range(748,800):
        r,g,b=sp[x,y]
        if g>b*1.12 and g>60:f[x,y]=255
for x in range(279,1394):
    for y in range(int(top(x)),776):
        e=abs(x-836)/557;v=(y-290)/486
        c=(int(2+4*(1-e)),int(24+16*(1-e)*(1-v*.5)),int(62+34*(1-e)*(1-v*.5)))
        gl=math.exp(-(y-top(x))/11)+math.exp(-(776-y)/9)
        c=(c[0],int(c[1]+58*gl),int(c[2]+125*gl))
        a=max(0,min(1,(y-top(x))/6,(776-y)/3,(x-278)/8,(1394-x)/8));o=sp[x,y]
        px[x,y]=tuple(int(o[i]*(1-a)+c[i]*a) for i in range(3))
# papan judul di plafon dihapus (user 21:56 WIB): plafon disambung dari kedua sisinya, kamera tetap
cam=Image.new('L',(W*4,H*4),0);ImageDraw.Draw(cam).rounded_rectangle([797*4,240*4,876*4,275*4],36,fill=255);cam=cam.resize((W,H),Image.LANCZOS).load()
def ceil(x0,x1,y):
    a=int(y);f=y-a;n=x1-x0
    return [sum(sp[x,a][i]*(1-f)+sp[x,a+1][i]*f for x in range(x0,x1))/n for i in range(3)]
for x in range(560,1112):
    u=abs(x-836)/276;t=(x-560)/552;t=t*t*(3-2*t);e=min(1,(x-559)/8,(1112-x)/8)
    for y in range(137,262):
        v=(y-137)/125;yy=max(137,y-5*(1-u*u)*4*v*(1-v)*(.6+.4*v));l,r=ceil(552,560,yy),ceil(1112,1120,yy)
        a=e*min(1,(262-y)/5)*(1-cam[x,y]/255)
        px[x,y]=tuple(round(px[x,y][i]*(1-a)+(l[i]*(1-t)+r[i]*t)*a) for i in range(3))
for y in range(238,262):
    for x in range(794,880):
        r,g,b=px[x,y]
        if b>120 and b-r>22:px[x,y]=(max(r,214),max(g,206),min(b,220)) if b>170 else (r,r,r+8)
lm=Image.new('L',(64,44),0);ImageDraw.Draw(lm).ellipse([9,8,54,35],fill=255);im.paste(src.crop((438,136,502,180)),(804,140),lm.filter(ImageFilter.GaussianBlur(3)))
for y in range(808,866):   # bekas lambang di tutup laptop
    av=lambda x0:[sum(sp[x,yy][i] for x in range(x0,x0+4) for yy in range(y-1,y+2))/12 for i in range(3)]
    l,r=av(400),av(466)
    for x in range(403,467):
        t=(x-403)/64;px[x,y]=tuple(round(l[i]*(1-t)+r[i]*t) for i in range(3))
clean=src.copy();clean.paste(im.crop((403,808,467,866)),(403,808))
import laptop;laptop.fill(px,src,W,H)
big=lambda i:i.resize((W*2,H*2),Image.LANCZOS)
up=big(im).filter(ImageFilter.UnsharpMask(2,60,2));laptop.paste(up,clean,W,H);up.crop((0,274,W*2,H*2)).save('plate.jpg',quality=93)
F=big(src).filter(ImageFilter.UnsharpMask(2,60,2)).convert('RGBA');F.putalpha(big(fg.filter(ImageFilter.GaussianBlur(.7))));F.crop((0,274,W*2,H*2)).save('fg.png')
