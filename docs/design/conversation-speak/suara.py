# Suara contoh: VOICEVOX ENGINE 0.24.1 di 127.0.0.1:50021. Keluaran suara/<kunci>.mp4 (AAC) dan suara.json (lama, detik).
import json,io,wave,urllib.request,urllib.parse,subprocess,time,os
import numpy as np
H=os.path.dirname(os.path.abspath(__file__));U='http://127.0.0.1:50021'
def req(p,q=None,b=None):
    return urllib.request.urlopen(urllib.request.Request(U+p+('?'+urllib.parse.urlencode(q) if q else ''),data=None if q is None else (json.dumps(b).encode() if b is not None else b''),headers={'Content-Type':'application/json'},method='GET' if q is None else 'POST')).read()
for _ in range(90):
    try: sp=json.loads(req('/speakers'));break
    except Exception: time.sleep(2)
ID={k:next(st['id'] for s in sp if s['name']==n for st in s['styles'] if st['name']=='ノーマル') for k,n in dict(s='玄野武宏',m='冥鳴ひまり',a='青山龍星').items()}
L={'s1':'皆さん、こんにちは。お元気ですか。','s2':'私も元気です。ありがとうございます。','s3':'そうですか。じゃ、今日はたくさん話しましょう。','s4':'今日は、約束をします。ミンさん、アンディさんに聞いてください。',
'm1':'アンディさん、日曜日、時間がありますか。','a1':'はい、あります。ミンさんは？','m2':'私は、日曜日はアルバイトです。','a2':'そうですか。リナさんは？時間がありますか？',
'a3':'新宿はどうですか？靴を買いたいです。','a4':'土曜日ですね。大丈夫です。新宿はどうですか？','a5':'よかった。じゃ、あとで電話してくださいね。','a6':'電車で行きます。じゃ、あとで電話してくださいね。',
'a7':'はい、大丈夫です。リナさん、何時に会いましょうか。','a8':'あ、すみません。三時はちょっと。アルバイトがあります。','a9':'私は四時がいいです。でも、駅の前は、人が多いですよ。','a10':'四時、いいですね。じゃ、四時に、駅の前で。','a11':'三時半に終わります。四時に駅の前でどうですか？','a12':'いいですね。じゃ、四時に、本屋の前で。',
's5':'リナさん、新宿で何をしますか。','s6':'白い靴が欲しいんですね。どうして白い靴がいいですか？','s7':'いいですね。何を食べたいですか？','s8':'私は青が好きです。リナさん、よく話せましたね。','s9':'そうですか。いい靴があるといいですね。','s10':'私もラーメンが好きです。リナさん、よく話せましたね。','f1':'三時に、駅の前で会いましょう。','f2':'白い靴が欲しいです。',
's11':'いいですね。おいしい店があるといいですね。'}
import sys
S=24000;D=json.load(open(H+'/suara.json')) if len(sys.argv)>1 else {}
for k,t in L.items():
    if len(sys.argv)>1 and k not in sys.argv[1:]: continue
    i=ID['s' if k[0]=='f' else k[0]];q=json.loads(req('/audio_query',{'text':t,'speaker':i}));print(k,q['kana'])
    q.update(speedScale=.92,intonationScale=1.15,prePhonemeLength=.08,postPhonemeLength=.15,outputSamplingRate=S,outputStereo=False)
    w=wave.open(io.BytesIO(req('/synthesis',{'speaker':i},q)));p=w.readframes(w.getnframes());D[k]=round(len(p)/2/S,2)
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','s16le','-ar',str(S),'-ac','1','-i','-','-af','volume=1.4,alimiter=limit=.9','-ar','44100','-c:a','aac','-b:a','64k','-movflags','+faststart',f'{H}/suara/{k}.mp4'],input=p,check=True)
json.dump(D,open(H+'/suara.json','w'))
