# Corazones 3D inflados (azul y ambar de la marca): volumen por Poisson + luz
import numpy as np, cv2
from scipy.sparse import diags; from scipy.sparse.linalg import cg
N=220; y,x=np.mgrid[1.35:-1.35:N*1j,-1.4:1.4:N*1j]
m=((x*x+(y*1.05)**2-1)**3-x*x*(y*1.05)**3)<0
i=-np.ones((N,N),int); i[m]=np.arange(m.sum()); n=m.sum(); from scipy.sparse import coo_matrix
r=[];c=[]
p=np.argwhere(m)
for d in ((0,1),(1,0),(0,-1),(-1,0)):
    q=i[p[:,0]+d[0],p[:,1]+d[1]]; k=q>=0; r+=list(np.arange(n)[k]); c+=list(q[k])
A=diags([np.full(n,4.)],[0]).tocsr()-coo_matrix((np.ones(len(r)),(r,c)),(n,n)).tocsr()
h=np.zeros((N,N)); h[m]=np.sqrt(np.maximum(cg(A,np.ones(n),maxiter=2000)[0],0))
S=720; H=cv2.GaussianBlur(cv2.resize(h,(S,S),interpolation=cv2.INTER_CUBIC),(0,0),5)*S/N
a=np.clip(cv2.GaussianBlur(cv2.resize(m.astype(np.float32),(S,S),interpolation=cv2.INTER_CUBIC),(0,0),1.5)*3-1,0,1)
gy,gx=np.gradient(H); v=np.dstack([-gx,-gy,np.full_like(H,.75)]); v/=np.linalg.norm(v,axis=2,keepdims=True)
def luz(d): d=np.array(d,float); return np.clip(v@(d/np.linalg.norm(d)),0,1)
dif=luz((-.5,-.7,.6)); esp=luz((-.42,-.6,1.0))**38; rim=luz((.8,.6,.15))**3
for nom,osc,bas,cla in (("azul",(6,38,110),(0,104,240),(120,185,255)),("ambar",(190,95,0),(245,162,10),(255,222,130))):
    osc,bas,cla=[np.array(k,float) for k in (osc,bas,cla)]; t=dif[...,None]
    col=np.where(t<.55,osc+(bas-osc)*(t/.55),bas+(cla-bas)*((t-.55)/.45)**1.5)+rim[...,None]*(cla-osc)*.35
    col=col*(1-esp[...,None]*.85)+255*esp[...,None]*.85
    cv2.imwrite(f"material/marca/corazon-{nom}.png",np.dstack([col[...,::-1].clip(0,255),a*255]).astype(np.uint8))
