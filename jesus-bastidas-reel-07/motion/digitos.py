# Digitos sueltos (material/marca/dN.png) en dorado biselado, con la DIN y los colores de la marca.
import os, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
aqui=os.path.dirname(os.path.abspath(__file__))
F="E:/CREALAB 2023/MARCA CORPORATVIA/JESUS BASTIDAS/Recursos/dinnextw1g_blackitalic.otf"
hexa=lambda h: np.array([int(h[i:i+2],16) for i in (1,3,5)],float)/255
def rampa(t,ps):
    xs=[p[0] for p in ps]; cs=np.array([hexa(p[1]) for p in ps])
    return np.dstack([np.interp(t,xs,cs[:,k]) for k in range(3)])
ORO=[(0,"#D9700F"),(.25,"#EA831C"),(.45,"#FFB80E"),(.62,"#FFC20E"),(.85,"#FFD95A"),(1,"#FFF6D0")]
def numero(dig):
    E=2; W,H=760*E,1000*E
    f=ImageFont.truetype(F,800*E); M=Image.new("L",(W,H)); d=ImageDraw.Draw(M)
    x=150*E
    for ch in dig:
        d.text((x,60*E),ch,font=f,fill=255); x+=f.getlength(ch)+14*E
    M=np.asarray(M.resize((W//E,H//E),Image.LANCZOS)).astype(np.float32)/255
    H,W=M.shape; dist=nd.distance_transform_edt(M>.5).astype(np.float32); B=26
    ds=cv2.GaussianBlur(dist,(0,0),1.6); suave=cv2.GaussianBlur(dist,(0,0),5); gy,gx=np.gradient(suave); n=np.hypot(gx,gy)+1e-4; gx/=n; gy/=n
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32); ys=np.where(M.max(1)>.5)[0]; v=(yy-ys[0])/(ys[-1]-ys[0])
    # cara: degradado con reflejos diagonales
    t=.80-.36*v+.13*np.sin((xx*.9+yy*1.5)/170)+.07*np.sin((xx-yy*.6)/67)
    cara=rampa(np.clip(t,.3,.95),ORO)
    luz=(gx*.55+gy*.83)      # la luz entra de arriba a la izquierda
    bis=rampa(np.clip(.52+.46*luz+.05*np.sin(xx/60),0,1),ORO)
    k=np.clip((B-dist)/1.5+.5,0,1)[...,None]
    C=cara*(1-k)+bis*k
    fil=np.exp(-((dist-B)/2.0)**2)[...,None]*.75; C=C*(1-fil)+hexa("#FFF6CF")*fil
    fil=np.exp(-((dist-1)/1.6)**2)[...,None]*.5; C=C*(1-fil)+hexa("#FFE99A")*fil
    # grosor hacia abajo
    out=np.zeros((H,W,3)); A=np.zeros((H,W)); N=46
    for i in range(N,0,-1):
        s=nd.shift(M,(i,i*.28),order=1); q=1-i/N
        c=hexa("#A94F06")*(1-q)+hexa("#D06A0E")*q
        out=out*(1-s[...,None])+c*s[...,None]; A=A+s*(1-A)
    out=out*(1-M[...,None])+C*M[...,None]; A=A+M*(1-A)
    im=Image.fromarray((np.dstack([out,A])*255).clip(0,255).astype(np.uint8)); im=im.crop((150,100,650,760)); print(dig,im.getbbox()); im.save(aqui+f"/../material/marca/d{dig}.png")
import sys
for d in sys.argv[1]: numero(d)
