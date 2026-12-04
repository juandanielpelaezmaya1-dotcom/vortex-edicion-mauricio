"""Mezcla de Empanadas Majo: la musica original del montaje + efectos sintetizados.

    _assets/audio-venv/Scripts/python -I empanadas-majo-logo/audio/mezcla.py      (desde la raiz)

El estudio no tiene banco de efectos (manual, 8): todos se sintetizan aqui, sin licencias.
Lee manifest.json (cortes y su tipo) y arma:
  - Un efecto por transicion, con el pico justo en el corte:
      zoom       whoosh que sube + golpe grave muy corto
      barrido    whoosh que cruza de un lado al otro del estereo (sigue la direccion)
      vertical   whoosh mas oscuro
      giro       whoosh con aleteo (remolino)
      destello   brillo de aire con campanita inarmonica
      desenfoque soplo suave
  - La musica original baja en los ultimos 0,45 s mientras un soplo sube hacia el blanco.
  - Cierre del logo, solo en las acciones que importan (tiempos de T_LOGO en TradicionAbuela.tsx):
      la abuela aparece (florecer grave + aire), el corazon salta (pop), la flor abre (roce),
      cada letra cae (tic muy bajo que sube de tono), la ultima letra se asienta (golpe suave),
      el brillo cruza las letras (destellito) y una cama calida muy baja sostiene la tarjeta.
Deja cache/mezcla.wav (48 kHz) y cache/sfx-solo.wav para revisar los efectos sin la musica.
"""
import json
import os
import subprocess
import sys
import wave

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

AQUI = os.path.dirname(os.path.abspath(__file__))
PROY = os.path.dirname(AQUI)
M = json.load(open(os.path.join(PROY, "manifest.json"), encoding="utf-8"))
SR = 48000
FPS = M["fps"]
N_VIDEO = M["fuente_cuadros"]
T_FIN_VIDEO = N_VIDEO / FPS

# Copia de T_LOGO (_render/src/TradicionAbuela.tsx). Si cambia alla, cambia aqui.
LOGO = {
    "abuela": 0.1,
    "corazon": 1.08,
    "flor": 1.26,
    "letras": 1.52,
    "pasoLetra": 0.058,
    "pausaLinea": 0.08,
    "brillo": 3.0,
    "total": 6.0,
}
T_TOTAL = T_FIN_VIDEO + LOGO["total"]
N = int(round(T_TOTAL * SR))
rng = np.random.default_rng(12)

# Volumenes generales (S2: los golpes bajos). Ajustar aqui si JD pide mas o menos.
# 2026-12-03: JD pidio quitar los efectos de las transiciones y los del logo (no le gustaron).
# Quedan en 0: la mezcla es solo la musica original. Para volver a probarlos: 0.55 y 1.2.
VOL_TRANS = 0.0
VOL_LOGO = 0.0


def ff(*args):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-y", *args], capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit(r.stderr[-2000:])


def leer_wav(ruta):
    with wave.open(ruta, "rb") as w:
        x = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(np.float64) / 32768
        return x.reshape(-1, w.getnchannels())


def escribir(ruta, x):
    x = np.clip(x, -1, 1)
    with wave.open(ruta, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())


# ------------------------------------------------------------------ sintesis
def ruido(n):
    return rng.standard_normal(n)


def svf_banda(x, fc, q=1.2):
    """Filtro de estado variable (pasabanda) con frecuencia que cambia muestra a muestra."""
    y = np.zeros_like(x)
    lo = bp = 0.0
    damp = 1.0 / q
    f = 2 * np.sin(np.pi * np.clip(fc, 20, SR / 6) / SR)
    for i in range(len(x)):
        hp = x[i] - lo - damp * bp
        bp += f[i] * hp
        lo += f[i] * bp
        y[i] = bp
    return y


def envolvente(n, pico, ataque_exp=2.2, caida_exp=1.6):
    """Sube hasta `pico` (0-1 de la duracion) y cae: curva de whoosh."""
    t = np.linspace(0, 1, n)
    e = np.where(t < pico, (t / pico) ** ataque_exp, ((1 - t) / (1 - pico)) ** caida_exp)
    return e


def pan(x, p):
    """p: -1 izquierda, 1 derecha (puede ser un arreglo). Ley de potencia constante."""
    ang = (np.asarray(p) + 1) * np.pi / 4
    return np.stack([x * np.cos(ang), x * np.sin(ang)], axis=1)


def whoosh(dur, pico, f0, f1, f2=None, q=1.4, aleteo=0.0):
    n = int(dur * SR)
    t = np.linspace(0, 1, n)
    f2 = f0 if f2 is None else f2
    fc = np.where(t < pico, f0 + (f1 - f0) * (t / pico) ** 1.5, f1 + (f2 - f1) * ((t - pico) / (1 - pico)) ** 0.8)
    y = svf_banda(ruido(n), fc, q)
    y *= envolvente(n, pico)
    if aleteo:
        y *= 1 - 0.45 * (0.5 + 0.5 * np.sin(2 * np.pi * aleteo * t * dur))
    return y / (np.max(np.abs(y)) + 1e-9)


def golpe(dur=0.22, f0=95, f1=48):
    n = int(dur * SR)
    t = np.arange(n) / SR
    fr = f1 + (f0 - f1) * np.exp(-t * 28)
    fase = 2 * np.pi * np.cumsum(fr) / SR
    return np.sin(fase) * np.exp(-t * 16) * (1 - np.exp(-t * 900))


def campana(freqs, dur, caida=4.0, ataque=0.004):
    n = int(dur * SR)
    t = np.arange(n) / SR
    y = sum(np.sin(2 * np.pi * f * t) * a for f, a in freqs)
    return y * np.exp(-t * caida) * (1 - np.exp(-t / ataque))


def aire(dur, fl, fh, ataque, caida):
    n = int(dur * SR)
    t = np.arange(n) / SR
    sos = butter(2, [fl, fh], btype="band", fs=SR, output="sos")
    y = sosfilt(sos, ruido(n))
    y /= np.max(np.abs(y)) + 1e-9
    return y * (1 - np.exp(-t / ataque)) * np.exp(-np.maximum(0, t - ataque) * caida)


def pop(f0=380, f1=980, dur=0.09):
    n = int(dur * SR)
    t = np.arange(n) / SR
    fr = f0 + (f1 - f0) * (1 - np.exp(-t * 60))
    y = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t * 55)
    return y * (1 - np.exp(-t * 4000))


def tic(f, dur=0.05):
    n = int(dur * SR)
    t = np.arange(n) / SR
    y = np.sin(2 * np.pi * f * t) * 0.7 + np.sin(2 * np.pi * f * 2.76 * t) * 0.3
    return y * np.exp(-t * 90) * (1 - np.exp(-t * 6000))


sfx = np.zeros((N, 2))


def poner(x, en_s, vol, p=0.0):
    """Coloca un efecto (mono o estereo) con su inicio en `en_s`."""
    if x.ndim == 1:
        x = pan(x, p)
    i = int(round(en_s * SR))
    j = min(N, i + len(x))
    if i < 0:
        x = x[-i:]
        i = 0
    sfx[i:j] += x[: j - i] * vol


# ------------------------------------------------------------------ transiciones
for k, c in enumerate(M["cortes"]):
    tc = c["cuadro"] / FPS  # el corte
    d = c.get("dir", 1)
    tipo = c["tipo"]
    var = 0.9 + 0.2 * rng.random()  # que no suenen todos identicos
    if tipo == "zoom":
        w = whoosh(0.42, 0.72, 280 * var, 2600 * var, 900, q=1.6)
        poner(w, tc - 0.42 * 0.72, 0.30 * VOL_TRANS)
        poner(golpe(), tc - 0.005, 0.32 * VOL_TRANS)
    elif tipo in ("barrido", "vertical"):
        dur, pico = 0.36, 0.5
        f1 = (1900 if tipo == "barrido" else 1250) * var
        w = whoosh(dur, pico, 500, f1, 450, q=1.8)
        n = len(w)
        recorrido = np.linspace(-0.75 * d, 0.75 * d, n) if tipo == "barrido" else np.zeros(n)
        poner(pan(w, recorrido), tc - dur * pico, 0.34 * VOL_TRANS)
    elif tipo == "giro":
        w = whoosh(0.44, 0.6, 400, 2000 * var, 600, q=1.5, aleteo=16)
        n = len(w)
        poner(pan(w, 0.5 * np.sin(np.linspace(0, 2 * np.pi, n)) * d), tc - 0.44 * 0.6, 0.32 * VOL_TRANS)
    elif tipo == "destello":
        a = aire(0.9, 4500, 11000, 0.09, 4.0)
        poner(pan(a, 0), tc - 0.09, 0.16 * VOL_TRANS)
        cb = campana([(2093, 0.5), (3136 * 1.003, 0.32), (4699, 0.18)], 1.2, caida=3.2)
        poner(np.stack([cb, np.roll(cb, 240)], axis=1), tc - 0.004, 0.09 * VOL_TRANS)
        w = whoosh(0.3, 0.85, 700, 3200, 3000, q=1.2)
        poner(w, tc - 0.3 * 0.85, 0.16 * VOL_TRANS)
    elif tipo == "desenfoque":
        a = aire(0.4, 300, 1600, 0.12, 9)
        poner(a, tc - 0.12, 0.3 * VOL_TRANS)

# ------------------------------------------------------------------ hacia el blanco y el logo
t0 = T_FIN_VIDEO
blanco = M["cierre"]["blanco_s"]
w = whoosh(blanco + 0.25, 0.8, 600, 5200, 4000, q=1.1)
poner(w, t0 - blanco - 0.05, 0.16 * VOL_LOGO)

# La abuela aparece: florecer grave y aire que se abre.
ta = t0 + LOGO["abuela"]
n = int(1.4 * SR)
tt = np.arange(n) / SR
flor_grave = (np.sin(2 * np.pi * 110 * tt) + 0.5 * np.sin(2 * np.pi * 165 * tt) + 0.25 * np.sin(2 * np.pi * 220 * tt))
flor_grave *= (1 - np.exp(-tt / 0.05)) * np.exp(-tt * 3.2)
poner(flor_grave / 1.75, ta, 0.20 * VOL_LOGO)
poner(aire(1.1, 2500, 9000, 0.12, 3.5), ta, 0.07 * VOL_LOGO, p=-0.1)

# El corazon salta.
poner(pop(), t0 + LOGO["corazon"] + 0.03, 0.22 * VOL_LOGO, p=0.05)

# La flor abre: un roce corto.
poner(aire(0.22, 3000, 7000, 0.02, 18), t0 + LOGO["flor"] + 0.02, 0.07 * VOL_LOGO, p=0.45)
poner(aire(0.22, 3000, 7000, 0.02, 18), t0 + LOGO["flor"] - 0.08, 0.05 * VOL_LOGO, p=-0.45)

# Las letras: un tic muy bajo por letra, que sube de tono; golpe suave al asentarse la ultima.
for i in range(19):
    linea = 0 if i < 9 else 1
    tl = t0 + LOGO["letras"] + i * LOGO["pasoLetra"] + (LOGO["pausaLinea"] if linea else 0) + 0.06
    f = 900 * 2 ** (i / 24)
    poner(tic(f), tl, 0.05 * VOL_LOGO, p=-0.5 + i / 18)
t_ultima = t0 + LOGO["letras"] + 18 * LOGO["pasoLetra"] + LOGO["pausaLinea"] + 0.12
poner(golpe(0.3, 120, 60), t_ultima, 0.2 * VOL_LOGO)
poner(aire(0.35, 800, 3500, 0.01, 10), t_ultima, 0.05 * VOL_LOGO)

# El brillo cruza las letras.
tb = t0 + LOGO["brillo"] + 0.3
for j, (f, dt) in enumerate([(3520, 0), (4699, 0.06), (5274, 0.12), (7040, 0.18)]):
    poner(campana([(f, 1)], 0.9, caida=5), tb + dt, 0.035 * VOL_LOGO, p=-0.4 + j * 0.27)

# Cama calida muy baja bajo la tarjeta (acorde abierto, entra con la abuela y se apaga al final).
n = int((LOGO["total"] - LOGO["abuela"]) * SR)
tt = np.arange(n) / SR
cama = sum(np.sin(2 * np.pi * f * tt + k) * a for k, (f, a) in enumerate([(130.81, 1), (196.0, 0.7), (329.63, 0.45), (493.88, 0.25)]))
cama *= np.minimum(1, tt / 0.8) * np.minimum(1, (tt[-1] - tt) / 1.2)
cama *= 1 + 0.08 * np.sin(2 * np.pi * 0.4 * tt)
poner(np.stack([cama, np.roll(cama, 300)], axis=1) / 2.4, ta, 0.10 * VOL_LOGO)

# ------------------------------------------------------------------ musica original
cache = os.path.join(PROY, "cache")
os.makedirs(cache, exist_ok=True)
orig_wav = os.path.join(cache, "musica-original.wav")
ff("-i", os.path.join(PROY, M["video"]), "-vn", "-ac", "2", "-ar", str(SR), "-c:a", "pcm_s16le", orig_wav)
mus = leer_wav(orig_wav)
musica = np.zeros((N, 2))
m = min(len(mus), N)
musica[:m] = mus[:m]
# Baja en los ultimos 0,45 s del video (antes cortaba seco) para que el blanco respire.
i0 = int((T_FIN_VIDEO - 0.45) * SR)
i1 = int(T_FIN_VIDEO * SR)
musica[i0:i1] *= np.cos(np.linspace(0, np.pi / 2, i1 - i0))[:, None]
musica[i1:] = 0

escribir(os.path.join(cache, "sfx-solo.wav"), sfx)
mezcla = musica * 0.89 + sfx  # -1 dB a la musica para dejar aire a los efectos
crudo = os.path.join(cache, "mezcla-cruda.wav")
wavfile.write(crudo, SR, mezcla.astype(np.float32))  # flotante: el limitador ve los picos sin recortar
# Limitador final a -1 dBTP: la musica original ya llega a 0 dB.
ff("-i", crudo, "-af", "alimiter=limit=0.85:attack=3:release=60:level=disabled", "-ar", str(SR), "-c:a", "pcm_s16le",
   os.path.join(cache, "mezcla.wav"))
print(f"mezcla.wav: {T_TOTAL:.2f} s, {len(M['cortes'])} transiciones con efecto")
