from PIL import Image
import numpy as np, potrace, json
from scipy.ndimage import gaussian_filter
im=Image.open('reference-lockup.png').convert('RGB')
S=4
def trace(arr,x0,y0,f,turd,th,h=None):
    """arr=float field(1=ink) at native res -> svg path scaled by f relative to x0,y0"""
    A=np.array(Image.fromarray((arr*255).clip(0,255).astype('uint8')).resize((arr.shape[1]*S,arr.shape[0]*S),Image.LANCZOS)).astype(float)
    A=gaussian_filter(A,S*0.45)
    b=potrace.Bitmap(A<=th*255); H=A.shape[0]
    pl=b.trace(turdsize=turd,alphamax=1.0,opttolerance=0.5)
    p=lambda q:f"{(q.x/S-x0)*f:.2f} {(q.y/S-y0)*f:.2f}"
    d=''
    for c in pl:
        d+='M'+p(c.start_point)
        for s in c.segments:
            d+=('L'+p(s.c)+'L'+p(s.end_point)) if s.is_corner else ('C'+p(s.c1)+' '+p(s.c2)+' '+p(s.end_point))
        d+='Z'
    return d
E0=(100,120,600,610)
a=np.array(im.crop(E0)).astype(float)
g=a[...,1]/254
f=100/448
ox,oy=124-100,140-120
sq=trace(1-g,ox,oy,f,400,0.5)
# outer contour only = largest subpath
subs=[s+'Z' for s in sq.split('Z') if s]
import re
def bb(s):
    n=list(map(float,re.findall(r'-?\d+\.\d+',s)));return (max(n[::2])-min(n[::2]))*(max(n[1::2])-min(n[1::2]))
subs.sort(key=bb,reverse=True)
print([round(bb(s)) for s in subs])
outer=subs[0]; leaf=''.join(subs[1:])
W=(690,185,2025,435)
w=np.array(im.crop(W)).astype(float).mean(2)/254
word=trace(1-w,700-690,198-185,100/222,100,0.5)
json.dump(dict(outer=outer,leaf=leaf,word=word),open('p.json','w'))
print(len(outer),len(leaf),len(word)); print(outer)
mark=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="MANABI"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EB030E"/><stop offset=".5" stop-color="#D00206"/><stop offset="1" stop-color="#AF0002"/></linearGradient></defs><path fill="url(#g)" d="{outer}"/><path fill="#FFF" fill-rule="evenodd" d="{leaf}"/></svg>\n'
open('mark.svg','w').write(mark)
T=(815,460,1925,545)
t=np.array(im.crop(T)).astype(float).mean(2)/254
fm=100/448
tag=trace(1-t,0,0,fm,8,0.5)
# lockup in emblem units (origin emblem top-left 124,140)
u=lambda x,y:((x-124)*fm,(y-140)*fm)
wx,wy=u(700,198); ws=222*fm/100
tx,ty=u(815,460)
def rect(x0,x1,y0,y1): 
    a,b=u(x0,y0); return f'<rect x="{a:.2f}" y="{b:.2f}" width="{(x1-x0)*fm:.2f}" height="{(y1-y0)*fm:.2f}" rx=".4" fill="#E60012"/>'
inner=mark.split('>',1)[1].replace('</svg>\n','')
vbw=(2049-124)*fm
lock=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 {vbw+4:.1f} 104" role="img" aria-label="MANABI 日本語のその先へ、もっと広い世界へ。"><title>MANABI 日本語のその先へ、もっと広い世界へ。</title>{inner}{rect(630,642,169,562)}<g fill="#050505" fill-rule="evenodd"><path transform="translate({wx:.2f} {wy:.2f}) scale({ws:.5f})" d="{word}"/><path transform="translate({tx:.2f} {ty:.2f})" d="{tag}"/></g>{rect(703,807,501,513)}{rect(1945,2049,501,513)}</svg>\n'
open('lockup.svg','w').write(lock)
wv=(2012-700)*100/222
open('word.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {wv:.1f} 100"><path fill-rule="evenodd" d="{word}"/></svg>\n')
print(wv,vbw)
