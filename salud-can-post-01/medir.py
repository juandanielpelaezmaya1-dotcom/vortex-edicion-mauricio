# Reparto de color de la pieza completa (por tono): azul / ambar / claros y neutros
import cv2,numpy as np
h=cv2.cvtColor(cv2.imread("cache/post-v-b5.png"),cv2.COLOR_BGR2HSV).astype(int); H,S=h[...,0],h[...,1]
az=(H>95)&(H<125)&(S>95); am=(H>8)&(H<32)&(S>120); print("azul %.0f ambar %.0f claros/neutros %.0f"%(100*az.mean(),100*am.mean(),100*(~az&~am).mean()))
