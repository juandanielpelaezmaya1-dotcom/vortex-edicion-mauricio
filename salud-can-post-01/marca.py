# Logo en blanco y en marino, patron en blanco: solo cambia el color, no la forma
from PIL import Image
C="../salud-can-video-01/material/capas/"
L=None
for f in ("simbolo-arriba","simbolo-abajo","wordmark","casa-veterinaria"):
    i=Image.open(C+f+".png"); L=i if L is None else Image.alpha_composite(L,i)
L=L.crop(L.getbbox()); L.thumbnail((900,900)); 
P=Image.open(C+"patron.png"); P.thumbnail((1400,1400))
def tinta(i,c,s): o=Image.new("RGBA",i.size,c+(0,)); o.putalpha(i.getchannel("A")); o.save("material/marca/"+s)
tinta(L,(255,255,255),"logo-blanco.png"); tinta(L,(11,59,107),"logo-marino.png"); tinta(P,(255,255,255),"patron-blanco.png"); print(L.size,P.size)
