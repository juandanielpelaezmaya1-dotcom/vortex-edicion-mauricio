# Logo y patron (solo existen en imagen) -> trazados vectoriales. Uso: python vectorizar.py logo|patron
import sys,numpy as np,potrace
from PIL import Image
q=sys.argv[1]; C="../salud-can-video-01/material/capas/"
if q=="logo":
    L=None
    for f in ("simbolo-arriba","simbolo-abajo","wordmark","casa-veterinaria"):
        i=Image.open(C+f+".png"); L=i if L is None else Image.alpha_composite(L,i)
    L=L.crop(L.getbbox()); L=L.resize((1600,round(1600*L.height/L.width)),Image.LANCZOS)
else: L=Image.open(C+"patron.png").resize((1300,round(1300*2102/2200)),Image.LANCZOS)
a=np.pad(np.asarray(L.getchannel("A"))>(127 if q=="logo" else 90),4); k=1000/L.width
p=lambda t:f"{(t.x-4)*k:.1f} {(t.y-4)*k:.1f}"; d=[]
for c in potrace.Bitmap(np.where(a,0,255).astype(np.uint8)).trace(turdsize=6,opttolerance=.4):
    d.append("M"+p(c.start_point))
    for s in c.segments: d.append(("L"+p(s.c)+"L"+p(s.end_point)) if s.is_corner else "C"+p(s.c1)+" "+p(s.c2)+" "+p(s.end_point))
    d.append("Z")
open(f"cache/{q}.path","w").write("".join(d)); print(q,L.size,len("".join(d)))
