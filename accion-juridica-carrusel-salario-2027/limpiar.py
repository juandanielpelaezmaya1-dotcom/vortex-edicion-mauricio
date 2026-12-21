"""Deja solo la figura principal de cada recorte y desvanece el borde de abajo.
Uso: python limpiar.py  (lee cache/recortes/*.png, escribe cache/recortes/*-ok.png)"""
import glob, numpy as np, cv2
from PIL import Image
for f in sorted(glob.glob("cache/recortes/DSC*[0-9].png")):
    im = np.array(Image.open(f)); a = im[..., 3]
    n, lab, st, _ = cv2.connectedComponentsWithStats((a > 40).astype(np.uint8), 8)
    grande = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])
    keep = np.zeros_like(a, bool)
    for k in range(1, n):  # se queda con la figura y con trozos grandes pegados (>4 % del area)
        if k == grande or st[k, cv2.CC_STAT_AREA] > 0.04 * st[grande, cv2.CC_STAT_AREA]: keep |= lab == k
    keep = cv2.dilate(keep.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    a = np.where(keep, a, 0).astype(float)
    h = a.shape[0]; z = int(h * 0.22)
    a[h - z:] *= np.linspace(1, 0, z)[:, None] ** 1.4
    im[..., 3] = a.astype(np.uint8)
    out = Image.fromarray(im); out = out.crop(out.getbbox()); out.save(f[:-4] + "-ok.png"); print(f, out.size)
