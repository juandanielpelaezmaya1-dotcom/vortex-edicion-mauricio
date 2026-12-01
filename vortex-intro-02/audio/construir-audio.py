"""Mezcla de vortex-intro-02: voz pulida + musica original + efectos.

    .venv/Scripts/python -I vortex-intro-02/audio/construir-audio.py      (desde la raiz)

Deja en audio/: voz.wav, musica.wav, efectos.wav, mezcla.wav (la que usa el render) y
mezcla-sin-musica.wav (S3). La voz sale de los mismos `tramos` que la imagen (color/armar.py);
los tiempos de los chats, del paneo y del cierre salen de manifest.json (tiempo final).

La musica es ORIGINAL, sintetizada aqui (sin licencia de por medio): F lidio a 100 BPM,
pulsos de kalimba y pluck con la cuarta aumentada (la "curiosidad"), shaker y bombo suaves,
con el compas cayendo justo en el paneo del 20,09 s. Si JD prefiere una cancion de
biblioteca, se reemplaza musica.wav y se vuelve a correr la mezcla.
"""
import json
import os
import struct
import subprocess
import sys

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
PROY = os.path.dirname(AQUI)
M = json.load(open(os.path.join(PROY, "manifest.json"), encoding="utf-8"))
SR = 48000
T = M["total_s"]
N = int(T * SR)
rng = np.random.default_rng(7)


def ff(*args):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-y", *args], capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit(r.stderr[-2000:])
    return r.stderr


def leer_wav(ruta):
    b = open(ruta, "rb").read()
    i = b.find(b"data")
    n = struct.unpack("<I", b[i + 4 : i + 8])[0]
    ch = struct.unpack("<H", b[22:24])[0]
    return np.frombuffer(b[i + 8 : i + 8 + n], dtype="<f4").reshape(-1, ch).copy()


def escribir_wav(ruta, x):
    x = np.ascontiguousarray(x.astype("<f4"))
    ch = x.shape[1]
    datos = x.tobytes()
    cab = b"RIFF" + struct.pack("<I", 36 + len(datos)) + b"WAVEfmt " + struct.pack(
        "<IHHIIHH", 16, 3, ch, SR, SR * ch * 4, ch * 4, 32
    ) + b"data" + struct.pack("<I", len(datos))
    open(ruta, "wb").write(cab + datos)


def lufs(ruta):
    log = ff("-i", ruta, "-af", "ebur128", "-f", "null", "-")
    linea = [l for l in log.splitlines() if l.strip().startswith("I:")][-1]
    return float(linea.split()[1])


def a(ruta):
    return os.path.join(AQUI, ruta)


# ------------------------------------------------------------------ voz
# Viene de Adobe Podcast a -10,6 LUFS y pegada al techo: no necesita mas limpieza (el
# denoise otra vez la deja metalica). Se le quita el retumbe y la caja, se suaviza la S,
# se comprime poco y se nivela a -16 LUFS con ganancia fija.
src = os.path.join(PROY, M["material"])
# Los tramos del material, pegados con un fundido de 8 ms para que el corte no haga clic
FPS = M["fps"]
partes = []
for j, tr in enumerate(M["tramos"]):
    a0, b0 = tr["desde_cuadro"] / FPS, tr["hasta_cuadro"] / FPS
    partes.append(f"[0:a]atrim={a0:.5f}:{b0:.5f},asetpts=PTS-STARTPTS,afade=t=in:d=0.008,afade=t=out:st={b0 - a0 - 0.008:.5f}:d=0.008[a{j}]")
corte = ";".join(partes) + ";" + "".join(f"[a{j}]" for j in range(len(partes))) + f"concat=n={len(partes)}:v=0:a=1,"
ff("-i", src, "-vn", "-ac", "1", "-ar", str(SR), "-filter_complex", corte +
   "highpass=f=75,equalizer=f=240:t=q:w=1.1:g=-2.2,equalizer=f=3800:t=q:w=1.2:g=1.2,"
   "equalizer=f=11000:t=q:w=0.8:g=-1.0,deesser=i=0.35:m=0.5:f=0.5,"
   "acompressor=threshold=0.12:ratio=2.2:attack=6:release=140:knee=4:makeup=1",
   "-c:a", "pcm_f32le", a("_voz_pre.wav"))
g = -16.0 - lufs(a("_voz_pre.wav"))
ff("-i", a("_voz_pre.wav"), "-af", f"volume={g:.2f}dB,alimiter=limit=0.84:attack=3:release=60:level=disabled",
   "-c:a", "pcm_f32le", a("voz.wav"))
os.remove(a("_voz_pre.wav"))
voz = leer_wav(a("voz.wav"))[:, 0]
voz = np.pad(voz, (0, max(0, N - len(voz))))[:N]

# ------------------------------------------------------------------ musica
BPM = 100.0
PULSO = 60.0 / BPM
COMPAS = 4 * PULSO
T0 = M["paneo"]["corte"] / M["fps"] - 8 * COMPAS  # el compas 8 cae en el paneo
t_all = np.arange(N) / SR


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def suelta(n_seg, ataque, caida):
    t = np.arange(int(n_seg * SR)) / SR
    return np.minimum(t / ataque, 1.0) * np.exp(-t / caida), t


def poner(buf, x, en_s, pan=0.0, vol=1.0):
    i = int(round(en_s * SR))
    if i >= N:
        return
    if i < 0:
        x = x[-i:]
        i = 0
    x = x[: N - i]
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    buf[i : i + len(x), 0] += x * vol * l * 1.41
    buf[i : i + len(x), 1] += x * vol * r * 1.41


def pluck(midi, dur=0.9, brillo=1.0):
    env, t = suelta(dur, 0.002, 0.22)
    f = hz(midi)
    x = np.zeros_like(t)
    for k in range(1, 9):
        if f * k > 15000:
            break
        x += (1 / k**1.25) * np.sin(2 * np.pi * f * k * t) * np.exp(-t * (2.5 + k * 2.2 / brillo))
    return x * env


def kalimba(midi, dur=1.6):
    env, t = suelta(dur, 0.001, 0.55)
    f = hz(midi)
    x = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 18)
    x += 0.12 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 6)
    return x * env


def pasabajos(x, corte):
    X = np.fft.rfft(x)
    fr = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / np.sqrt(1 + (fr / corte) ** 4)
    return np.fft.irfft(X, len(x))


def pasaaltos(x, corte):
    X = np.fft.rfft(x)
    fr = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / np.sqrt(1 + (corte / np.maximum(fr, 1)) ** 4)
    return np.fft.irfft(X, len(x))


def pad(notas, dur):
    t = np.arange(int(dur * SR)) / SR
    x = np.zeros_like(t)
    for m in notas:
        for d in (-0.09, 0.0, 0.08):
            ph = rng.random()
            x += ((t * hz(m) * 2 ** (d / 12) + ph) % 1.0) * 2 - 1
    x = pasabajos(x / (len(notas) * 3), 1500)
    env = np.minimum(t / 0.7, 1) * np.minimum((dur - t) / 0.6, 1).clip(0)
    return x * env


def bombo():
    t = np.arange(int(0.45 * SR)) / SR
    f = 48 + 70 * np.exp(-t * 32)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) * np.minimum(t / 0.002, 1)


def shaker():
    t = np.arange(int(0.09 * SR)) / SR
    return pasaaltos(rng.standard_normal(len(t)), 6500) * np.exp(-t * 55) * np.minimum(t / 0.006, 1)


def chasquido():
    t = np.arange(int(0.25 * SR)) / SR
    x = pasaaltos(rng.standard_normal(len(t)), 1800) * np.exp(-t * 28)
    x += 0.5 * np.sin(2 * np.pi * 1900 * t) * np.exp(-t * 60)
    return x


# F lidio: Fmaj9 | G/F | Am7 | G6
ACORDES = [[53, 57, 60, 64, 67], [53, 55, 59, 62], [57, 60, 64, 67], [55, 59, 62, 64]]
BAJOS = [41, 41, 45, 43]
ARPEGIO = [0, 2, 1, 3, 2, 1, 3, 4]  # indices dentro del acorde, en corcheas

mus = np.zeros((N, 2))
SH = shaker()
BO = bombo()
CH = chasquido()

# Tramos (en segundos de la linea de tiempo)
C = M["cierre"]
FIN_VOZ = 28.66  # "...por nosotros" en el tiempo final
PANEO = T0 + 8 * COMPAS
QUIEBRE = T0 + 14 * COMPAS  # 27,53: se va el ritmo, queda el colchon mientras sale el logo
CHAT = 1e9  # (el chat del cierre se fue en el borrador 2)
FINAL = C["cortina_s"]  # el acorde final cae cuando la cortina azul cubre el cuadro

for c in range(-1, 18):
    ini = T0 + c * COMPAS
    if ini > T:
        break
    ac = ACORDES[c % 4]
    if ini >= QUIEBRE - 0.01:
        # colchon suave hasta la cortina y el acorde final con la marca
        poner(mus, pad(ACORDES[3], FINAL - ini + 0.5), ini - 0.05, 0, 0.22)
        fin_dur = T - FINAL + 0.2
        poner(mus, pad(ACORDES[0] + [72], fin_dur), FINAL - 0.02, 0, 0.30)
        for j, m in enumerate([72, 76, 79, 84]):
            poner(mus, kalimba(m, 2.2), FINAL + j * PULSO / 2, -0.3 + 0.2 * j, 0.16)
        for j, m in enumerate([79, 84, 88]):  # las letras del wordmark
            poner(mus, kalimba(m, 1.6), FINAL + 1.15 + j * 0.16, 0.2, 0.08)
        poner(mus, pluck(BAJOS[0], 2.4, 0.5), FINAL, 0, 0.42)
        poner(mus, BO, FINAL, 0, 0.45)
        break
    poner(mus, pad(ac, COMPAS + 0.6), ini - 0.05, 0, 0.30 if ini < 5.6 else 0.24)
    intro = ini < 5.6
    lleno = ini >= PANEO - 0.01 and ini < QUIEBRE - 0.01
    # pluck en corcheas (en el intro, solo negras)
    for k in range(8):
        if intro and k % 2:
            continue
        m = ac[ARPEGIO[k] % len(ac)] + 12 + (12 if lleno and k in (3, 7) else 0)
        poner(mus, pluck(m, 0.8, 1.3 if lleno else 1.0), ini + k * PULSO / 2, -0.45 if k % 2 else 0.45,
              0.11 if intro else 0.13)
    # kalimba: la pregunta (la cuarta aumentada, Si) en el intro y el chat
    if intro or ini >= CHAT - 0.01:
        for j, m in enumerate([72, 71, 72, 76] if c % 2 else [79, 77, 76, 71]):
            poner(mus, kalimba(m), ini + j * PULSO + (PULSO / 2 if j == 3 else 0), 0.25, 0.13)
    elif lleno and c % 2:
        for j, m in enumerate([76, 79, 81, 79]):
            poner(mus, kalimba(m + 12, 1.0), ini + 2 * PULSO + j * PULSO / 2, 0.35, 0.07)
    if intro:
        continue
    # bajo
    for k in (0, 2.5):
        poner(mus, pluck(BAJOS[c % 4], 0.7, 0.45), ini + k * PULSO, 0, 0.45)
    # shaker en semicorcheas, acento a contratiempo
    for k in range(16):
        poner(mus, SH, ini + k * PULSO / 4, 0.3, 0.05 if k % 2 == 0 else 0.085)
    sin_bombo = (QUIEBRE - 0.01 <= ini < CHAT - 0.01) or (PANEO - COMPAS - 0.01 <= ini < PANEO - 0.01)
    if not sin_bombo:
        for k in (0, 2, 2.75) if lleno else (0, 2):
            poner(mus, BO, ini + k * PULSO, 0, 0.5)
    if lleno or ini >= CHAT - 0.01:
        for k in (1, 3):
            poner(mus, CH, ini + k * PULSO, -0.1, 0.09)

# Subida antes del paneo: ruido que abre del grave al agudo durante un compas
L = int(COMPAS * SR)
ruido = rng.standard_normal(L)
bandas = [pasabajos(pasaaltos(ruido, f0), f0 * 2.2) for f0 in (300, 700, 1600, 3600, 7000)]
pos = np.linspace(0, len(bandas) - 1, L)
sub = sum(b * np.clip(1 - abs(pos - i), 0, 1) for i, b in enumerate(bandas))
sub *= np.linspace(0, 1, L) ** 2.2
poner(mus, sub, PANEO - COMPAS, 0, 0.16)

# Fundido final de la musica
fin = int((T - 0.9) * SR)
mus[fin:] *= np.linspace(1, 0, N - fin)[:, None] ** 1.5

# ------------------------------------------------------------------ efectos
fx = np.zeros((N, 2))


def silbido(dur=0.55):
    t = np.arange(int(dur * SR)) / SR
    n = rng.standard_normal(len(t))
    x = pasabajos(pasaaltos(n, 500), 5000)
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2.5
    return x * env


def burbuja(midi):
    t = np.arange(int(0.22 * SR)) / SR
    f = hz(midi) * (1 + 0.5 * np.exp(-t * 60))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 22) * np.minimum(t / 0.003, 1)


# Paneo hacia la derecha: el silbido viaja de izquierda a derecha y pega en el corte
w = silbido()
corte = M["paneo"]["corte"] / M["fps"]
i0 = int((corte - 0.3) * SR)
pan = np.linspace(-0.8, 0.8, len(w))
fx[i0 : i0 + len(w), 0] += w * np.cos((pan + 1) * np.pi / 4) * 1.41 * 0.38
fx[i0 : i0 + len(w), 1] += w * np.sin((pan + 1) * np.pi / 4) * 1.41 * 0.38

# Chats del gancho: un "pop" afinado en F lidio y un aire lento por cada ventana
tonos = [84, 88, 91, 83, 86, 89]
for j, b in enumerate(M["chats_gancho"]["mensajes"]):
    poner(fx, burbuja(tonos[j % 6]), b["en_s"] + 0.05, 0.25 if j % 2 else -0.25, 0.07)
    poner(fx, silbido(1.0), b["en_s"] - 0.1, 0.2 if j % 2 else -0.2, 0.05)

# Cierre: brillo cuando la pantalla se vuelve la marca, subida al despegar y golpe suave (S2)
brillo = sum(kalimba(m, 1.4) * 0.5 for m in (96, 100, 103))
poner(fx, pasaaltos(brillo, 2000), C["pantalla_desde_s"] + 0.3, -0.3, 0.06)
L = int((C["cortina_s"] - C["despega_s"] + 0.5) * SR)
ruido = rng.standard_normal(L)
bandas = [pasabajos(pasaaltos(ruido, f0), f0 * 2.2) for f0 in (400, 900, 2000, 4500, 9000)]
pos = np.linspace(0, len(bandas) - 1, L)
sub = sum(b * np.clip(1 - abs(pos - i), 0, 1) for i, b in enumerate(bandas)) * np.linspace(0, 1, L) ** 2
poner(fx, sub, C["despega_s"] - 0.5, 0, 0.22)
w = silbido(0.8)
poner(fx, w, C["cortina_s"] - 0.5, 0, 0.3)
t_g = np.arange(int(1.2 * SR)) / SR
golpe = np.sin(2 * np.pi * np.cumsum(40 + 50 * np.exp(-t_g * 20)) / SR) * np.exp(-t_g * 3.5)
poner(fx, golpe, C["cortina_s"], 0, 0.35)

# ------------------------------------------------------------------ mezcla
# Musica bajo la voz: compresion lateral con la voz como llave (sube sola en las pausas)
# y una curva que la deja abrir cuando JP termina de hablar.
env_voz = np.sqrt(np.convolve(voz**2, np.ones(int(0.05 * SR)) / int(0.05 * SR), mode="same"))
env_voz = np.convolve(env_voz, np.ones(int(0.25 * SR)) / int(0.25 * SR), mode="same")
duck = 1 / (1 + (env_voz / 0.025) ** 1.2)  # ~ -6 dB con voz, 0 dB en silencio
nivel = np.interp(t_all, [0, FIN_VOZ - 0.2, FIN_VOZ + 1.0, T], [0.6, 0.6, 1.4, 1.4])
mus_m = mus * (0.55 + 0.45 * duck)[:, None] * nivel[:, None]

escribir_wav(a("musica.wav"), mus)
escribir_wav(a("efectos.wav"), fx)

voz2 = np.stack([voz, voz], axis=1)
for nombre, mezcla in (("mezcla.wav", voz2 + mus_m * 0.8 + fx), ("mezcla-sin-musica.wav", voz2 + fx)):
    escribir_wav(a("_tmp.wav"), mezcla)
    g = -14.0 - lufs(a("_tmp.wav"))
    ff("-i", a("_tmp.wav"), "-af", f"volume={g:.2f}dB,alimiter=limit=0.89:attack=2:release=50:level=disabled",
       "-ar", str(SR), "-c:a", "pcm_s24le", a(nombre))
    os.remove(a("_tmp.wav"))
    print(nombre, "->", round(lufs(a(nombre)), 1), "LUFS")
