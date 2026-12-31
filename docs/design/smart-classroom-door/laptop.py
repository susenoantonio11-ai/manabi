# Laptop dipotong dari gambar user, latarnya disusun ulang, lalu dipasang lagi 85%
from PIL import Image, ImageDraw, ImageFilter
import json
P=[(322.5,758.5),(326,757),(332,757.5),(410,765),(500,774.5),(507,777),(511,783),(544,862),(612,873),(677,884),(680,887),(679.5,892),(670,895.5),(565,916.5),(556,916.5),(384,890),(378,887.5),(374.5,882)]
L=[772,784.5,800,804,838,851,870,922];R=[771,778.5,792,796,830.5,843.5,870,924]
def fill(px,src,W,H):
    m=Image.new('L',(W,H),0);d=ImageDraw.Draw(m);d.polygon(P,fill=255);d.line(P+P[:1],fill=255,width=14)
    d.polygon([(340,866),(560,908),(690,884),(698,898),(566,921),(345,908)],fill=255)
    m=m.filter(ImageFilter.GaussianBlur(2.5)).load();s=src.load()
    def col(x,y):
        y0=int(y);f=y-y0;a=[sum(s[x+k,y0][i] for k in range(-3,4))/7 for i in range(3)];b=[sum(s[x+k,y0+1][i] for k in range(-3,4))/7 for i in range(3)]
        return [a[i]*(1-f)+b[i]*f for i in range(3)]
    for x in range(306,700):
        t=max(0,min(1,(x-312)/383));q=1-(1-t)**1.8
        M=[l*(1-q)+r*q for l,r in zip(L,R)]
        for y in range(772,922):
            a=m[x,y]/255
            if a<=0:continue
            k=next((i for i in range(7) if M[i]<=y<=M[i+1]),6);f=(y-M[k])/(M[k+1]-M[k])
            c1=col(310,L[k]+f*(L[k+1]-L[k]));c2=col(697,R[k]+f*(R[k+1]-R[k]))
            c=[c1[i]*(1-t)+c2[i]*t for i in range(3)]
            px[x,y]=tuple(round(px[x,y][i]*(1-a)+c[i]*a) for i in range(3))
def paste(big,clean,W,H,K=.85,A=(500,905)):
    """big = latar 2x, clean = gambar user tanpa lambang di laptop (1x)"""
    x0,y0,x1,y1=310,745,692,925;w,h=x1-x0,y1-y0
    a=Image.new('L',(w*8,h*8),0);ImageDraw.Draw(a).polygon([((x-x0)*8,(y-y0)*8) for x,y in P],fill=255)
    size=(round(w*2*K),round(h*2*K));c=clean.crop((x0,y0,x1,y1)).resize(size,Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.5,60,2));a=a.resize(size,Image.LANCZOS)
    at=(round((A[0]+(x0-A[0])*K)*2),round((A[1]+(y0-A[1])*K)*2))
    to=lambda x,y:((A[0]+(x-A[0])*K)*2,(A[1]+(y-A[1])*K)*2)
    sh=Image.new('L',big.size,0);d=ImageDraw.Draw(sh);d.polygon([to(*p) for p in((376,884),(560,912),(682,889),(684,896),(562,923),(378,894))],fill=150)
    sh=sh.filter(ImageFilter.GaussianBlur(5));big.paste((70,36,20),(0,0),sh);big.paste(c,at,a)
