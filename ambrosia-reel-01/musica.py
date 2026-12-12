"""Musica ORIGINAL provisional de ambrosia-reel-01 (sin licencias): groove calido a 120 BPM.

    .venv/Scripts/python -I ambrosia-reel-01/musica.py [montaje-b.json]        (desde la raiz)

Con `"musica_estilo": "cine"` en el montaje (version B): media velocidad, acordes largos en
Re menor (Dm9 - Bbmaj7 - Fmaj7 - C), bombo grave en 1 y 3, aro en el 3 y hat parejo, sin swing.

Re menor, Dm9 - G13 - Cmaj9 - Am9: bombo, palmas en 2 y 4, hi-hat en semicorcheas con swing,
bajo redondo y acordes de piano electrico (FM). Un barrido de aire suave en cada corte de
montaje.json (los cortes caen al pulso). Al empezar la ultima toma (el letrero) el ritmo se
corta y queda el acorde final sonando. Deja cache/musica.wav a ~-14 LUFS.
"""
import json
import os
import subprocess
import sys

import numpy as np

PROY = os.path.dirname(os.path.abspath(__file__))
M = json.load(open(os.path.join(PROY, sys.argv[1] if len(sys.argv) > 1 else "montaje.json"), encoding="utf-8"))
CINE = M.get("musica_estilo") == "cine"
SR = 48000
BPM = M["bpm"]
P = 60.0 / BPM
pulsos = [t["pulsos"] for t in M["tomas"]]
cortes = np.cumsum([0] + pulsos)  # en pulsos
TOTAL = cortes[-1] * P
FIN_RITMO = cortes[-2] * P  # empieza la ultima toma
N = int((TOTAL + 0.3) * SR)
rng = np.random.default_rng(7)
mix = np.zeros((N, 2))


def add(x, t, g=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N:
        return
    x = x[: N - i]
    mix[i : i + len(x), 0] += x * g * (1 - max(0, pan))
    mix[i : i + len(x), 1] += x * g * (1 + min(0, pan))


def env(n, a=0.002, d=0.2):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-t / d)


def kick():
    n = int(0.45 * SR)
    t = np.arange(n) / SR
    f = 45 + 110 * np.exp(-t / 0.03)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t / 0.16) + 0.3 * np.sin(ph) * np.exp(-t / 0.01)


def clap():
    n = int(0.3 * SR)
    t = np.arange(n) / SR
    ruido = rng.standard_normal(n)
    from scipy.signal import butter, lfilter
    b, a = butter(2, [900 / (SR / 2), 4000 / (SR / 2)], "band")
    r = lfilter(b, a, ruido)
    e = np.zeros(n)
    for k, d in enumerate([0, 0.011, 0.022]):
        i = int(d * SR)
        e[i:] += np.exp(-(t[: n - i]) / (0.012 if k < 2 else 0.11))
    return r * e * 0.9


def hat(largo=0.04):
    n = int(0.12 * SR)
    from scipy.signal import butter, lfilter
    b, a = butter(2, 7000 / (SR / 2), "high")
    return lfilter(b, a, rng.standard_normal(n)) * env(n, 0.001, largo)


def ep(freqs, dur, vel=1.0):
    """Piano electrico FM: portadora + moduladora 1:1 con indice que decae."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = np.zeros(n)
    for f in freqs:
        idx = 1.8 * np.exp(-t / 0.25)
        s += np.sin(2 * np.pi * f * t + idx * np.sin(2 * np.pi * f * t)) * (1 + 0.003 * rng.standard_normal())
    trem = 1 + 0.12 * np.sin(2 * np.pi * 5.0 * t)
    return s / len(freqs) * env(n, 0.004, 0.9) * trem * vel


def bajo(f, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)
    e = np.minimum(1, t / 0.005) * np.minimum(1, (dur - t) / 0.03).clip(0) * np.exp(-t / 0.6)
    return s * e


def aire(dur=0.35):
    """Barrido de aire: ruido filtrado que sube y se apaga justo en el corte."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    from scipy.signal import butter, sosfilt
    r = rng.standard_normal(n)
    out = np.zeros(n)
    trozos = 8
    for k in range(trozos):
        a, b = k * n // trozos, (k + 1) * n // trozos
        fc = 400 * (12 ** (k / trozos))
        sos = butter(2, [fc / (SR / 2), min(0.95, fc * 3 / (SR / 2))], "band", output="sos")
        out[a:b] = sosfilt(sos, r)[a:b]
    e = (t / dur) ** 2
    e[-int(0.01 * SR):] *= np.linspace(1, 0, int(0.01 * SR))
    return out * e


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


# Dm9, G13, Cmaj9, Am9 (voicings cerrados en registro medio)
ACORDES = [[62, 65, 69, 72, 76], [59, 64, 65, 69, 71], [59, 62, 64, 67, 71], [60, 64, 67, 69, 71]]
BAJOS = [38, 43, 36, 45]
if CINE:
    ACORDES = [[57, 62, 65, 69, 76], [58, 62, 65, 69, 74], [57, 60, 64, 65, 72], [55, 60, 64, 67, 72]]
    BAJOS = [38, 34, 41, 36]
COMPAS = 4 * P
SWING = 0.12 * P / 2

ncomp = int(np.ceil(FIN_RITMO / COMPAS))
for c in range(ncomp):
    t0 = c * COMPAS
    ac = ACORDES[c % 4]
    # acordes: golpe en 1 y anticipacion en el "y" del 2 (en cine: un acorde largo por compas)
    for (tp, d, v) in ([(0, COMPAS + 0.4, 0.9)] if CINE else [(0, 1.4, 0.9), (1.5 * P, 1.2, 0.6), (3 * P, 0.8, 0.5)]):
        if t0 + tp < FIN_RITMO:
            add(ep([hz(m) for m in ac], d, v), t0 + tp, 0.22, pan=-0.15)
    # bajo
    b = BAJOS[c % 4]
    for (tp, m, d) in ([(0, b, 1.1), (2 * P, b, 0.5), (3.5 * P, b + 12, 0.25)] if CINE else
                       [(0, b, 0.7), (0.75 * P * 2, b, 0.2), (2 * P, b + 12, 0.25), (2.5 * P, b + 7, 0.4), (3.5 * P, b + 10, 0.2)]):
        if t0 + tp < FIN_RITMO:
            add(bajo(hz(m), d), t0 + tp, 0.42)
    # bateria (el primer compas sin bombo ni palmas: entra con el hat)
    for k in range(16):
        if CINE and k % 2:
            continue
        tk = t0 + k * P / 4 + (0 if CINE else (SWING if k % 2 else 0))
        if tk >= FIN_RITMO:
            break
        add(hat(0.05 if k % 4 == 2 else 0.025), tk, 0.10 if k % 2 else 0.16, pan=0.3)
    if c >= 1:
        for k in ([0, 2, 3.5 if c % 2 else None] if CINE else [0, 2.5, 2.75 if c % 2 else None]):
            if k is not None and t0 + k * P < FIN_RITMO:
                add(kick(), t0 + k * P, 0.85)
        for k in ([2] if CINE else [1, 3]):
            if t0 + k * P < FIN_RITMO:
                add(clap(), t0 + k * P, 0.45, pan=0.05)

# Barrido en cada corte (no en el primero), bajo: S2
for k in cortes[1:-1]:
    t = k * P
    a = aire(0.3)
    add(a, t - 0.3, 0.07, pan=0.0)

# Final: golpe en el corte al letrero y el acorde de Re menor que queda sonando
add(kick(), FIN_RITMO, 0.9)
add(clap(), FIN_RITMO, 0.35)
add(ep([hz(m) for m in [50, 57, 62, 65, 69, 76]], TOTAL - FIN_RITMO + 0.3, 1.0), FIN_RITMO, 0.32)
add(bajo(hz(38), TOTAL - FIN_RITMO), FIN_RITMO, 0.45)

# Un poco de espacio: eco corto en los acordes ya mezclados (reverb barata)
eco = np.zeros_like(mix)
for d, g in [(0.083, 0.18), (0.127, 0.14), (0.191, 0.1), (0.25, 0.07)]:
    i = int(d * SR)
    eco[i:, 0] += mix[:-i, 1] * g
    eco[i:, 1] += mix[:-i, 0] * g
mix += eco
mix /= np.abs(mix).max() * 1.05

tmp = os.path.join(PROY, "cache", "musica-cruda.wav")
dst = os.path.join(PROY, *M["musica"].split("/"))
import wave
with wave.open(tmp, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype(np.int16).tobytes())
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", dst], check=True)
print(f"musica: {TOTAL:.2f} s, ritmo hasta {FIN_RITMO:.2f} s -> {dst}")
