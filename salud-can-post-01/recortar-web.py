# Foto de Pexels 28949489 -> cache/web.png (mujer + golden, de cintura para arriba)
import cv2, numpy as np, onnxruntime as ort, os
im=cv2.imread("material/pexels-28949489.jpg")[1908:4658,300:3000]; H,W=im.shape[:2]
s=ort.InferenceSession(os.path.expanduser("~/.u2net/birefnet-portrait.onnx"),providers=["CPUExecutionProvider"])
x=cv2.cvtColor(cv2.resize(im,(1024,1024),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2RGB).astype(np.float32)/255
x=((x-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype(np.float32)
a=1/(1+np.exp(-s.run(None,{s.get_inputs()[0].name:x})[-1][0,0].astype(np.float32)))
a=np.clip(cv2.resize(a,(W,H),interpolation=cv2.INTER_CUBIC),0,1)
cv2.imwrite("cache/web.png",np.dstack([im,(a*255).astype(np.uint8)]))
