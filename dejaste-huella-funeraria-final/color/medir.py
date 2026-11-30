"""Mide cada toma: luma media, p95, saturacion media y calidez (R-B) en 6 cuadros."""
import cv2, numpy as np, sys
def med(path, a, b):
    cap = cv2.VideoCapture(path); fps = cap.get(cv2.CAP_PROP_FPS); r = []
    for t in np.linspace(a + 0.1, b - 0.1, 6):
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(t * fps)); ok, f = cap.read()
        if not ok: continue
        f = cv2.resize(f, (270, 480)).astype(np.float32)
        y = 0.114*f[...,0] + 0.587*f[...,1] + 0.299*f[...,2]
        hsv = cv2.cvtColor(f.astype(np.uint8), cv2.COLOR_BGR2HSV)
        r.append([y.mean(), np.percentile(y, 95), hsv[...,1].mean(), (f[...,2]-f[...,0]).mean()])
    return np.mean(r, axis=0)
if __name__ == '__main__':
    path = sys.argv[1]; cortes = [float(x) for x in sys.argv[2:]]
    for a, b in zip(cortes, cortes[1:]):
        y, p95, s, w = med(path, a, b); print(f'{a:6.2f}-{b:6.2f}  Y={y:5.1f} p95={p95:5.1f} S={s:5.1f} R-B={w:5.1f}')
