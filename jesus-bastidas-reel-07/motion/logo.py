"""Recorta el logo blanco oficial y mide donde cae el del video, para reponerlo exacto sobre el velo."""
import subprocess, sys, cv2, numpy as np
from PIL import Image
im = Image.open("E:/CREALAB 2023/MARCA CORPORATVIA/JESUS BASTIDAS/Recursos/logo blanco png-05.png").convert("RGBA")
im = im.crop(im.getchannel("A").point(lambda v: 255 * (v > 20)).getbbox()); im.save("material/marca/logo-chucho.png"); print("logo", im.size)
b = subprocess.run(["ffmpeg", "-v", "error", "-ss", "13", "-i", "material/reel-07.mp4", "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "gray", "-"], capture_output=True).stdout
g = np.frombuffer(b, np.uint8).reshape(1920, 1080)[120:360].astype(np.float32)
a = np.asarray(im.getchannel("A")).astype(np.float32); mejor = (-1,)
for w in range(480, 560):
    t = cv2.resize(a, (w, round(w * im.height / im.width)), interpolation=cv2.INTER_AREA)
    if t.shape[0] > 238: continue
    _, v, _, p = cv2.minMaxLoc(cv2.matchTemplate(g, t, cv2.TM_CCOEFF_NORMED)); mejor = max(mejor, (v, w, p[0], p[1] + 120))
print("correlacion, ancho, x, y:", mejor)
v, w, x, y = mejor; t = cv2.resize(a, (w, round(w * im.height / im.width))) > 250
print("gris del logo en el video:", np.median(g[y - 120:y - 120 + t.shape[0], x:x + w][t]))
