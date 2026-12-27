# 動物園近照：python3 zoo.py tag 'name:lx,lz,d,yaw,p,h' ... （lx,lz＝動物園自己的座標，公尺；yaw 相對動物園正面）
import sys,json,subprocess,os
S=__import__('os').path.abspath(__file__ + '/../../.work')
tag=sys.argv[1]; V=[]
js="""city.world.W.clean=true; city.world.W.sky.set('clear'); city.world.setMonth?.(5); const b=[...city.sim.buildings.values()].find(b=>b.type=='zoo'); window.__Z=b; return {x:b.x,z:b.z,w:b.w,d:b.d,rot:b.rot}"""
for a in sys.argv[2:]:
    n,r=a.split(':'); f=[float(x) for x in r.split(',')]; lx,lz,d,y,p,h=f[:6]
    V.append({"n":n,"h":h,"f":int(os.environ.get('F','8')),"js":"const b=__Z,a=b.rot*Math.PI/2,lx=%s,lz=%s,c=Math.cos(a),s=Math.sin(a); const X=b.x+b.w/2+(lx*c+lz*s)/16,Zz=b.z+b.d/2+(-lx*s+lz*c)/16; city.world.jump(X,Zz,%s,%s+a,%s);"%(lx,lz,d,y,p)})
o={"w":int(os.environ.get('W','900')),"h":int(os.environ.get('H','620')),"q":os.environ.get('Q','high'),"lux":os.environ.get('LUX','high'),"load":S+"/cities/"+os.environ.get('CITY','deltaF')+".json","bare":1,"tag":tag,"dir":"zoo","js":js,"v":V}
p=S+'/zoo/'+tag+'.json'; json.dump(o,open(p,'w')); r=subprocess.run(['node','tools/pic.js','@'+p],capture_output=True,text=True,timeout=110); print(r.stdout[-700:],r.stderr[-300:])
