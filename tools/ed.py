# 用法：from ed import E ;  e=E(path); e.r(old,new[,n]); e.save()  —— 每個 old 必須剛好出現 n 次
import sys
class E:
    def __init__(s,p): s.p=p; s.t=open(p,encoding='utf8').read(); s.bad=0
    def r(s,a,b,n=1):
        c=s.t.count(a)
        if c!=n: s.bad+=1; print('✗',s.p.split('/')[-1],'找到',c,'次，要',n,'次：',a[:110].replace('\n','⏎')); return s
        s.t=s.t.replace(a,b); return s
    def save(s):
        if s.bad: print('有',s.bad,'處對不上，沒有寫入',s.p); sys.exit(1)
        open(s.p,'w',encoding='utf8').write(s.t); print('✓ 寫入',s.p.split('/')[-1]); return s
