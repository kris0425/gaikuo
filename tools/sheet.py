import sys
from PIL import Image
out,cols,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); fs=sys.argv[4:]
ims=[Image.open(f).convert('RGB') for f in fs]; ims=[i.resize((w,round(i.height*w/i.width)),Image.LANCZOS) for i in ims]; h=max(i.height for i in ims); r=-(-len(ims)//cols)
W=Image.new('RGB',(cols*(w+8),r*(h+8)),'white')
for k,i in enumerate(ims): W.paste(i,((k%cols)*(w+8),(k//cols)*(h+8)))
W.save(out,quality=90)
