# Recorta la prenda (beige) de la pared (gris azulado) por color Lab y saca PNG con alfa suave.
# El color de la prenda no se cambia; solo se limpia el borde contaminado por la pared.
import cv2, numpy as np
from scipy import ndimage as nd
E=0.5
for n, sal in (("DSC09868","frente"),("DSC09869","reves")):
    p = cv2.resize(cv2.imread(f"material/{n}.jpg"),None,fx=E,fy=E,interpolation=cv2.INTER_AREA)
    H,W = p.shape[:2]
    lab = cv2.cvtColor(p,cv2.COLOR_BGR2LAB).astype(np.float32)
    L,a,b = lab[...,0],lab[...,1]-128,lab[...,2]-128
    c = cv2.GaussianBlur(b+a*0.7,(0,0),1.5)
    yh = int((.208 if sal=="frente" else .270)*H)          # donde el gancho entra al cuello
    pr = (c>11)|(L<70); g=(c>6)
    pr[:yh] = g[:yh]; pr[:int(.155*H)] = False
    lb,k = nd.label(pr); pr = lb==(1+np.argmax(nd.sum(pr,lb,range(1,k+1))))
    # se rellenan los huecos que son prenda (etiqueta, brillos); quedan los de brazo-cuerpo
    hu,k = nd.label(~pr); areas = nd.sum(~pr,hu,range(1,k+1)); cen = nd.center_of_mass(~pr,hu,range(1,k+1))
    for i,(A,(y,x)) in enumerate(zip(areas,cen),1):
        etiqueta = sal=="frente" and .24*H<y<.29*H and .40*W<x<.50*W
        if y>yh and (A<2500 or etiqueta): pr[hu==i]=True
    cuerpo = pr.copy(); cuerpo[:yh]=False
    cuerpo = nd.binary_opening(cuerpo,iterations=3)
    cuerpo = cv2.GaussianBlur(cuerpo.astype(np.float32),(0,0),2.5)>.5
    cuerpo = nd.binary_erosion(cuerpo,iterations=2)
    m = cuerpo.copy(); m[:yh+6] |= pr[:yh+6]
    alfa = np.clip(cv2.GaussianBlur(m.astype(np.float32),(0,0),1.0),0,1)
    # color del borde = color del interior mas cercano
    nuc = nd.binary_erosion(m,iterations=3); nuc[:yh] = m[:yh]
    ix = nd.distance_transform_edt(~nuc,return_distances=False,return_indices=True)
    rgb = p[ix[0],ix[1]]
    ys,xs = np.where(alfa>.02); y0,y1,x0,x1 = ys.min(),ys.max()+1,xs.min(),xs.max()+1
    out = np.dstack([rgb,(alfa*255).astype(np.uint8)])[y0:y1,x0:x1]
    xt = 696 if sal=='frente' else 692; out[9:34,xt-16:xt+17,3]=0   # tornillo de la pared
    cv2.imwrite(f"cache/{sal}.png",out); print(sal,out.shape,"origen",x0,y0)
