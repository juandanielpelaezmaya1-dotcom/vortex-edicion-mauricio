"""Efectos de sonido estilo TikTok / reels sintetizados (sin banco, sin licencia de terceros).

Uso:  _assets/audio-venv/Scripts/python herramientas/efectos-tiktok.py <carpeta de salida>
Deja: pop.wav (burbuja), brillo.wav (destello de campanitas), rayon.wav (rayon de disco),
      boing.wav (resorte de caricatura), dundun.wav (dun dun DUN dramatico), zas.wav (swoosh
      corto y agudo). 48 kHz estereo, picos a -3 dBFS: el volumen se decide en la mezcla (S2).
"""
import sys, os
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

SR = 48000
rng = np.random.default_rng(7)
out = sys.argv[1] if len(sys.argv) > 1 else "efectos"
os.makedirs(out, exist_ok=True)

def t(d): return np.arange(int(d * SR)) / SR
def norm(x, db=-3): return x / (np.abs(x).max() + 1e-9) * 10 ** (db / 20)
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], "band", fs=SR, output="sos"), x)
def lp(x, f, o=4): return sosfilt(butter(o, f, "low", fs=SR, output="sos"), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, "high", fs=SR, output="sos"), x)
def estereo(x, ancho=0.0):
    d = int(ancho * SR); r = np.concatenate([np.zeros(d), x])[: len(x)]
    return np.stack([x, r], 1)
def guardar(n, x): sf.write(os.path.join(out, n + ".wav"), norm(x).astype(np.float32), SR)
def fase(f): return 2 * np.pi * np.cumsum(f) / SR

# pop: burbuja que sube rapido de tono y se corta
tt = t(0.12)
pop = np.sin(fase(380 + 1400 * (tt / 0.12) ** 0.6)) * np.exp(-tt * 45)
pop += 0.3 * hp(rng.standard_normal(len(tt)), 2500) * np.exp(-tt * 300)
guardar("pop", estereo(pop))

# brillo: arpegio de campanitas agudas con cola
d = 1.3; tt = t(d); y = np.zeros(len(tt))
for i, f in enumerate([2093, 2637, 3136, 4186, 3520]):
    o = int(i * 0.06 * SR); tl = tt[: len(tt) - o]
    y[o:] += (np.sin(2 * np.pi * f * tl) + 0.4 * np.sin(2 * np.pi * f * 2.76 * tl)) * np.exp(-tl * 5.5) * (0.9 - i * 0.1)
guardar("brillo", estereo(y, 0.009))

# rayon: rayon de disco, ruido con un tono que baja y vuelve, dos pasadas
d = 0.55; tt = t(d); p = tt / d
f = np.where(p < 0.45, 1200 - 900 * (p / 0.45), 300 + 1300 * (np.clip(p - 0.45, 0, None) / 0.55) ** 1.5)
tono = np.sin(fase(f)) * 0.6 + 0.4 * np.sign(np.sin(fase(f * 0.5)))
ruido = bp(rng.standard_normal(len(tt)), 600, 5000)
env = np.minimum(1, tt / 0.01) * np.exp(-((p - 0.5) ** 2) / 0.12) * (1 - 0.6 * (np.abs(p - 0.45) < 0.03))
rayon = (tono * 0.7 + ruido * 0.5) * env
guardar("rayon", estereo(rayon, 0.004))

# boing: resorte, tono con vibrato que se abre y baja
d = 0.7; tt = t(d)
f = 220 + 160 * np.exp(-tt * 3) + 55 * np.sin(2 * np.pi * 14 * tt) * np.exp(-tt * 2.5)
boing = (np.sin(fase(f)) + 0.3 * np.sin(fase(f * 2))) * np.exp(-tt * 4.5) * np.minimum(1, tt / 0.005)
guardar("boing", estereo(boing))

# dundun: tres golpes de metales graves (dun dun DUN), el ultimo largo y mas fuerte
def stab(dur, f0, amp):
    tl = t(dur)
    x = sum(np.sign(np.sin(2 * np.pi * f0 * h * tl)) * (0.6 / h) for h in (1, 1.5, 2, 3))
    x = lp(x, 1800) * np.minimum(1, tl / 0.012) * np.exp(-tl * (2.2 / dur)) * amp
    x += 0.6 * amp * np.sin(2 * np.pi * f0 / 2 * tl) * np.exp(-tl * 3)
    return x
y = np.zeros(int(2.4 * SR))
for o, dur, f0, amp in [(0, 0.32, 147, 0.7), (0.42, 0.32, 139, 0.7), (0.84, 1.5, 131, 1.0)]:
    s = stab(dur, f0, amp); i = int(o * SR); y[i:i + len(s)] += s
guardar("dundun", estereo(y, 0.006))

# zas: swoosh corto y agudo para cortes rapidos
d = 0.28; tt = t(d); n = rng.standard_normal(len(tt)); y = np.zeros(len(tt)); blk = 256
for i in range(0, len(n), blk):
    fc = 900 * (6 ** (i / len(n)))
    y[i:i + blk] = bp(n[max(0, i - 1024):i + blk], fc * 0.6, min(fc * 1.6, 20000))[-len(n[i:i + blk]):]
y *= np.sin(np.pi * tt / d) ** 2
guardar("zas", estereo(y, 0.01))
print("listo:", out)
