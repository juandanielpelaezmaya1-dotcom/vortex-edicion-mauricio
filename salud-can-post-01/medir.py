# Proporcion de color de lo que se ve: diseno visible (sin contar a la persona) y pieza completa
import numpy as np
from PIL import Image
for k in "vh":
    f=np.asarray(Image.open(f"cache/post-{k}-b1.png").convert("RGB")).astype(int); s=np.asarray(Image.open(f"cache/post-{k}-sinfoto.png").convert("RGB")).astype(int)
    def p(a,m): 
        r,g,b=a[...,0],a[...,1],a[...,2]; w=(r>200)&(b>200)&m; o=(r>b+60)&m; n=m.sum(); return "blanco %.0f ambar %.0f azul %.0f"%(100*w.sum()/n,100*o.sum()/n,100*(n-w.sum()-o.sum())/n)
    print(k,f.shape,p(s,abs(f-s).sum(2)<90))
