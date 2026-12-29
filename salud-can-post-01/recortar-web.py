# side-view-woman...: cache/sujeto.png (mujer + perro) y cache/fondo.jpg (ventana desenfocada, sin ellos)
import cv2, numpy as np, onnxruntime as ort, os
im=cv2.resize(cv2.imread("material/side-view-woman-posing-with-her-dog.jpg"),(2240,2240),interpolation=cv2.INTER_AREA)
s=ort.InferenceSession(os.path.expanduser("~/.u2net/birefnet-portrait.onnx"),providers=["CPUExecutionProvider"])
x=cv2.cvtColor(cv2.resize(im,(1024,1024),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2RGB).astype(np.float32)/255
x=((x-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype(np.float32)
a=1/(1+np.exp(-s.run(None,{s.get_inputs()[0].name:x})[-1][0,0].astype(np.float32)))
a=np.clip(cv2.resize(a,(2240,2240),interpolation=cv2.INTER_CUBIC),0,1)
cv2.imwrite("cache/sujeto.png",np.dstack([im,(a*255).astype(np.uint8)]))
# fondo: promedio solo con pixeles que no son ellos (convolucion normalizada), asi no queda halo
p=cv2.resize(im,(560,560),interpolation=cv2.INTER_AREA).astype(np.float32)
w=(cv2.dilate(cv2.resize(a,(560,560)),np.ones((9,9)))<.05).astype(np.float32)
num=np.zeros_like(p);den=np.zeros((560,560),np.float32)
for sg,k in ((13,1),(40,.02),(110,.0004)): num+=k*cv2.GaussianBlur(p*w[...,None],(0,0),sg); den+=k*cv2.GaussianBlur(w,(0,0),sg)
cv2.imwrite("cache/fondo.jpg",cv2.resize(num/den[...,None],(1120,1120),interpolation=cv2.INTER_CUBIC),[1,95])
