# Corrige la mascara de DSC09713 (no cambia pixeles de la foto, solo el alfa):
# completa la cara de la senora desde su perfil hasta el borde y quita la camara de seguridad de las gafas
import cv2,numpy as np
p=cv2.imread("cache/DSC09713.png",-1); a=p[...,3].astype(np.float32); H,W=a.shape
ys=np.arange(85,716); xs=np.array([1560+np.argmax(a[y,1560:]>200) if (a[y,1560:]>200).any() else np.nan for y in ys])
ok=~np.isnan(xs); xs=np.interp(ys,ys[ok],xs[ok])   # filas sin borde claro (nacimiento del pelo): se interpolan
for y,x in zip(ys,xs): a[y,int(x):]=255
def pol(q): m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[np.array(q,np.int32)],255); return cv2.GaussianBlur(m,(0,0),1.6).astype(np.float32)
m=pol([(1652,690),(1652,708),(1664,724),(1678,731),(1676,742),(1675,756),(1684,770),(1706,780),(1708,796),(1709,812),(1719,836),(1746,857),(1775,864),(1830,868),(1830,690)])
z=np.zeros_like(a); z[716:880,1600:]=1; a=np.where(z>0,m,a)
a*=1-pol([(806,322),(814,334),(819,350),(822,376),(852,376),(852,314),(812,314)])/255
a*=1-pol([(1600,165),(1664,165),(1657,195),(1650,225),(1600,240)])/255   # resto del marco del diploma junto al pelo
p[...,3]=a.clip(0,255); cv2.imwrite("cache/DSC09713-limpio.png",p)
