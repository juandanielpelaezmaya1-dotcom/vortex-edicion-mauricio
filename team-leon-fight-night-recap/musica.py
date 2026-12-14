"""Musica ORIGINAL del recap (sin licencias): drill/trap de pelea a 140 BPM en Mi menor.

    .venv/Scripts/python -I team-leon-fight-night-recap/musica.py        (desde la raiz)

Sigue la linea de las canciones que ya uso el Team Leon (Shadow Boxing, Kulakovka, la drill de
la cartelera, Vaitsez): bombo seco, 808 con glissando, caja en el 3, hats con redobles en
tresillo, ostinato de cuerdas, metales graves (braam) y campana oscura. Todo sale de las
secciones y las tomas de montaje.json, en pulsos:

  gancho       golpe en cada corte, braam en la camara lenta, boom cuando entra el logo
  preparacion  latido, tic de reloj, cuerdas que se abren de a poco, subida al final
  entradas     media base (bombo, caja, hats, 808); braam en cada toma lenta
  drop1        base completa + cuerdas + campana; golpe en cada toma con "golpe"
  quiebre      se cae todo: boom, coro grave, latido lento, platillo al reves
  drop2        base completa, con toms al final de cada 2 compases
  cierre       2 compases mas y el golpe final en la tarjeta; el coro se apaga

Los efectos (golpe, boom, barrido, subida) van despues de normalizar la musica (S2), bajos.
Deja cache/musica.wav (~-14 LUFS).
"""
import json
import os
import subprocess
import sys
import wave

import numpy as np
from scipy.signal import butter, sosfilt

PROY = os.path.dirname(os.path.abspath(__file__))
M = json.load(open(os.path.join(PROY, sys.argv[1] if len(sys.argv) > 1 else "montaje.json"), encoding="utf-8"))
SR = 48000
P = 60.0 / M["bpm"]  # un pulso
FPS = 24000 / 1001
rng = np.random.default_rng(12)

# --- la linea de tiempo en pulsos ------------------------------------------------------
SEC = {}
a = 0
for s in M["secciones"]:
    SEC[s["id"]] = (a, a + s["pulsos"])
    a += s["pulsos"]
TOTAL_P = a
TOMAS = []
a = 0
for t in M["tomas"]:
    TOMAS.append((a, t))
    a += t["pulsos"]
assert a == TOTAL_P, f"las tomas suman {a} pulsos y las secciones {TOTAL_P}"


def seg(p):
    """Segundo exacto del corte que cae en el pulso p (el mismo redondeo a cuadros del render)."""
    return round(p * P * FPS) / FPS


TOTAL = seg(TOTAL_P)
N = int((TOTAL + 0.5) * SR)
mix = np.zeros((N, 2))
fx = np.zeros((N, 2))


def add(x, t, g=1.0, pan=0.0, dst=None):
    dst = mix if dst is None else dst
    i = int(round(t * SR))
    if i >= N or i < 0:
        return
    x = x[: N - i]
    if x.ndim == 1:
        dst[i: i + len(x), 0] += x * g * (1 - max(0, pan))
        dst[i: i + len(x), 1] += x * g * (1 + min(0, pan))
    else:
        dst[i: i + len(x)] += x * g


def tt(d):
    return np.arange(int(d * SR)) / SR


def lp(x, fc, o=2):
    return sosfilt(butter(o, min(fc, SR / 2 * 0.95) / (SR / 2), "low", output="sos"), x)


def hp(x, fc, o=2):
    return sosfilt(butter(o, fc / (SR / 2), "high", output="sos"), x)


def bp(x, f1, f2, o=2):
    return sosfilt(butter(o, [f1 / (SR / 2), min(f2, SR / 2 * 0.95) / (SR / 2)], "band", output="sos"), x)


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


# --- instrumentos ----------------------------------------------------------------------
def kick(d=0.32, f0=160, f1=48):
    t = tt(d)
    f = f1 + (f0 - f1) * np.exp(-t / 0.028)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * np.exp(-t / 0.13) + 0.5 * hp(rng.standard_normal(len(t)), 3000) * np.exp(-t / 0.004)
    return np.tanh(1.6 * x)


def s808(m, d, glide_a=None, gl_t=0.12):
    """808: seno con saturacion; si glide_a, desliza desde esa nota en gl_t."""
    t = tt(d)
    f = np.full(len(t), hz(m))
    if glide_a is not None:
        f = hz(m) + (hz(glide_a) - hz(m)) * np.clip(1 - t / gl_t, 0, 1) ** 2
    ph = 2 * np.pi * np.cumsum(f) / SR
    e = np.minimum(1, t / 0.004) * np.exp(-t / 0.9) * np.clip((d - t) / 0.03, 0, 1)
    return np.tanh(2.2 * np.sin(ph) * e) * 0.8


def caja(d=0.28):
    t = tt(d)
    ruido = bp(rng.standard_normal(len(t)), 1200, 9000) * np.exp(-t / 0.09)
    cuerpo = np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.05)
    clap = np.zeros(len(t))
    for k, dd in enumerate([0, 0.009, 0.018]):
        i = int(dd * SR)
        clap[i:] += bp(rng.standard_normal(len(t) - i), 900, 5000) * np.exp(-t[: len(t) - i] / (0.01 if k < 2 else 0.07))
    return np.tanh(1.4 * (0.7 * ruido + 0.5 * cuerpo + 0.6 * clap))


def hat(d=0.05, abierto=False):
    t = tt(0.25 if abierto else 0.08)
    return hp(rng.standard_normal(len(t)), 7500) * np.exp(-t / (0.12 if abierto else d))


def saw(f, t, det=0.0):
    ph = (f * (1 + det)) * t
    return 2 * (ph - np.floor(ph + 0.5))


def cuerda(m, d, brillo=1800):
    """Spiccato de cuerdas: tres sierras desafinadas, filtradas, ataque corto."""
    t = tt(d)
    x = sum(saw(hz(m), t, dt) for dt in (-0.006, 0, 0.007)) / 3
    x += 0.5 * sum(saw(hz(m - 12), t, dt) for dt in (-0.004, 0.005)) / 2
    e = np.minimum(1, t / 0.006) * np.exp(-t / (d * 0.45))
    return lp(x * e, brillo, 2)


def braam(notas, d=2.6, g=1.0):
    """Metales graves: muchas sierras desafinadas, el filtro se abre y se cierra, saturado."""
    t = tt(d)
    x = np.zeros(len(t))
    for m in notas:
        for dt in (-0.01, -0.004, 0.003, 0.009):
            x += saw(hz(m), t, dt)
    x /= 4 * len(notas)
    n = 24
    y = np.zeros(len(t))
    for k in range(n):  # filtro por trozos (barato): abre en 0,25 s y cierra lento
        a_, b_ = k * len(t) // n, (k + 1) * len(t) // n
        c = 200 + 2600 * min(1, (k + 0.5) / n / 0.12) * np.exp(-(k / n) * 2.2)
        y[a_:b_] = lp(x, c, 2)[a_:b_]
    e = np.minimum(1, t / 0.05) * np.exp(-t / (d * 0.5)) * np.clip((d - t) / 0.3, 0, 1)
    return np.tanh(2.5 * y * e) * g


def coro(notas, d, fc=1100):
    t = tt(d)
    x = np.zeros(len(t))
    for m in notas:
        for dt in (-0.008, -0.003, 0.002, 0.006):
            x += saw(hz(m), t, dt) * (1 + 0.1 * np.sin(2 * np.pi * (4.7 + dt * 100) * t))
    x /= 4 * len(notas)
    e = np.minimum(1, t / 0.6) * np.clip((d - t) / 0.8, 0, 1)
    return lp(x * e, fc, 2)


def campana(m, d=1.4):
    """Campana oscura (FM, razon 3,5) para la melodia."""
    t = tt(d)
    idx = 2.4 * np.exp(-t / 0.35)
    x = np.sin(2 * np.pi * hz(m) * t + idx * np.sin(2 * np.pi * hz(m) * 3.5 * t))
    return x * np.minimum(1, t / 0.002) * np.exp(-t / 0.55)


def latido():
    t = tt(0.5)
    x = np.zeros(len(t))
    for dd, g in ((0, 1.0), (0.17, 0.7)):
        i = int(dd * SR)
        tk = t[: len(t) - i]
        f = 38 + 40 * np.exp(-tk / 0.03)
        x[i:] += g * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tk / 0.11)
    return x


def boom(d=3.0):
    t = tt(d)
    f = 32 + 60 * np.exp(-t / 0.08)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 1.1)
    crack = bp(rng.standard_normal(len(t)), 300, 6000) * np.exp(-t / 0.06)
    cola = lp(rng.standard_normal(len(t)), 900) * np.exp(-t / 0.7) * 0.4
    return np.tanh(1.8 * (sub + 0.6 * crack + cola))


def subida(d):
    """Riser: ruido con un pasabanda que sube + un seno que sube, termina seco."""
    t = tt(d)
    r = rng.standard_normal(len(t))
    n = 32
    y = np.zeros(len(t))
    for k in range(n):
        a_, b_ = k * len(t) // n, (k + 1) * len(t) // n
        fc = 300 * (25 ** (k / n))
        y[a_:b_] = bp(r, fc, fc * 2.2)[a_:b_]
    f = 120 * (8 ** (t / d))
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.25
    return (y + s) * (t / d) ** 2.2


def platillo_reves(d):
    t = tt(d)
    return hp(rng.standard_normal(len(t)), 4000) * (t / d) ** 3


# --- armonia: Em - C - D - B (un acorde por compas de 4 pulsos) ------------------------
BAJO = [40, 36, 38, 35]  # E2 C2 D2 B1
ACORDE = [[52, 55, 59], [48, 52, 55], [50, 54, 57], [47, 51, 54]]
OSTI = [[64, 64, 67, 64, 66, 64, 71, 69], [64, 64, 67, 64, 67, 64, 72, 71],
        [66, 66, 69, 66, 69, 66, 74, 72], [63, 63, 66, 63, 66, 63, 71, 69]]
MELO = [(0, 76), (1.5, 79), (3, 78), (4, 76), (5.5, 74), (7, 71), (8, 76), (9.5, 79), (11, 81), (12, 79), (13.5, 78), (15, 75)]


def compas(p):
    return int(p // 4) % 4


def bateria(p0, p1, completa=True, toms=False):
    """Base drill en pulsos [p0, p1): bombo, caja en el 3, hats con redobles, 808."""
    for b in range(int(p0), int(p1), 4):
        c = compas(b)
        kicks = [0, 1.5, 2.75] if completa else [0, 2.75]
        if (b // 4) % 2:
            kicks = [0, 0.75, 2.5, 3.25] if completa else [0, 2.5]
        for k in kicks:
            if b + k < p1:
                add(kick(), seg(b + k) if k == int(k) else (b + k) * P, 0.75)
        add(caja(), seg(b + 2), 0.5, pan=0.04)
        if completa and (b // 4) % 2:
            add(caja(), (b + 3.75) * P, 0.18, pan=0.04)  # caja fantasma
        # hats: corcheas, con un redoble en tresillo al final de cada 2 compases
        paso = 0.5
        k = 0.0
        while k < 4 and b + k < p1:
            add(hat(), (b + k) * P, 0.13 if k % 1 == 0 else 0.09, pan=0.25)
            k += paso
        if (b // 4) % 2 and completa:
            for j in range(6):
                add(hat(0.03), (b + 3 + j / 6) * P, 0.07 + 0.01 * j, pan=0.25)
        # 808: nota del compas en el bombo, con glissando en el segundo golpe
        nota = BAJO[c]
        for j, k in enumerate(kicks):
            if b + k >= p1:
                break
            dur = ((kicks[j + 1] if j + 1 < len(kicks) else 4) - k) * P
            gl = nota + 12 if (j == len(kicks) - 1 and completa) else None
            add(s808(nota, dur + 0.02, gl), (b + k) * P, 0.55)
        if toms and (b // 4) % 2:
            for j, m in enumerate([50, 47, 43, 40]):
                add(kick(0.25, hz(m) * 2, hz(m)), (b + 3 + j * 0.25) * P, 0.35, pan=-0.3 + j * 0.2)


def cuerdas(p0, p1, brillo=1800, g=0.16):
    for b in range(int(p0), int(p1), 4):
        pat = OSTI[compas(b)]
        for j, m in enumerate(pat):
            pk = b + j * 0.5
            if pk < p1:
                add(cuerda(m - 12, 0.22, brillo), pk * P, g, pan=-0.2 if j % 2 else 0.2)


def melodia(p0, p1, g=0.12):
    for b in range(int(p0), int(p1), 16):
        for k, m in MELO:
            if b + k < p1:
                add(campana(m - 12), (b + k) * P, g, pan=0.15)


def acordes(p0, p1, fc=1100, g=0.16):
    for b in range(int(p0), int(p1), 4):
        d = min(4, p1 - b) * P + 0.3
        add(coro(ACORDE[compas(b)], d, fc), b * P, g)


# --- secciones -------------------------------------------------------------------------
g0, g1 = SEC["gancho"]
pr0, pr1 = SEC["preparacion"]
e0, e1 = SEC["entradas"]
d0, d1 = SEC["drop1"]
q0, q1 = SEC["quiebre"]
r0, r1 = SEC["drop2"]
c0, c1 = SEC["cierre"]

# Gancho: un golpe por corte hasta la lenta; braam en la lenta; boom en el logo
for p, t in TOMAS:
    if g0 <= p < g1:
        if t.get("logo"):
            add(boom(), seg(p), 0.9)
            add(braam([28, 40, 47], 3.2), seg(p), 0.55)
            add(subida(seg(p) - seg(p - 6) - 0.02), seg(p - 6), 0.28)
        elif t.get("lenta"):
            add(braam([28, 40, 43], 2.8), seg(p), 0.5)
            add(kick(0.5, 120, 36), seg(p), 0.9)
        else:
            add(kick(0.4, 180, 40), seg(p), 0.9)
            add(caja(), seg(p), 0.35)
# el logo queda sonando con un tic de reloj
for p, t in TOMAS:
    if t.get("logo"):
        for k in range(int(p) + 1, g1):
            add(hat(0.02), seg(k), 0.08, pan=0.3)

# Preparacion: latido cada 2 pulsos, tic en corcheas, cuerdas que se abren, subida final
for k in range(pr0, pr1, 2):
    add(latido(), seg(k), 0.85)
for k in np.arange(pr0, pr1, 0.5):
    add(hat(0.015), k * P, 0.05 + 0.04 * (k - pr0) / (pr1 - pr0), pan=0.3)
for b in range(pr0, pr1, 4):
    fr = (b - pr0) / (pr1 - pr0)
    cuerdas(b, b + 4, brillo=500 + 2200 * fr, g=0.1 + 0.1 * fr)
acordes(pr0, pr1, fc=500, g=0.12)
add(subida(seg(pr1) - seg(pr1 - 4)), seg(pr1 - 4), 0.3)
for j in range(16):  # redoble de caja que crece
    add(caja(0.12), seg(pr1 - 2) + j * P / 8, 0.08 + 0.02 * j)

# Entradas: media base + cuerdas; braam en cada toma lenta
bateria(e0, e1, completa=False)
cuerdas(e0, e1, brillo=1600, g=0.13)
acordes(e0, e1, fc=800, g=0.1)
for p, t in TOMAS:
    if e0 <= p < e1 and t.get("lenta"):
        add(braam([28, 40, 47], 2.6), seg(p), 0.45)
add(subida(seg(e1) - seg(e1 - 4)), seg(e1 - 4), 0.32)

# Drop 1: base completa + cuerdas + campana
add(boom(2.0), seg(d0), 0.6)
bateria(d0, d1, completa=True)
cuerdas(d0, d1, brillo=2400, g=0.15)
melodia(d0, d1, g=0.13)
acordes(d0, d1, fc=900, g=0.09)

# Quiebre: boom, coro grave, latido lento, platillo al reves hacia el drop 2
add(boom(4.0), seg(q0), 1.0)
add(braam([28, 35, 40], 3.6), seg(q0), 0.5)
add(coro([40, 47, 52, 55], seg(q1) - seg(q0) + 0.2, 700), seg(q0), 0.3)
for k in range(q0 + 2, q1 - 2, 4):
    add(latido(), seg(k), 0.75)
add(platillo_reves(seg(q1) - seg(q1 - 4)), seg(q1 - 4), 0.18, pan=0.0)
add(subida(seg(q1) - seg(q1 - 4)), seg(q1 - 4), 0.25)

# Drop 2: base completa con toms
add(boom(2.0), seg(r0), 0.7)
bateria(r0, r1, completa=True, toms=True)
cuerdas(r0, r1, brillo=2800, g=0.16)
melodia(r0, r1, g=0.13)
acordes(r0, r1, fc=1000, g=0.09)

# Cierre: la base sigue hasta la tarjeta; ahi el golpe final y el coro que se apaga
tarjeta = next(p for p, t in TOMAS if t.get("cierre"))
bateria(c0, tarjeta, completa=True)
cuerdas(c0, tarjeta, brillo=2800, g=0.16)
add(boom(5.0), seg(tarjeta), 1.0)
add(braam([28, 40, 47, 52], 4.5), seg(tarjeta), 0.55)
add(coro([40, 47, 52, 55, 59], seg(c1) - seg(tarjeta) + 0.4, 900), seg(tarjeta), 0.32)
for k in range(tarjeta, c1, 4):
    add(latido(), seg(k), 0.4)

# Un poco de espacio: ecos cruzados cortos
eco = np.zeros_like(mix)
for d, g in [(0.071, 0.16), (0.113, 0.12), (0.173, 0.09), (0.241, 0.06)]:
    i = int(d * SR)
    eco[i:, 0] += mix[:-i, 1] * g
    eco[i:, 1] += mix[:-i, 0] * g
mix += eco
# fundido al final
fin = int(TOTAL * SR)
nf = int(1.5 * SR)
mix[fin - nf: fin] *= np.linspace(1, 0, nf)[:, None] ** 1.5
mix[fin:] = 0
mix /= np.abs(mix).max() * 1.05


def guardar(x, ruta):
    with wave.open(ruta, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())


# --- efectos de la carpeta del paquete, despues de normalizar (S2) ---------------------
def efecto(n):
    r = os.path.join(PROY, *M["efectos"].split("/"), n + ".wav")
    a_ = subprocess.run(["ffmpeg", "-v", "error", "-i", r, "-ac", "2", "-ar", str(SR), "-f", "s16le", "-"],
                        capture_output=True, check=True).stdout
    return np.frombuffer(a_, np.int16).reshape(-1, 2).astype(np.float64) / 32768


GOLPE, BARRIDO = efecto("golpe"), efecto("barrido")
for p, t in TOMAS:
    if t.get("golpe") and p > 0:
        add(GOLPE, seg(p), 0.35, dst=fx)
for s in ("preparacion", "entradas", "drop1", "quiebre", "drop2", "cierre"):
    add(BARRIDO, seg(SEC[s][0]) - len(BARRIDO) / SR + 0.03, 0.3, dst=fx)

os.makedirs(os.path.join(PROY, "cache"), exist_ok=True)
cruda = os.path.join(PROY, "cache", "musica-cruda.wav")
norm = os.path.join(PROY, "cache", "musica-norm.wav")
guardar(mix, cruda)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", cruda, "-af", "loudnorm=I=-14.5:TP=-2:LRA=11", "-ar", str(SR), norm], check=True)
with wave.open(norm) as w:
    base = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, 2).astype(np.float64) / 32768
n = min(len(base), N)
salida = base[:n] + fx[:n]
mezcla = os.path.join(PROY, "cache", "musica-fx.wav")
guardar(salida * 0.7, mezcla)  # con margen: el limitador sube y deja el techo en -1,5 dB
dst = os.path.join(PROY, *M["musica"].split("/"))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", mezcla, "-af",
                "volume=3.1dB,alimiter=limit=0.84:attack=3:release=60:level=false", "-ar", str(SR), dst], check=True)
print(f"musica: {TOTAL:.2f} s, {TOTAL_P} pulsos a {M['bpm']} BPM -> {dst}")
