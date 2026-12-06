"""Mezcla del Video 05 de Accion Juridica: audio original + efectos sutiles + logo.

    _assets/audio-venv/Scripts/python -I video-05-accion-juridica/audio/mezcla.py      (desde la raiz)

- Base: el audio del video de Mauricio (voz + la cancion "nastelbom inspirational" ya mezcladas),
  tal cual, hasta el corte al logo (49,566 s).
- Bajo el logo la cancion sigue sola, sacada del mismo archivo (esta sincronizada: segundo de
  cancion = segundo de video - 0,021, medido por correlacion 0,997) y se apaga al final.
- El sonido propio de la cortina del logo de AJ entra con ella.
- Efectos: uno distinto en cada corte (tres de Recursos, licencia Pixabay, y dos sintetizados) y
  uno distinto por tarjeta de motion (sintetizados aqui: pop, ticks, blips, chimes, arena).
  Todos bajos (S2): picos entre -20 y -28 dBFS bajo una mezcla de -12 LUFS.
Deja material/mezcla.wav (la que usa el manifest).
"""
import os
import subprocess
import sys
import wave

import numpy as np
from scipy.signal import butter, sosfilt

AQUI = os.path.dirname(os.path.abspath(__file__))
PROY = os.path.dirname(AQUI)
MAT = os.path.join(PROY, "material")
SR = 48000
LOGO = 49.566            # corte a la cortina del logo
CORTINA = 8.4            # lo que dura la cortina en el reel
FIN = LOGO + CORTINA
N = int(FIN * SR)
DESFASE_MUSICA = -0.021  # segundo de cancion = segundo de video + esto
rng = np.random.default_rng(5)


def leer(ruta, ss=0.0, t=None):
    a = ["ffmpeg", "-v", "error", "-ss", str(ss)] + (["-t", str(t)] if t else []) + ["-i", ruta, "-vn", "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"]
    r = subprocess.run(a, capture_output=True)
    if r.returncode:
        sys.exit(r.stderr.decode()[-1500:])
    return np.frombuffer(r.stdout, dtype="<f4").reshape(-1, 2).astype(np.float64)


def poner(mix, x, en_s, db=0.0):
    i = int(round(en_s * SR))
    if i < 0:
        x, i = x[-i:], 0
    n = min(len(x), len(mix) - i)
    if n > 0:
        mix[i:i + n] += x[:n] * 10 ** (db / 20)


def fade(x, a=0.005, b=0.05):
    x = x.copy()
    na, nb = int(a * SR), int(b * SR)
    if na:
        x[:na] *= np.linspace(0, 1, na)[:, None]
    if nb:
        x[-nb:] *= np.linspace(1, 0, nb)[:, None]
    return x


def estereo(m, pan=0.0):
    return np.stack([m * (1 - max(pan, 0)), m * (1 + min(pan, 0))], axis=1)


def tt(d):
    return np.arange(int(d * SR)) / SR


def filtro(x, tipo, f, orden=2):
    return sosfilt(butter(orden, f, tipo, fs=SR, output="sos"), x, axis=0)


def a_db(x, pico_db):
    """Lleva el pico de x a pico_db dBFS."""
    return x / (np.abs(x).max() + 1e-12) * 10 ** (pico_db / 20)


# --- sintetizados ------------------------------------------------------------------------------
def pop(f=900, d=0.12):
    t = tt(d)
    s = np.sin(2 * np.pi * (f * t + 600 * t ** 2 * -1)) * np.exp(-t * 38)
    return estereo(s)


def tick(f=3200, d=0.03):
    t = tt(d)
    return estereo(filtro(rng.standard_normal(len(t)), "bandpass", [f * 0.7, f * 1.3]) * np.exp(-t * 180))


def blip(f, d=0.22, pan=0.0):
    t = tt(d)
    s = (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)) * np.minimum(1, t / 0.008) * np.exp(-t * 16)
    return estereo(s, pan)


def campana(f, d=0.9, pan=0.0):
    t = tt(d)
    mod = 1.4 * np.exp(-t * 6) * np.sin(2 * np.pi * f * 3.5 * t)
    s = np.sin(2 * np.pi * f * t + mod) * np.minimum(1, t / 0.004) * np.exp(-t * 5.5)
    return estereo(s, pan)


def soplo(d=0.5, f0=400, f1=4000, inverso=False):
    """Whoosh de ruido filtrado con barrido; inverso = crece y corta."""
    t = tt(d)
    ruido = rng.standard_normal(len(t))
    out = np.zeros_like(ruido)
    trozos = 24
    for k in range(trozos):
        a, b = k * len(t) // trozos, (k + 1) * len(t) // trozos
        fc = f0 * (f1 / f0) ** (k / (trozos - 1))
        out[a:b] = filtro(ruido, "bandpass", [fc * 0.6, min(fc * 1.6, SR / 2 - 100)])[a:b]
    env = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2
    if inverso:
        env = (t / d) ** 2.5 * np.minimum(1, (d - t) / 0.03)
    return estereo(out * env)


def golpe_suave(f=62, d=0.5):
    t = tt(d)
    s = np.sin(2 * np.pi * (f + 40 * np.exp(-t * 30)) * t) * np.exp(-t * 7) * np.minimum(1, t / 0.003)
    return estereo(s)


def brillo_aire(d=1.0):
    """Corte 4: aire que sube con un brillo de campanitas (distinto de los whoosh de archivo)."""
    x = soplo(d, 1500, 9000, inverso=True)
    for k, f in enumerate([2093, 2637, 3136, 3951]):
        x[int((d - 0.35 + k * 0.06) * SR):] += campana(f, 0.6)[: len(x) - int((d - 0.35 + k * 0.06) * SR)] * 0.25
    return x


def papel(d=0.35):
    t = tt(d)
    s = filtro(rng.standard_normal(len(t)), "bandpass", [700, 5000]) * np.exp(-((t - 0.1) / 0.08) ** 2)
    return estereo(s, -0.2)


def arena(d=1.2):
    t = tt(d)
    granos = (rng.random(len(t)) > 0.985) * rng.standard_normal(len(t))
    return estereo(filtro(granos, "highpass", 3000) * np.minimum(1, t / 0.2) * np.minimum(1, (d - t) / 0.3), 0.15)


# --- base: audio original + cancion alargada bajo el logo --------------------------------------
mix = np.zeros((N, 2))
orig = leer(os.path.join(MAT, "video-05.mp4"))
musica = leer(os.path.join(MAT, "sfx", "nastelbom-inspirational-inspirational-music-623753.mp3"))

# ganancia de la cancion en el video: minimos cuadrados en 50-54,8 s (solo musica)
a, b = int(50.0 * SR), int(54.8 * SR)
m = musica[a + int(DESFASE_MUSICA * SR): b + int(DESFASE_MUSICA * SR)]
g = float((orig[a:b] * m).sum() / (m * m).sum())
print(f"ganancia de la cancion en el video: {g:.3f} ({20 * np.log10(g):.1f} dB)")

# original hasta 54,5 s, cruce de 0,5 s con la cancion del archivo, que sigue hasta el final
X0, X1 = 54.5, 55.0
i0, i1 = int(X0 * SR), int(X1 * SR)
rampa = np.linspace(1, 0, i1 - i0)[:, None]
mix[:i0] = orig[:i0]
mix[i0:i1] = orig[i0:i1] * rampa
cola = musica[i0 + int(DESFASE_MUSICA * SR): N + int(DESFASE_MUSICA * SR)] * g
cola[: i1 - i0] *= 1 - rampa
mix[i0:i0 + len(cola)] += cola
# la cancion se apaga en los ultimos 2,8 s
f0 = int((FIN - 2.8) * SR)
mix[f0:] *= np.linspace(1, 0, N - f0)[:, None] ** 1.5

# --- logo: el sonido propio de la cortina de AJ ------------------------------------------------
poner(mix, fade(leer(os.path.join(MAT, "cortina-final.mov"), 0, CORTINA), 0.005, 0.4), LOGO, db=-5)

# --- efectos en los cortes (cada uno distinto) ------------------------------------------------
SFX = os.path.join(MAT, "sfx")
def archivo(nombre, pico, hasta=None):
    x = leer(os.path.join(SFX, nombre), 0, hasta)
    return fade(x, 0.003, 0.25), pico

c1, p1 = archivo("aviana_phoenix-soft-transition-338894.mp3", 0.53, 1.6)
poner(mix, a_db(c1, -20), 10.527 - p1)                                        # 1: transicion suave
c2, p2 = archivo("lucadialessandro-swoosh-transition-143505.mp3", 1.94, 2.9)
poner(mix, a_db(c2, -21), 21.121 - p2)                                        # 2: swoosh
c3, p3 = archivo("trading_nation-transition-base-121422.mp3", 0.72, 1.5)
poner(mix, a_db(c3, -22), 31.081 - p3)                                        # 3: transicion con base
poner(mix, a_db(brillo_aire(1.0), -22), 42.626 - 1.0)                         # 4: aire + brillo (sintetizado)
c5, p5 = archivo("EFECTO chakong-sci-fi-sound-fxs-riser-woosh-sweep-logo-appears-intro-move-288764.mp3", 2.35, 3.2)
poner(mix, a_db(c5, -24), LOGO - p5)                                          # 5: riser al logo

# punch-ins (cortes internos de la misma toma)
poner(mix, a_db(golpe_suave(58, 0.6), -18), 17.32)                            # golpe grave suave: "lo que no hagas..."
poner(mix, a_db(soplo(0.22, 2500, 7000, inverso=True), -27), 38.61 - 0.22)    # aire corto: "para que finalices..."

# --- efectos de las tarjetas ------------------------------------------------------------------
# calendario (6,22): pop al abrir, el dia rueda con ticks, campanita de moneda en "dinero"
poner(mix, a_db(pop(1000), -24), 6.22)
for k in range(8):
    poner(mix, a_db(tick(3000 + 150 * k), -30), 6.22 + 0.7 + k * 0.15)
poner(mix, a_db(campana(1568, 0.7, 0.2), -27), 6.22 + 3.95)
# ajustes (12,38): soplo que sube al abrir y tres blips ascendentes, uno por barra
poner(mix, a_db(soplo(0.35, 500, 3500), -27), 12.33)
for f, d, pan in [(880, 1.75, -0.3), (1109, 2.5, 0), (1319, 3.62, 0.3)]:
    poner(mix, a_db(blip(f, 0.22, pan), -25), 12.38 + d)
# linea (25,45): papel al abrir, tic-tac mientras el punto se arrastra, pop del 2027
poner(mix, a_db(papel(), -26), 25.45)
for k in range(8):
    poner(mix, a_db(tick(1800 if k % 2 else 2400, 0.04), -28), 25.45 + 1.85 + k * 0.3)
poner(mix, a_db(pop(700, 0.15), -25), 25.45 + 4.45)
# checklist (32,6): clic doble al abrir y un chime distinto por cada paso marcado
poner(mix, a_db(tick(2000, 0.03), -27), 32.6)
poner(mix, a_db(tick(2600, 0.03), -28), 32.66)
for f, d, pan in [(1319, 1.25, -0.25), (1568, 2.95, 0), (1976, 5.25, 0.25)]:
    poner(mix, a_db(campana(f, 0.8, pan), -24), 32.6 + d)
# a tiempo (43,1): el reloj de arena gira (soplo inverso) y la arena cae
poner(mix, a_db(soplo(0.45, 300, 2500, inverso=True), -25), 43.1)
poner(mix, a_db(arena(2.4), -32), 43.1 + 0.7)

# --- salida ----------------------------------------------------------------------------------
pico = np.abs(mix).max()
print(f"pico de la mezcla: {20 * np.log10(pico):.1f} dBFS")
if pico > 0.97:  # limitador suave solo en lo que pasa de -0,3 dBFS
    mix = np.where(np.abs(mix) > 0.9, np.sign(mix) * (0.9 + 0.08 * np.tanh((np.abs(mix) - 0.9) / 0.08)), mix)
out = os.path.join(MAT, "mezcla.wav")
with wave.open(out, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((np.clip(mix, -1, 1) * 32767).astype("<i2").tobytes())
print("->", out, f"{FIN:.2f} s")
