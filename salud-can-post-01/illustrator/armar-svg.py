# Post 01 Salud Can (borrador 5) -> SVG editable para Illustrator. Uso: python illustrator/armar-svg.py
import base64,re,cv2,numpy as np,io
from PIL import Image
b64=lambda f:base64.b64encode(open(f,"rb").read()).decode()
def img(id_,f,x,y,w,h,t=""): return f'<image id="{id_}" x="{x:.2f}" y="{y:.2f}" width="{w:.2f}" height="{h:.2f}"{t} xlink:href="data:image/{"jpeg" if f.endswith("jpg") else "png"};base64,{b64(f)}"/>'
Image.open("cache/ai-fondo.png").convert("RGB").save("cache/ai-fondo.jpg",quality=96,subsampling=0)
def mover(d,k,dx,dy):
    n=[0]
    def f(m): n[0]+=1; return f"{float(m[0])*k+(dx if n[0]%2 else dy):.1f}"
    return re.sub(r"-?\d+\.\d+",f,d)
def corazon(id_,c,x,y,w,g,b):          # desenfoque y sombra ya aplicados; el giro queda editable
    s=cv2.imread(f"material/marca/corazon-{c}.png",-1).astype(np.float32)/255; K=2; n=int(w*K); P=int(100*K)
    s[...,:3]*=s[...,3:]; s=cv2.resize(s,(n,n),interpolation=cv2.INTER_AREA); s=cv2.copyMakeBorder(s,P,P,P,P,cv2.BORDER_CONSTANT)
    if b: s=cv2.GaussianBlur(s,(0,0),b*K)
    a=np.roll(cv2.GaussianBlur(s[...,3],(0,0),13*K),20*K,0)*.4
    o=np.zeros_like(s); o[...,3]=s[...,3]+a*(1-s[...,3]); o[...,:3]=s[...,:3]+np.array([0x5a,0x28,0])/255*(a*(1-s[...,3]))[...,None]
    o[...,:3]/=np.maximum(o[...,3:],1e-4); f=f"cache/ai-{id_}.png"; cv2.imwrite(f,(o.clip(0,1)*255).round().astype(np.uint8))
    return img(id_,f,x-100,y-100,w+200,w+200,f' transform="rotate({g} {x+w/2} {y+w/2})"')
def texto(id_,t,x,y,ps,fam,peso,tam,col,ls=0,ex=""): return f'<text id="{id_}" x="{x}" y="{y}" text-anchor="middle" font-family="{ps}, \'{fam}\'" font-weight="{peso}" font-size="{tam}" letter-spacing="{ls}" fill="{col}"{ex}>{t}</text>'
CM=("CaustenRound-Medium","Causten Round",500); CB=("CaustenRound-Bold","Causten Round",700)
st=lambda L:"".join(f'<stop offset="{o}" stop-color="{c}" stop-opacity="{a}"/>' for o,c,a in L)
logo,pat=open("cache/logo.path").read(),open("cache/patron.path").read()
svg=f'''<?xml version="1.0" encoding="utf-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1080px" height="1350px" viewBox="0 0 1080 1350">
<defs>
<linearGradient id="g_azul" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="1350">{st([(0,"#0068F0",0),(.30,"#0068F0",0),(.41,"#0068F0",.239),(.53,"#0066EC",.769),(.63,"#0062E4",.949),(.80,"#0068F0",1),(1,"#0068F0",1)])}</linearGradient>
<linearGradient id="g_patron" gradientUnits="userSpaceOnUse" x1="0" y1="640" x2="0" y2="960">{st([(0,"#FFFFFF",0),(1,"#FFFFFF",.07)])}</linearGradient>
</defs>
<g id="Fondo_desenfocado">{img("Ventana","cache/ai-fondo.jpg",0,0,1080,1350)}</g>
<g id="Foto_mujer_y_perro">{img("Mujer_y_perro","cache/sujeto.png",-30,0,1120,1120)}</g>
<g id="Degradado_azul"><rect id="Azul" width="1080" height="1350" fill="url(#g_azul)"/></g>
<g id="Patron_dibujos">{"".join(f'<path fill-rule="evenodd" fill="url(#g_patron)" d="{mover(pat,.9,x,565)}"/>' for x in (-810,90,990))}</g>
<g id="Sombra_textos">{img("Sombra","cache/ai-sombra.png",0,0,1080,1350)}</g>
<g id="Textos">
{texto("Mirada","mirada.",540,1019,*CB,282,"#F5A20A",-14.1)}
{texto("Pero_se_entienden","pero se entienden con una",540,813,"Sacramento-Regular","Sacramento",400,104,"#FFFFFF",0,' stroke="#FFFFFF" stroke-width="1.4"')}
{texto("Hay_familias","Hay familias que no hablan,",540,727,*CM,58,"#FFFFFF",-.87)}
{texto("Gracias","Gracias por dejarnos",540,1111,*CM,43,"#FFFFFF",-.43)}
{texto("Cuidar_a_la_tuya","cuidar a la tuya.",540,1162.6,*CB,43,"#FFB52E",-.43)}
</g>
<g id="Logo_Salud_Can"><path id="Logo" fill="#FFFFFF" fill-rule="evenodd" d="{mover(logo,.132,474,1194)}"/></g>
<g id="Corazones">{corazon("Corazon_azul_derecha","azul",910,560,220,18,3)}{corazon("Corazon_azul_izquierda","azul",28,1040,170,-16,0)}{corazon("Corazon_ambar_grande","ambar",850,1120,330,14,5)}{corazon("Corazon_ambar_izquierda","ambar",-50,560,150,-20,4)}</g>
</svg>'''
open("illustrator/salud-can-post-01-editable.svg","w",encoding="utf-8").write(svg); print(round(len(svg)/1e6,1),"MB")
# prueba: misma pieza en navegador, con las fuentes cargadas
ff="".join(f"@font-face{{font-family:'{n}';src:url(../material/fuentes/{f})}}" for n,f in (("CaustenRound-Bold","caustenround-bold.otf"),("CaustenRound-Medium","caustenround-medium.otf"),("Sacramento-Regular","Sacramento-Regular.ttf")))
open("cache/ai-prueba.html","w",encoding="utf-8").write(f"<!doctype html><meta charset=utf-8><style>{ff}body{{margin:0;overflow:hidden}}</style>"+svg.split("?>",1)[1])
