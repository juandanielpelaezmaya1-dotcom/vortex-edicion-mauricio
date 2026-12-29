# Recorta doctor + gato con birefnet-portrait (onnx directo) -> cache/<foto>.png
import cv2, numpy as np, onnxruntime as ort, os, time
t=time.time(); s=ort.InferenceSession(os.path.expanduser("~/.u2net/birefnet-portrait.onnx"),providers=["CPUExecutionProvider"])
for n,y0 in (("DSC09622",1400),("DSC09620",1500)):
    im=cv2.imread(f"material/{n}.jpg")[y0:y0+3944]; im=cv2.resize(im,(1800,1800),interpolation=cv2.INTER_AREA)
    x=cv2.cvtColor(cv2.resize(im,(1024,1024),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2RGB).astype(np.float32)/255
    x=((x-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype(np.float32)
    a=1/(1+np.exp(-s.run(None,{s.get_inputs()[0].name:x})[-1][0,0].astype(np.float32)))
    a=np.clip(cv2.resize(a,(1800,1800),interpolation=cv2.INTER_CUBIC),0,1)
    cv2.imwrite(f"cache/{n}.png",np.dstack([im,(a*255).astype(np.uint8)])); print(n,round(time.time()-t),"s",flush=True)
