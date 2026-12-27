import json,hashlib,concurrent.futures as cf,subprocess,sys
B='https://kris0425.github.io/gaikuo/'
def get(u,h=0):
    r=subprocess.run(['curl','-sS','-m','40','--retry','2','-D','-','-o','/dev/stdout',B+u],capture_output=True); d=r.stdout; i=d.find(b'\r\n\r\n')
    while d[i+4:i+9]==b'HTTP/': i=d.find(b'\r\n\r\n',i+4)
    return d[:i].decode('latin1'),d[i+4:]
hd,b=get('files.json'); print(hd.split('\r\n')[0]); m=json.loads(b); print('版本',m['ver'],len(m['files']),'個檔')
bad=[]; types={}
def one(p):
    h,b=get(p); t=[l.split(':',1)[1].strip() for l in h.split('\r\n') if l.lower().startswith('content-type:')][-1:]; ok=hashlib.sha256(b).hexdigest()[:16]==m['files'][p][0]; return p,ok,(t or ['?'])[0],len(b)
with cf.ThreadPoolExecutor(10) as ex:
    for p,ok,t,n in ex.map(one,m['files']):
        types.setdefault(p.rsplit('.',1)[-1],set()).add(t)
        if not ok: bad.append((p,n))
print('內容不同：',bad or '沒有'); print({k:sorted(v) for k,v in types.items()})
for p in ('sw.js','app.webmanifest','icon/icon-180.png','icon/splash-393x852@3.jpg'):
    h,b=get(p); print(p,h.split('\r\n')[0],[l for l in h.split('\r\n') if l.lower().startswith(('content-type','cache-control'))],len(b))
