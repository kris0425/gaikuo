# 兩套開源字型做成精簡版：main＝遊戲裡出現過的字，more＝其他常用字（取名字時才會用到）
import sys, glob, os; S=__import__('os').path.abspath(__file__ + '/../../.work'); sys.path.insert(0, S+'/app/py')
from fontTools import subset; from fontTools.ttLib import TTFont; from fontTools.varLib import instancer
R=__import__('os').path.abspath(__file__ + '/../../') + '/'; used=set(chr(c) for c in range(0x20,0x7f))
for f in glob.glob(R+'js/*.js')+[R+'index.html',R+'demo.json',R+'css/ui.css',R+'app/app.js']:
    if os.path.exists(f): used|=set(open(f,encoding='utf8').read())
used={c for c in used if ord(c)>=0x20 and not 0xe000<=ord(c)<0xf900}
used|=set('，。、；：？！「」『』（）《》〈〉…—－～・　％＋－×÷＝／｜＄０１２３４５６７８９°²³→←↑↓✓©')
big=set()
for h in range(0xa4,0xc7):
    for l in list(range(0x40,0x7f))+list(range(0xa1,0xff)):
        try: big.add(bytes([h,l]).decode('big5'))
        except Exception: pass
more={c for c in big if '\u4e00'<=c<='\u9fff'}-used
def rng(cs):
    a=sorted(ord(c) for c in cs); o=[]; i=0
    while i<len(a):
        j=i
        while j+1<len(a) and a[j+1]==a[j]+1: j+=1
        o.append(f'U+{a[i]:X}' if i==j else f'U+{a[i]:X}-{a[j]:X}'); i=j+1
    return ','.join(o)
css=[]
def make(src,name,fam,weight,wght=None):
    for part,cs in (('main',used),('more',more)):
        f=TTFont(src)
        have=set(f.getBestCmap()); keep=[ord(c) for c in cs if ord(c) in have]
        o=subset.Options(); o.flavor='woff2'; o.layout_features=['kern','liga','calt','ccmp','locl','mark','mkmk','palt','vert'] if part=='main' else []; o.name_IDs=[0,1,2,3,4,5,6,13,14]; o.notdef_outline=True; o.hinting=False; o.desubroutinize=True
        s=subset.Subsetter(o); s.populate(unicodes=keep); s.subset(f)
        if wght and 'fvar' in f: f=instancer.instantiateVariableFont(f,{'wght':wght})
        out=f'{R}app/font/{name}-{part}.woff2'; f.flavor='woff2'; f.save(out); print(name,part,len(keep),'字',os.path.getsize(out)//1024,'KB')
        css.append(f"@font-face{{font-family:'{fam}';font-style:normal;font-weight:{weight};font-display:swap;src:url(./{name}-{part}.woff2) format('woff2');unicode-range:{rng(chr(c) for c in keep)}}}")
make(S+'/app/fontsrc/huninn.ttf','huninn','Huninn','400')
make(S+'/app/fontsrc/noto.ttf','notosanstc','Noto Sans TC','400 900',(400,900))
open(R+'app/font/font.css','w').write('/* 粉圓（Huninn）與 Noto Sans TC，SIL Open Font License 1.1，授權全文在同一個資料夾 */\n'+'\n'.join(css)+'\n')
