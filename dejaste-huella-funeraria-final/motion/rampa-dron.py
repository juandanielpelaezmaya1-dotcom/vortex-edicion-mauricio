"""Rampa de velocidad del dron: 5x en el mapa, frena a 1x al llegar a la fachada (s=8),
y sostiene el ultimo cuadro HOLD s para el acercamiento al logo. Mezcla los cuadros que
cubre cada cuadro de salida (estela de velocidad). Salida 59,94 fps a material/dron-rampa.mp4"""
import cv2, numpy as np, subprocess, sys
SRC = 'material/originales/DH-Ipiales-mapa-a-fachada.mp4'; OUT = 'material/dron-rampa.mp4'
# color: mas calido y contrastado (pedido de Mauricio), cerca de las tomas de la sala
COLOR = 'eq=contrast=1.18:saturation=1.35:gamma=0.95,colorbalance=rs=0.04:bs=-0.05:rm=0.05:gm=0.01:bm=-0.04:rh=0.02:bh=-0.03'
V0, S0, S1, HOLD, FPS = 5.0, 5.5, 8.0, 2.2, 60000/1001
cap = cv2.VideoCapture(SRC); sfps = cap.get(cv2.CAP_PROP_FPS)
fr = []
while True:
    ok, f = cap.read()
    if not ok: break
    fr.append(f.astype(np.float32))
n = len(fr); dur = n / sfps
def vel(s):
    if s < S0: return V0
    if s < S1: return V0 + (1 - V0) * (s - S0) / (S1 - S0)
    return 1.0
# integrar t(s)
ss = np.linspace(0, dur, 20000); dt = np.diff(ss) / np.array([vel(x) for x in ss[:-1]])
tt = np.concatenate([[0], np.cumsum(dt)]); T = tt[-1]
print(f'fuente {dur:.2f}s {n} cuadros -> rampa {T:.2f}s + {HOLD}s quieto', file=sys.stderr)
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', '1080x1920',
    '-r', '60000/1001', '-i', '-', '-vf', COLOR, '-c:v', 'libx264', '-crf', '12', '-preset', 'slow', '-pix_fmt', 'yuv420p',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', OUT], stdin=subprocess.PIPE)
k = 0
while True:
    t0, t1 = k / FPS, (k + 1) / FPS
    if t0 >= T + HOLD: break
    a = np.interp(min(t0, T), tt, ss); b = np.interp(min(t1, T), tt, ss)
    i0 = min(int(a * sfps), n - 1); i1 = min(max(int(b * sfps), i0 + 1), n)
    img = np.mean(fr[i0:i1], axis=0) if i1 > i0 else fr[n - 1]
    p.stdin.write(np.clip(img, 0, 255).astype(np.uint8).tobytes()); k += 1
p.stdin.close(); p.wait(); print(f'{k} cuadros, llegada a la fachada en {np.interp(S1, ss, tt):.2f}s', file=sys.stderr)
