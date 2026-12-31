"""Efectos del reel (material/efectos.wav): estallidos de montaje.json, cortinas y rodillo del 2027.
Los estallidos se sintetizan aqui (golpe grave + crepitar), sin licencias de terceros.
Uso: ../.venv/Scripts/python motion/sonido.py"""
import json
import subprocess
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR, DUR = 48000, 33.72
mezcla = np.zeros((int(SR * DUR), 2))
az = np.random.default_rng(27)


def filtro(x, tipo, f):
    return sosfilt(butter(2, f, tipo, fs=SR, output="sos"), x)


def poner(x, en, vol, pan=0.0):
    i = int(en * SR)
    if i < 0: x, i = x[-i:], 0
    x = x[: len(mezcla) - i]
    mezcla[i:i + len(x)] += (x * vol)[:, None] * [np.sqrt((1 - pan) / 2), np.sqrt((1 + pan) / 2)]


def estallido():
    n = int(1.5 * SR); t = np.arange(n) / SR
    golpe = filtro(az.normal(size=n), "low", 260) * np.exp(-t * 7) * 5 + np.sin(2 * np.pi * (48 * t + 5 * (1 - np.exp(-t * 14)))) * np.exp(-t * 9)
    chispa = np.zeros(n)
    for _ in range(90):
        i = int((0.12 + az.beta(1.4, 3) * 1.2) * SR); m = int(az.uniform(0.002, 0.007) * SR); m = min(m, n - i)
        if m > 0: chispa[i:i + m] += az.normal(size=m) * np.exp(-np.arange(m) / (m / 4)) * az.uniform(0.2, 1)
    x = golpe + filtro(chispa, "high", 2500) * 0.55 * np.exp(-t * 1.3)
    return x / np.abs(x).max()


def archivo(f):
    b = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(b, np.float32).astype(float); return x / np.abs(x).max()


m = json.load(open("montaje.json", encoding="utf8"))
for en, x, _, r, _ in m["fuegos"] + m["fuegos_cierre"]:
    vol = 0.06 if en < 26 else 0.09 if en < 30 else 0.1
    poner(estallido(), en, vol * min(r, 250) / 250, (x - 50) / 70)
# pico del archivo sobre el momento de la animacion
for f, en, vol in [("woosh", 5.8, 0.16), ("woosh-2", 16.6, 0.16), ("slow-woosh", 28.5, 0.16)]:
    x = archivo(f"material/efectos/{f}.wav"); poner(x, en - np.abs(x).argmax() / SR, vol)
print("pico", np.abs(mezcla).max())
wavfile.write("material/efectos.wav", SR, mezcla.astype(np.float32))
