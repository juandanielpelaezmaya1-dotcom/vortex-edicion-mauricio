"""Iguala una frase regrabada a la voz del resto del video: timbre, volumen y ruido de sala.

Uso: _assets/audio-venv/Scripts/python herramientas/igualar-voz.py <frase.wav> <voz.wav> <salida.wav>
        --ref desde-hasta   tramo de <voz.wav> donde habla la MISMA persona (la referencia)
        --sala desde-hasta  tramo de <voz.wav> sin voz (el aire de la sala, se pone debajo)
        --frase desde-hasta tramo de <frase.wav> que se usa (por defecto todo)
Timbre: el espectro promedio de la frase se lleva al de la referencia (tercios de octava suavizados,
+-8 dB, FIR de fase cero). Volumen: RMS de la voz activa igual al de la referencia.
La salida queda al nivel de la voz: en el manifest va con "ganancia_db" igual al de la voz.
"""
import argparse
import numpy as np, soundfile as sf
from scipy.signal import welch, firwin2, filtfilt, resample_poly

ap = argparse.ArgumentParser()
ap.add_argument("frase"); ap.add_argument("voz"); ap.add_argument("salida")
ap.add_argument("--ref", required=True); ap.add_argument("--sala", required=True); ap.add_argument("--frase", dest="tramo")
a = ap.parse_args()
rango = lambda s: [float(v) for v in s.split("-")]

def leer(p):
    x, sr = sf.read(p, always_2d=True)
    x = x.mean(1)
    return (resample_poly(x, 48000, sr) if sr != 48000 else x), 48000

voz, SR = leer(a.voz); fr, _ = leer(a.frase)
if a.tramo:
    i, j = rango(a.tramo); fr = fr[int(i * SR):int(j * SR)]
i, j = rango(a.ref); ref = voz[int(i * SR):int(j * SR)]
i, j = rango(a.sala); sala = voz[int(i * SR):int(j * SR)]

def activa(x):
    w = int(0.02 * SR); e = np.array([np.sqrt(np.mean(x[k:k + w] ** 2)) for k in range(0, len(x) - w, w)])
    umbral = e.max() * 10 ** (-30 / 20)
    m = np.repeat(e > umbral, w)
    return x[: len(m)][m]

f, pr = welch(activa(ref), SR, nperseg=4096)
_, pf = welch(activa(fr), SR, nperseg=4096)
bandas = 1000 * 2 ** (np.arange(-17, 15) / 3)
g = []
for b in bandas:
    k = (f >= b / 2 ** (1 / 6)) & (f < b * 2 ** (1 / 6))
    g.append(10 * np.log10((pr[k].mean() + 1e-20) / (pf[k].mean() + 1e-20)) if k.any() else 0)
g = np.convolve(np.pad(np.array(g), 1, mode="edge"), np.ones(3) / 3, "valid")
g = np.clip(g - np.median(g), -8, 8)
frec = np.concatenate([[0], bandas[bandas < SR / 2], [SR / 2]]) / (SR / 2)
gan = np.concatenate([[g[0]], g[bandas < SR / 2], [g[-1]]])
fir = firwin2(2047, frec, 10 ** (gan / 20))
y = filtfilt(fir, [1], fr)

rms = lambda x: np.sqrt(np.mean(activa(x) ** 2))
y *= rms(ref) / rms(y)
# aire de la sala debajo, en bucle con cruces suaves
fundido = int(0.05 * SR); cama = np.zeros(len(y)); k = 0
while k < len(y):
    s = sala.copy(); s[:fundido] *= np.linspace(0, 1, fundido); s[-fundido:] *= np.linspace(1, 0, fundido)
    n = min(len(s), len(y) - k); cama[k:k + n] += s[:n]; k += len(s) - fundido
y = y + cama
y[:fundido] *= np.linspace(0, 1, fundido); y[-fundido:] *= np.linspace(1, 0, fundido)
sf.write(a.salida, np.stack([y, y], 1).astype(np.float32), SR)
print("EQ (dB por tercio de octava, 63 Hz-16 kHz):", " ".join(f"{v:+.0f}" for b, v in zip(bandas, g) if 60 < b < 17000))
print("listo:", a.salida)
