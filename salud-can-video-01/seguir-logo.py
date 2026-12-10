"""Sigue el simbolo (perro y gato) de la fachada en la toma 23,3-26,33 s.
Imprime [t, centro x, centro y, alto] del simbolo en pixeles del video (1080x1920)."""
import subprocess, sys, numpy as np
from scipy import ndimage
W, H, ESC = 1080, 1920, 4
paso = float(sys.argv[1]) if len(sys.argv) > 1 else 0.1
t = float(sys.argv[2]) if len(sys.argv) > 2 else 23.3
while t < 26.33:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.3f}", "-i", "material/video-salud-can-01.mp4",
                          "-frames:v", "1", "-vf", f"scale={W//ESC}:{H//ESC}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                         capture_output=True).stdout
    im = np.frombuffer(raw, np.uint8).reshape(H // ESC, W // ESC, 3).astype(int)
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    claro = (im.min(axis=2) > 150) & (b >= r - 15)          # lavanda claro, no el amarillo de "Salud"
    claro[:, int(W / ESC * 0.5):] = False
    claro[int(H / ESC * 0.42):, :] = False
    lab, n = ndimage.label(ndimage.binary_closing(claro, iterations=1))
    tam = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
    orden = np.argsort(tam)[::-1][:2]                          # las dos mitades del simbolo
    sel = np.isin(lab, orden + 1)
    ys, xs = np.where(sel)
    print([round(t, 3), round((xs.min() + xs.max()) / 2 * ESC), round((ys.min() + ys.max()) / 2 * ESC), int((ys.max() - ys.min()) * ESC), int((xs.max() - xs.min()) * ESC)])
    t += paso
