"""Efectos de sonido del Reel 35 (sintetizados, sin licencia de terceros).

Escribe en material/sfx/:
  whoosh.wav  -> los cortes entre tomas
  pop.wav     -> cada palabra clave grande de los subtitulos
  brillo.wav  -> la entrada del titulo de cierre

Uso (desde la raiz del repo): .venv/Scripts/python reel-35-discapacidad/audio/efectos.py
"""
import os
import wave

import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
AQUI = os.path.dirname(os.path.abspath(__file__))
SALIDA = os.path.join(os.path.dirname(AQUI), "material", "sfx")
rng = np.random.default_rng(35)


def escribir(nombre, x):
    os.makedirs(SALIDA, exist_ok=True)
    if x.ndim == 1:
        x = np.stack([x, x], 1)
    x = x / (np.abs(x).max() + 1e-9) * 0.89
    with wave.open(os.path.join(SALIDA, nombre), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())


def bp(x, lo, hi, orden=2):
    return sosfilt(butter(orden, [lo, hi], btype="band", fs=SR, output="sos"), x)


def lp(x, fc, orden=2):
    return sosfilt(butter(orden, fc, btype="low", fs=SR, output="sos"), x)


def whoosh(dur=0.5):
    """Barrido de ruido: el filtro sube y baja, el panorama cruza de izquierda a derecha."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = rng.standard_normal(n + 4000)
    y = np.zeros(n)
    trozo = int(0.008 * SR)
    for i in range(0, n, trozo):
        p = i / n
        c = 250 + 4200 * np.sin(np.pi * p) ** 2
        seg = bp(x[i : i + trozo + 4000], c * 0.55, min(c * 1.7, 20000))
        y[i : i + trozo] = seg[-4000 - trozo : -4000][: len(y[i : i + trozo])]
    # el pico un poco antes del centro: el corte cae en el punto mas fuerte
    env = np.sin(np.pi * (t / dur) ** 0.8) ** 2
    y *= env
    return np.stack([y * np.linspace(1.25, 0.55, n), y * np.linspace(0.55, 1.25, n)], 1)


def pop():
    """Pop suave y corto (gota): seno que baja de tono con un clic filtrado."""
    dur = 0.16
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 900 * np.exp(-t / 0.03) + 420
    fase = 2 * np.pi * np.cumsum(f) / SR
    tono = np.sin(fase) * np.exp(-t / 0.035) * np.minimum(t / 0.002, 1)
    clic = lp(rng.standard_normal(n), 3000) * np.exp(-t / 0.004) * 0.25
    return tono + clic


def brillo():
    """Brillo de campanitas que sube: para el titulo."""
    dur = 1.6
    n = int(dur * SR)
    t = np.arange(n) / SR
    y = np.zeros((n, 2))
    notas = [76, 79, 83, 86, 88, 91]  # mi mayor 7 en el agudo
    for k, m in enumerate(notas):
        f = 440 * 2 ** ((m - 69) / 12)
        ini = int(k * 0.06 * SR)
        tt = t[: n - ini]
        nota = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * 2.01 * f * tt)) * np.exp(-tt / 0.45)
        nota *= np.minimum(tt / 0.003, 1)
        pan = -0.6 + 1.2 * k / (len(notas) - 1)
        y[ini:, 0] += nota * (1 - pan) / 2
        y[ini:, 1] += nota * (1 + pan) / 2
    aire = bp(rng.standard_normal(n), 5000, 14000) * np.sin(np.pi * np.minimum(t / 1.0, 1)) ** 2 * 0.08
    y += aire[:, None]
    return y


if __name__ == "__main__":
    escribir("whoosh.wav", whoosh())
    escribir("pop.wav", pop())
    escribir("brillo.wav", brillo())
    print("listo:", SALIDA)
