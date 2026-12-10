"""Musica ORIGINAL + voces del recap de la marcha contra la violencia hacia la mujer.

    .venv/Scripts/python -I marcha-violencia-mujer-salud-mental/audio/mezcla.py      (desde la raiz)

Lee cache/cortes.json (lo escribe montaje.py): total, voces [(archivo, in, out, en)], tramos sin voz
("abiertos": la musica sube), "drops" (respiro antes del golpe) e "impactos".

Caracter: una causa dolorosa contada desde la comunidad que se une. Nada de epica ni de tambores:
  - La menor, 72 BPM. Progresion Am - F - C - G (i - VI - III - VII), un acorde por compas (3,33 s).
  - Cuerdas suaves todo el video (mas oscuras bajo la voz, se abren en los montajes).
  - Piano: notas sueltas bajo la voz; arpegio en corcheas y un motivo (E-D-C-A) en los tramos abiertos.
  - Un latido grave (lub-dub) en cada compas: el corazon de la carrera "Conquistando Corazones".
  - Un crescendo de cuerdas (sin ruido de efecto) antes de cada golpe, y un golpe grave bajo.
  - El cierre resuelve en mayor (F - C) mientras se ve la foto grupal: termina en esperanza.
Niveles: cama -25 LUFS bajo la voz, +7 dB en los tramos abiertos (con +11 tapaba: la causa pide contencion); voz a -14 LUFS.
Deja material/mezcla.wav, material/mezcla-sin-musica.wav y cache/musica-sola.wav.
"""
import json
import os
import subprocess
import sys
import wave

import numpy as np
from scipy.signal import butter, sosfilt

AQUI = os.path.dirname(os.path.abspath(__file__))
PROY = os.path.dirname(AQUI)
CFG = json.load(open(os.path.join(PROY, "cache", "cortes.json")))
SR = 48000
T = CFG["total"]
N = int(T * SR)
rng = np.random.default_rng(25)
BPM = 72
PULSO = 60 / BPM
COMPAS = 4 * PULSO
OCHO = PULSO / 2


def ff(*args):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-y", *args], capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit(r.stderr[-2000:])
    return r.stderr


def escribir(ruta, x):
    x = np.clip(x, -1, 1)
    with wave.open(ruta, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())


def lufs_de(x):
    tmp = os.path.join(PROY, "cache", "_medir.wav")
    escribir(tmp, x)
    log = ff("-i", tmp, "-af", "ebur128", "-f", "null", "-")
    os.remove(tmp)
    return float([l for l in log.splitlines() if l.strip().startswith("I:")][-1].split()[1])


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def poner(buf, x, en_s, pan=0.0, vol=1.0):
    i = int(round(en_s * SR))
    if i >= N:
        return
    if i < 0:
        x, i = x[-i:], 0
    x = x[: N - i]
    if x.ndim == 2:
        buf[i : i + len(x)] += x * vol
        return
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    buf[i : i + len(x), 0] += x * vol * l * 1.41
    buf[i : i + len(x), 1] += x * vol * r * 1.41


def lp(x, fc, orden=2):
    return sosfilt(butter(orden, fc, btype="low", fs=SR, output="sos"), x, axis=0)


def hp(x, fc, orden=2):
    return sosfilt(butter(orden, fc, btype="high", fs=SR, output="sos"), x, axis=0)


def eco(x, retardo=PULSO * 0.75, fb=0.32, veces=5):
    """Eco estereo de ping-pong (mono -> estereo), filtrado: suena a sala, no a efecto."""
    d = int(retardo * SR)
    y = np.zeros((len(x) + d * veces, 2))
    y[: len(x), 0] += x
    y[: len(x), 1] += x
    for k in range(1, veces + 1):
        y[d * k : d * k + len(x), k % 2] += lp(x, 4000 - 500 * k) * fb**k
    return y


# --- instrumentos -------------------------------------------------------------------------------
def cuerdas(notas, dur, brillo=1600, ataque=0.9):
    t = np.arange(int(dur * SR)) / SR
    x = np.zeros((len(t), 2))
    for m in notas:
        for det, lado in ((-0.08, 0), (0.08, 1), (0.02, 0), (-0.03, 1)):
            f = hz(m) * 2 ** (det / 24) * (1 + 0.002 * np.sin(2 * np.pi * 5.2 * t + rng.uniform(0, 6)))
            ph = 2 * np.pi * np.cumsum(f) / SR + rng.uniform(0, 6)
            x[:, lado] += sum(np.sin(ph * h) / h for h in range(1, 7)) * 0.4
    x = lp(x, brillo)
    env = np.minimum(t / ataque, 1) * np.minimum((dur - t) / 0.7, 1)
    return x * env[:, None] / len(notas)


def piano(m, dur=2.8, vel=1.0):
    t = np.arange(int(dur * SR)) / SR
    f = hz(m)
    x = sum(np.sin(2 * np.pi * f * h * t * (1 + 0.0004 * h * h)) * np.exp(-t * (0.7 + 1.3 * h)) / h**1.4
            for h in range(1, 8))
    x = lp(x, 1800 + 2500 * vel)
    return x * vel * np.minimum(t / 0.004, 1) * np.minimum((dur - t) / 0.1, 1)


def latido(vol=1.0):
    """Lub-dub grave y suave: dos golpes de bombo apagado separados 0,24 s."""
    def golpe(v):
        t = np.arange(int(0.45 * SR)) / SR
        f = 38 + 55 * np.exp(-t * 28)
        return lp(np.sin(2 * np.pi * np.cumsum(f) / SR), 180) * np.exp(-t / 0.16) * v
    x = np.zeros(int(0.75 * SR))
    a = golpe(1.0)
    x[: len(a)] += a
    i = int(0.24 * SR)
    b = golpe(0.65)
    x[i : i + len(b)] += b[: len(x) - i]
    return x * vol


def bajo(m, dur):
    t = np.arange(int(dur * SR)) / SR
    x = np.sin(2 * np.pi * hz(m) * t) + 0.25 * np.sin(4 * np.pi * hz(m) * t)
    return lp(x, 300) * np.minimum(t / 0.08, 1) * np.minimum((dur - t) / 0.3, 1)


def golpe_grave():
    d = 3.5
    t = np.arange(int(d * SR)) / SR
    f = 32 + 45 * np.exp(-t * 7)
    boom = np.tanh(1.5 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.exp(-t / 1.1)
    return lp(boom, 400)


def crescendo(notas, dur):
    """Cuerdas que crecen hasta el golpe (en vez de un ruido de efecto)."""
    x = cuerdas(notas, dur, brillo=1200, ataque=0.05)
    t = np.arange(len(x)) / SR
    p = (t / dur) ** 2.4
    return x * p[:, None]


# --- la cancion ---------------------------------------------------------------------------------
# Am - F - C - G  (raiz grave, acorde de cuerdas en registro medio, arpegio de piano)
PROG = [(45, [57, 60, 64, 71]), (41, [57, 60, 65, 67]), (48, [55, 60, 64, 67]), (43, [55, 59, 62, 67])]
FINAL = [(41, [57, 60, 65, 69]), (48, [55, 60, 64, 72])]   # F - C: el cierre en mayor
MOTIVO = [76, 74, 72, 69]                                  # E D C A

ABIERTOS = CFG["abiertos"]
DROPS = CFG["drops"]
IMPACTOS = CFG["impactos"]
CIERRE = ABIERTOS[-1][0]                                   # empieza la foto grupal


def abierto(t):
    return any(a - 0.05 <= t < b for a, b in ABIERTOS)


def en_drop(t):
    return any(d - 0.35 <= t < d for d in DROPS)


mus = {k: np.zeros((N, 2)) for k in ("latido", "bajo", "cuerdas", "piano", "fx")}
n_comp = int(np.ceil(T / COMPAS)) + 1
c_cierre = int(CIERRE // COMPAS)
for c in range(n_comp):
    tc = c * COMPAS
    if tc >= T:
        break
    if c >= c_cierre and c - c_cierre < len(FINAL):
        raiz, acorde = FINAL[c - c_cierre]
    elif c >= c_cierre:
        raiz, acorde = FINAL[-1]
    else:
        raiz, acorde = PROG[c % 4]
    ab = abierto(tc + 0.1)
    poner(mus["cuerdas"], cuerdas(acorde, COMPAS + 0.8, brillo=2600 if ab else 1300), tc - 0.15, vol=0.6)
    poner(mus["bajo"], bajo(raiz - 12 + 12, COMPAS + 0.2), tc, vol=0.55 if ab else 0.4)
    if not en_drop(tc):
        poner(mus["latido"], latido(), tc, vol=0.9 if ab else 0.6)
    arp = [acorde[0], acorde[1], acorde[2], acorde[1] + 12, acorde[3], acorde[2], acorde[1] + 12, acorde[2]]
    for p in range(4):
        tp = tc + p * PULSO
        if tp >= T or en_drop(tp):
            continue
        if ab or abierto(tp):
            for k in range(2):
                poner(mus["piano"], eco(piano(arp[2 * p + k] + 12, 1.8, 0.5)), tp + k * OCHO,
                      pan=-0.2 if k else 0.2, vol=0.22)
            if c % 2 == 0:
                poner(mus["piano"], eco(piano(MOTIVO[p] + 12, 3.0, 0.9)), tp, vol=0.30)
            if p == 2:
                poner(mus["latido"], latido(0.6), tp)
        elif p in (0, 2):
            # bajo la voz: dos notas sueltas por compas, que no compitan con la palabra
            poner(mus["piano"], eco(piano(arp[p * 2] + 12, 3.0, 0.6), fb=0.25), tp, vol=0.16)

for t in IMPACTOS:
    raiz, acorde = PROG[int(t // COMPAS) % 4]
    poner(mus["fx"], crescendo([m + 12 for m in acorde], COMPAS), t - COMPAS - 0.35, vol=0.5)
    poner(mus["fx"], np.stack([golpe_grave()] * 2, axis=1), t, vol=0.55)

musica = mus["latido"] * 0.9 + mus["bajo"] + mus["cuerdas"] * 0.75 + mus["piano"] + mus["fx"]
# respiro antes de cada golpe: la musica casi se calla 0,35 s
gate = np.ones(N)
for d in DROPS:
    a, b = int((d - 0.35) * SR), int(d * SR)
    f = int(0.03 * SR)
    gate[a:b] = 0.2
    gate[a : a + f] = np.linspace(1, 0.2, f)
musica *= gate[:, None]
musica[: int(0.05 * SR)] *= np.linspace(0, 1, int(0.05 * SR))[:, None]
cola = np.ones(N)
a = int((T - 2.5) * SR)
cola[a:] = np.linspace(1, 0, N - a) ** 1.5
musica *= cola[:, None]


# --- voces (en sincronia con sus tomas) ---------------------------------------------------------
def leer_tramo(arch, a, b):
    tmp = os.path.join(PROY, "cache", "_voz.raw")
    ff("-ss", f"{a}", "-to", f"{b}", "-i", os.path.join(PROY, arch), "-vn", "-ac", "1", "-ar", str(SR),
       "-af", "highpass=f=100,afftdn=nf=-28:nr=10,afade=t=in:d=0.05,areverse,afade=t=in:d=0.10,areverse",
       "-f", "f32le", tmp)
    x = np.fromfile(tmp, dtype="<f4").astype(float)
    os.remove(tmp)
    return x


voz = np.zeros((N, 2))
hay_voz = np.zeros(N)
for arch, a, b, en in CFG["voces"]:
    x = leer_tramo(arch, a, b)
    x = x * 10 ** ((-16 - lufs_de(np.stack([x, x], 1))) / 20)
    poner(voz, np.stack([x, x], axis=1), en)
    hay_voz[int(en * SR) : int(en * SR) + len(x)] = 1

k = int(0.4 * SR)
suave = np.convolve(hay_voz, np.ones(k) / k, mode="same")
cama = 10 ** ((7 * (1 - suave)) / 20)
con_voz = hay_voz > 0
l_mus = lufs_de(musica[con_voz])
musica = musica * 10 ** ((-25 - l_mus) / 20) * cama[:, None]

l_voz = lufs_de(voz[con_voz])
g = 10 ** ((-14 - l_voz) / 20)
print(f"voz {l_voz:.1f} LUFS, musica {l_mus:.1f} LUFS -> ganancia comun {20*np.log10(g):+.1f} dB")


def limitar(x, techo=0.89):
    m = np.abs(x).max()
    return x if m <= techo else np.tanh(x / techo) * techo


escribir(os.path.join(PROY, "material", "mezcla.wav"), limitar((voz + musica) * g))
escribir(os.path.join(PROY, "material", "mezcla-sin-musica.wav"), limitar(voz * g))
escribir(os.path.join(PROY, "cache", "musica-sola.wav"), limitar(musica * g))
print("listo")
