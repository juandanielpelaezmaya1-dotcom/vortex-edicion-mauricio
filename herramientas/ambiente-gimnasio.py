"""Ambiente de gimnasio de pelea y efecto de patada, sintetizados (sin banco ni licencias).

Uso:  _assets/audio-venv/Scripts/python herramientas/ambiente-gimnasio.py <carpeta> [duracion_s]
Deja: ambiente-gimnasio.wav  saco pesado con combinaciones, paos que estallan, cuerda de saltar
                             por ratos y el aire de la sala, todo con reverberacion de bodega
                             ("al fondo"). Entra y sale con fundido.
      patada.wav             la patada a los paos: silbido corto + chasquido seco + cuerpo grave.
                             El impacto cae a los 0,15 s del archivo.
48 kHz estereo, picos a -3 dBFS: el volumen se decide en la mezcla (S2).
"""
import sys, os
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve

SR = 48000
rng = np.random.default_rng(23)
out = sys.argv[1] if len(sys.argv) > 1 else "efectos"
DUR = float(sys.argv[2]) if len(sys.argv) > 2 else 45.0
os.makedirs(out, exist_ok=True)

def t(d): return np.arange(int(d * SR)) / SR
def norm(x, db=-3): return x / (np.abs(x).max() + 1e-9) * 10 ** (db / 20)
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], "band", fs=SR, output="sos"), x, axis=0)
def lp(x, f, o=4): return sosfilt(butter(o, f, "low", fs=SR, output="sos"), x, axis=0)
def hp(x, f, o=2): return sosfilt(butter(o, f, "high", fs=SR, output="sos"), x, axis=0)
def guardar(n, x): sf.write(os.path.join(out, n + ".wav"), norm(x).astype(np.float32), SR)

def reverb(x, cola=0.9, mezcla=0.45):
    """Sala grande: ruido con caida exponencial, distinto en cada canal."""
    n = int(cola * SR); tt = np.arange(n) / SR
    ir = [lp(rng.standard_normal(n), 5000) * np.exp(-tt * 6.5 / cola) for _ in range(2)]
    ir = [i / np.sqrt(np.sum(i ** 2)) for i in ir]
    seco = x if x.ndim == 2 else np.stack([x, x], 1)
    mojado = np.stack([fftconvolve(seco[:, c], ir[c])[: len(seco)] for c in range(2)], 1)
    return seco * (1 - mezcla) + mojado * mezcla * 3

def saco(amp):
    tt = t(0.28)
    cuerpo = np.sin(2 * np.pi * (75 + 40 * np.exp(-tt * 30)) * tt) * np.exp(-tt * 18)
    cuero = bp(rng.standard_normal(len(tt)), 250, 1600) * np.exp(-tt * 60)
    cadena = bp(rng.standard_normal(len(tt)), 3000, 7000) * np.exp(-((tt - 0.05) ** 2) / 0.002) * 0.08
    return (cuerpo * 0.9 + cuero * 0.6 + cadena) * amp

def pao(amp):
    tt = t(0.12)
    return (hp(rng.standard_normal(len(tt)), 1400) * np.exp(-tt * 140) + 0.4 * np.sin(2 * np.pi * 180 * tt) * np.exp(-tt * 40)) * amp

def soga(amp):
    tt = t(0.05)
    return hp(rng.standard_normal(len(tt)), 2500) * np.exp(-tt * 200) * amp

def poner(pista, s, en, pan):
    i = int(en * SR)
    if i >= len(pista): return
    s = s[: len(pista) - i]
    pista[i:i + len(s), 0] += s * np.sqrt(1 - pan)
    pista[i:i + len(s), 1] += s * np.sqrt(pan)

amb = np.zeros((int(DUR * SR), 2))
# saco pesado: combinaciones de 2-4 golpes cada 1-2,5 s, en un punto fijo de la sala
x = 0.4
while x < DUR:
    for k in range(rng.integers(2, 5)):
        poner(amb, saco(rng.uniform(0.6, 1.0)), x, 0.3)
        x += rng.uniform(0.16, 0.3)
    x += rng.uniform(0.9, 2.4)
# paos: alguien sosteniendo paos en el otro lado
x = 1.3
while x < DUR:
    for k in range(rng.integers(1, 4)):
        poner(amb, pao(rng.uniform(0.4, 0.75)), x, 0.75)
        x += rng.uniform(0.2, 0.35)
    x += rng.uniform(1.5, 3.5)
# cuerda de saltar por ratos
x = 6.0
while x < DUR:
    largo = rng.uniform(4, 8)
    for k in range(int(largo * 2.3)):
        poner(amb, soga(0.25), x + k / 2.3, 0.55)
    x += largo + rng.uniform(5, 10)
# aire de la sala
aire = lp(np.cumsum(rng.standard_normal((len(amb), 2)), axis=0) * 0.02, 900)
aire -= lp(aire, 40)
amb = reverb(amb, 1.1, 0.5) + aire * 0.15
env = np.minimum(1, t(DUR) / 1.0) * np.minimum(1, (DUR - t(DUR)) / 1.5)
guardar("ambiente-gimnasio", amb * env[:, None])

# patada: silbido 0,15 s + impacto
tt = t(0.6)
silbido = np.zeros(len(tt)); n = rng.standard_normal(len(tt))
m = int(0.15 * SR)
for i in range(0, m, 256):
    fc = 500 * (8 ** (i / m))
    silbido[i:i + 256] = bp(n[max(0, i - 1024):i + 256], fc * 0.6, min(fc * 1.7, 20000))[-len(n[i:i + 256]):]
silbido[:m] *= (np.arange(m) / m) ** 2
silbido[m:] = 0
ti = tt[m:] - tt[m]
golpe = np.zeros(len(tt))
golpe[m:] = (hp(rng.standard_normal(len(ti)), 1800) * np.exp(-ti * 90) * 1.2
             + np.sin(2 * np.pi * (95 + 60 * np.exp(-ti * 25)) * ti) * np.exp(-ti * 12)
             + bp(rng.standard_normal(len(ti)), 300, 1200) * np.exp(-ti * 35) * 0.6)
guardar("patada", reverb(silbido * 0.35 + golpe, 0.5, 0.25))
print("listo:", out)
