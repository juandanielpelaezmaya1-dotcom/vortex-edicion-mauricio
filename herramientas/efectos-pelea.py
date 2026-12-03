"""Efectos de sonido de pelea sintetizados (sin banco, sin licencia de terceros).

Uso:  _assets/audio-venv/Scripts/python herramientas/efectos-pelea.py <carpeta de salida>
Deja: barrido.wav, barrido-corto.wav, golpe.wav, impacto.wav, campana.wav, subida.wav,
      boom.wav. 48 kHz estereo. Picos a -3 dBFS: el volumen se decide en la mezcla (S2).
"""
import sys, os
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

SR = 48000
rng = np.random.default_rng(12)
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

def barrido(d, f0, f1):
    n = rng.standard_normal(int(d * SR)); tt = t(d)
    # ruido filtrado con un pasabanda que se mueve: el "fuuu" del aire
    y = np.zeros_like(n); blk = 512
    for i in range(0, len(n), blk):
        p = i / len(n); f = f0 * (f1 / f0) ** p
        y[i:i + blk] = bp(n[max(0, i - 2048):i + blk], f * 0.6, min(f * 1.6, 20000))[-len(n[i:i + blk]):]
    env = np.sin(np.pi * np.clip(tt / d, 0, 1)) ** 1.6
    env *= np.exp(-((tt / d - 0.55) ** 2) / 0.08)
    return estereo(y * env, 0.012)

def golpe(d=0.35):
    tt = t(d)
    cuerpo = np.sin(2 * np.pi * (110 * np.exp(-tt * 18) + 55) * tt) * np.exp(-tt * 22)
    piel = hp(rng.standard_normal(len(tt)), 900) * np.exp(-tt * 70) * 0.7
    return estereo(np.tanh(2.5 * (cuerpo + piel)), 0.004)

def impacto(d=1.4):
    tt = t(d)
    sub = np.sin(2 * np.pi * (70 * np.exp(-tt * 6) + 38) * tt) * np.exp(-tt * 3.2)
    crack = bp(rng.standard_normal(len(tt)), 300, 6000) * np.exp(-tt * 30)
    cola = lp(rng.standard_normal(len(tt)), 400) * np.exp(-tt * 4) * 0.4
    return estereo(np.tanh(1.8 * (sub + 0.6 * crack + cola)), 0.008)

def campana(d=3.0):
    tt = t(d); f = 620
    y = sum(a * np.sin(2 * np.pi * f * r * tt) * np.exp(-tt * k) for r, a, k in
            [(1, 1, 1.1), (2.76, 0.55, 1.8), (5.40, 0.35, 2.6), (8.93, 0.2, 3.5), (0.5, 0.25, 0.9)])
    ataque = hp(rng.standard_normal(len(tt)), 2000) * np.exp(-tt * 120) * 0.4
    # dos toques, como la campana de un ring
    y = y + ataque; d2 = int(0.32 * SR)
    y2 = np.concatenate([np.zeros(d2), y])[: len(y)] * 0.8
    return estereo(y + y2, 0.006)

def subida(d=2.2):
    tt = t(d); n = rng.standard_normal(len(tt))
    y = np.zeros_like(n); blk = 512
    for i in range(0, len(n), blk):
        f = 300 * (8000 / 300) ** (i / len(n)) 
        y[i:i + blk] = bp(n[max(0, i - 2048):i + blk], f * 0.7, min(f * 1.4, 20000))[-len(n[i:i + blk]):]
    tono = np.sin(2 * np.pi * (80 + 300 * (tt / d) ** 2) * tt) * 0.3
    env = (tt / d) ** 2.2
    return estereo((y + tono) * env, 0.01)

def boom(d=2.5):
    tt = t(d)
    sub = np.sin(2 * np.pi * (55 * np.exp(-tt * 2.5) + 30) * tt) * np.exp(-tt * 1.6)
    ruido = lp(rng.standard_normal(len(tt)), 900) * np.exp(-tt * 2.2) * 0.5
    return estereo(np.tanh(1.5 * (sub + ruido)), 0.01)

guardar("barrido", barrido(0.5, 400, 4500))
guardar("barrido-corto", barrido(0.28, 900, 7000))
guardar("golpe", golpe())
guardar("impacto", impacto())
guardar("campana", campana())
guardar("subida", subida())
guardar("boom", boom())
print("efectos en", out)
