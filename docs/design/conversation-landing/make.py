import re,tokoh as t
m=t.mulut
def mulut(b):
    s=m('senyum' if b=='buka' else b)
    return s.replace(' style=display:none','')
t.mulut=mulut
import scenes as s
s.orang=t.orang
import sys
SC={'store':(s.toko,['kasir','andi']),'clinic':(s.klinik,['resep','andi']),'home':(s.rumah,['ibu','andi']),'office':(s.kantor,['kimu','staf']),'radio':(s.radio,['penyiar'])}
out={}
for k,(f,who) in SC.items():
    o=f()
    ids=re.findall(r'data-t="(\w+)"',o)
    print(k,ids,re.findall(r'id="(\w+)"',o)[:3],len(o),file=sys.stderr)
    for n,w in enumerate(ids):
        o=o.replace(f'data-t="{w}"',f'data-p="{n}"',1)
    out[k]=o.replace(' stroke-linejoin="round" stroke-linecap="round"','')
    out[k]=o
import json
json.dump(out,open('scenes.json','w'),ensure_ascii=False)
