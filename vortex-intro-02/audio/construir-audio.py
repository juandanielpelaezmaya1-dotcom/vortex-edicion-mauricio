"""Mezcla de vortex-intro-02: voz pulida + musica original + efectos.

    .venv/Scripts/python -I vortex-intro-02/audio/construir-audio.py      (desde la raiz)

Deja en audio/: voz.wav, musica.wav, efectos.wav, mezcla.wav (la que usa el render) y
mezcla-sin-musica.wav (S3). La voz sale de los mismos `tramos` que la imagen (color/armar.py);
los tiempos de los chats, del paneo y del cierre salen de manifest.json (tiempo final).

La musica es ORIGINAL, sintetizada aqui (sin licencia de por medio). Borrador 4: trap de
reto a 156 BPM en Fa# menor (antes F lidio a 100 BPM, se sentia tranquila). Si JD prefiere una cancion de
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
# Borrador 4: musica de reto, ORIGINAL y sintetizada aqui (sin licencia de por medio). Trap
# oscuro a 156 BPM en Fa# menor: 808 con deslizamiento, clap en el 3, hi-hats con redobles y
# una campana oscura. Los compases caen en la voz: drop en "Y no es mejor que tu" (3,90 s), drop
# en el paneo (13,13 s), capa extra en "En Vortex" (19,28 s), puente desde "negocio" (23,9 s)
# que sube hasta la cortina, y golpe final con la marca.
BPM = 156.0
PULSO = 60.0 / BPM
COMPAS = 4 * PULSO
T0 = 3.90 - 2 * COMPAS  # el compas 2 es el primer drop; el 8 cae en el paneo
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


def kalimba(midi, dur=1.6):
    env, t = suelta(dur, 0.001, 0.55)
    f = hz(midi)
    x = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 18)
    x += 0.12 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 6)
    return x * env


def ochocientos(midi, dur, desde=None):
    """808: seno saturado con caida de tono al golpe y deslizamiento opcional desde otra nota."""
    t = np.arange(int(dur * SR)) / SR
    f = hz(midi) * (1 + 1.6 * np.exp(-t * 45))
    if desde is not None:
        f = f * 2 ** ((desde - midi) / 12 * np.exp(-t * 14))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR)
    env = np.minimum(t / 0.003, 1) * np.exp(-t / 0.9) * np.clip((dur - t) / 0.03, 0, 1)
    return np.tanh(2.6 * x * env) / np.tanh(2.6)


def bombo():
    t = np.arange(int(0.3 * SR)) / SR
    f = 55 + 160 * np.exp(-t * 40)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14)
    clic = pasaaltos(rng.standard_normal(len(t)), 3000) * np.exp(-t * 400) * 0.4
    return np.tanh(1.8 * (x + clic))


def clap():
    t = np.arange(int(0.35 * SR)) / SR
    n = rng.standard_normal(len(t))
    env = np.zeros_like(t)
    for d in (0, 0.009, 0.018, 0.027):  # las manos no caen juntas
        env += (t >= d) * np.exp(-np.clip(t - d, 0, None) * (90 if d < 0.027 else 16))
    x = pasabajos(pasaaltos(n, 900), 7000) * env
    cuerpo = np.sin(2 * np.pi * 190 * t) * np.exp(-t * 35) * 0.5
    return x + cuerpo


def hat(abierto=False):
    t = np.arange(int((0.28 if abierto else 0.05) * SR)) / SR
    x = pasaaltos(rng.standard_normal(len(t)), 7500)
    return x * np.exp(-t * (14 if abierto else 90))


def campana(midi, dur=0.9):
    """Campana oscura (FM) para el riff."""
    env, t = suelta(dur, 0.002, 0.35)
    f = hz(midi)
    mod = np.sin(2 * np.pi * f * 3.5 * t) * 2.2 * np.exp(-t * 6)
    return np.sin(2 * np.pi * f * t + mod) * env


def colchon(notas, dur, corte=1400):
    t = np.arange(int(dur * SR)) / SR
    x = np.zeros_like(t)
    for m in notas:
        for d in (-0.1, 0.0, 0.1):
            x += ((t * hz(m) * 2 ** (d / 12) + rng.random()) % 1.0) * 2 - 1
    x = pasabajos(x / (len(notas) * 3), corte)
    return x * np.minimum(t / 0.4, 1) * np.clip((dur - t) / 0.3, 0, 1)


def subida(dur, f0=(300, 700, 1600, 3600, 7000)):
    L = int(dur * SR)
    ruido = rng.standard_normal(L)
    bandas = [pasabajos(pasaaltos(ruido, f), f * 2.2) for f in f0]
    pos = np.linspace(0, len(bandas) - 1, L)
    s = sum(b * np.clip(1 - abs(pos - i), 0, 1) for i, b in enumerate(bandas))
    return s * np.linspace(0, 1, L) ** 2.2


# Fa# menor: F#m | D | A | E (i VI III VII), riff de campana en corcheas con sincopa
RAICES = [42, 38, 45, 40]  # F#2 D2 A2 E2 (el 808 suena una octava abajo del colchon)
ACORDES = [[54, 57, 61], [50, 54, 57], [57, 61, 64], [52, 56, 59]]
RIFF = [(0, 78), (0.75, 81), (1.5, 78), (2, 85), (2.75, 83), (3.25, 81), (3.5, 78)]
OCHO = [(0, 1.4), (1.5, 0.9), (2.75, 0.6), (3.5, 0.5)]  # (pulso, duracion) del 808

mus = np.zeros((N, 2))
BO, CL, HC, HA = bombo(), clap(), hat(), hat(True)
C = M["cierre"]
FIN_VOZ = 28.66  # "...por nosotros" en el tiempo final
DROP1 = T0 + 2 * COMPAS  # 3,90
PANEO = T0 + 8 * COMPAS  # 13,13
VORTEX = T0 + 12 * COMPAS  # 19,28
PUENTE = T0 + 15 * COMPAS  # 23,90
FINAL = C["cortina_s"]

for c in range(-1, 24):
    ini = T0 + c * COMPAS
    if ini > T:
        break
    j = c % 4
    if ini >= PUENTE - 0.01:
        break
    intro = ini < DROP1 - 0.01
    lleno = ini >= VORTEX - 0.01
    # campana (en el intro, filtrada y sola)
    for k, m in RIFF:
        x = campana(m, 0.7)
        if intro:
            x = pasabajos(x, 1800)
        poner(mus, x, ini + k * PULSO, 0.3 if k % 1 else -0.2, 0.10 if intro else 0.13)
    if lleno:
        for k, m in RIFF[::2]:
            poner(mus, campana(m + 12, 0.4), ini + k * PULSO + PULSO / 2, 0.5, 0.05)
    poner(mus, colchon(ACORDES[j], COMPAS + 0.3), ini - 0.02, 0, 0.10 if intro else 0.14)
    # hi-hats: corcheas; semicorcheas desde el paneo; redoble al final de cada 2 compases
    paso = 0.25 if ini >= PANEO - 0.01 else 0.5
    k = 0.0
    while k < 4:
        poner(mus, HC, ini + k * PULSO, 0.25, 0.10 if (k % 1) else 0.14)
        k += paso
    if c % 2 == 1 and not intro:
        for r in range(6):  # tresillos de fusa en el ultimo pulso
            poner(mus, HC, ini + 3 * PULSO + r * PULSO / 6, -0.25, 0.06 + 0.012 * r)
    if intro:
        continue
    poner(mus, HA, ini + 1.5 * PULSO, -0.3, 0.07)
    # parada de un pulso antes de cada drop
    parada = abs(ini + COMPAS - PANEO) < 0.01 or abs(ini + COMPAS - VORTEX) < 0.01
    for k, d in OCHO:
        if parada and k >= 3:
            continue
        previa = RAICES[(j - 1) % 4] if k == 0 and c % 2 == 0 else None
        poner(mus, ochocientos(RAICES[j] - 12 + 12, d * PULSO * 1.6, previa), ini + k * PULSO, 0, 0.50)
        poner(mus, BO, ini + k * PULSO, 0, 0.45)
    if not parada:
        poner(mus, CL, ini + 2 * PULSO, 0, 0.32)
    else:
        poner(mus, CL, ini + 2 * PULSO, 0, 0.32)
        for r in range(4):  # redoble de clap hacia el drop
            poner(mus, CL, ini + 3 * PULSO + r * PULSO / 4, 0, 0.12 + 0.05 * r)

# Subida hacia el primer drop (el gancho)
poner(mus, subida(DROP1 - 1.2), 1.2, 0, 0.10)
# Antes del paneo, la subida de siempre
poner(mus, subida(COMPAS), PANEO - COMPAS, 0, 0.14)

# Puente: se va la bateria, queda el colchon filtrado y la campana lejos; sube hasta la cortina
dur_p = FINAL - PUENTE
poner(mus, colchon(ACORDES[0] + [66], dur_p + 0.2, 900), PUENTE, 0, 0.16)
for c in range(int(dur_p / COMPAS) + 1):
    for k, m in RIFF:
        poner(mus, pasabajos(campana(m, 0.8), 1400), PUENTE + c * COMPAS + k * PULSO, -0.2, 0.08)
    for k in range(4):
        poner(mus, ochocientos(RAICES[0] - 12 + 12, PULSO * 0.9), PUENTE + c * COMPAS + k * PULSO, 0, 0.18 * (1 + c * 0.25))
poner(mus, subida(FINAL - C["despega_s"] + 1.4), C["despega_s"] - 1.4, 0, 0.18)
# Redoble de clap y hats que acelera hacia la cortina
n = 12
for r in range(n):
    tt = FINAL - 1.2 * (1 - r / n) ** 1.4
    poner(mus, CL, tt, 0, 0.06 + 0.16 * r / n)
# Golpe final con la marca: 808 largo, clap, acorde y campana arriba
poner(mus, ochocientos(RAICES[0], 2.4), FINAL, 0, 0.55)
poner(mus, BO, FINAL, 0, 0.5)
poner(mus, CL, FINAL, 0, 0.3)
poner(mus, colchon(ACORDES[0] + [66, 69], T - FINAL + 0.2, 2200), FINAL - 0.02, 0, 0.20)
for j2, m in enumerate([78, 81, 85, 90]):
    poner(mus, campana(m, 1.4), FINAL + 1.25 + j2 * 0.12, -0.3 + 0.2 * j2, 0.08)

# Fundido final de la musica
fin = int((T - 0.9) * SR)
mus[fin:] *= np.linspace(1, 0, N - fin)[:, None] ** 1.5

# Si el manifest trae `musica.archivo`, esa pista reemplaza la sintetizada (los ayudantes de
# arriba se siguen usando para los efectos).
if M.get("musica", {}).get("archivo"):
    mu = M["musica"]
    ff("-ss", f"{mu['desde_s']:.3f}", "-t", f"{T + 0.5:.3f}", "-i", os.path.join(PROY, mu["archivo"]),
       "-ac", "2", "-ar", str(SR), "-af", "afade=t=in:d=0.12", "-c:a", "pcm_f32le", a("_pista.wav"))
    mus = leer_wav(a("_pista.wav"))[:N]
    os.remove(a("_pista.wav"))
    mus = np.pad(mus, ((0, max(0, N - len(mus))), (0, 0)))
    fin = int((T - 1.2) * SR)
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
tonos = [85, 88, 90, 81, 83, 86]  # Fa# menor
for j, b in enumerate(M["chats_gancho"]["mensajes"]):
    poner(fx, burbuja(tonos[j % 6]), b["en_s"] + 0.05, 0.25 if j % 2 else -0.25, 0.07)
    poner(fx, silbido(1.0), b["en_s"] - 0.1, 0.2 if j % 2 else -0.2, 0.05)

# Motion del borrador 4: un "pop" por tarjeta o fila, silbido en cada transicion, golpe bajo
# en el sello (S2: ~0,4 y fuera de la medicion de la voz)
MO = M["motion"]


def pop(midi, vol, en_s, pan=0.0):
    poner(fx, burbuja(midi), en_s, pan, vol)


def golpe_seco(dur=0.6):
    t = np.arange(int(dur * SR)) / SR
    x = np.sin(2 * np.pi * np.cumsum(45 + 90 * np.exp(-t * 30)) / SR) * np.exp(-t * 7)
    return x + pasaaltos(rng.standard_normal(len(t)), 2500) * np.exp(-t * 60) * 0.3


for tc in MO["cortes"]:
    poner(fx, silbido(0.45), tc - 0.3, 0, 0.30)
for tg in MO["golpes"]:
    poner(fx, golpe_seco(0.4), tg, 0, 0.12)
ca = MO["carrera"]
poner(fx, silbido(0.5), ca["desde_s"] - 0.15, 0.4, 0.10)
pop(90, 0.08, ca["gana_s"], 0.4)
ch = MO["chats"]
poner(fx, silbido(0.5), ch["desde_s"] - 0.15, -0.4, 0.10)
for j, tf in enumerate(ch["filas_s"]):
    pop([81, 85, 88][j], 0.07, tf + 0.05, -0.4)
pop(73, 0.09, ch["tarde_s"], -0.4)
pop(78, 0.07, ch["local_s"], 0.5)
for tv in ch["se_van_s"]:
    poner(fx, silbido(0.6), tv, 0.2, 0.10)
poner(fx, golpe_seco(), ch["sello_s"], -0.3, 0.38)
ca = MO["calendario"]
poner(fx, silbido(0.5), ca["desde_s"] - 0.15, -0.3, 0.10)
for j, tn in enumerate(MO["notificaciones"]["en_s"]):
    pop(tonos[j % 6], 0.07, tn + 0.05, 0.35)
ag = MO["agente"]
pop(78, 0.09, ag["vortex_s"])
poner(fx, silbido(0.45), ag["agente_s"] - 0.1, 0, 0.12)
pop(85, 0.08, ag["whatsapp_s"], 0.3)
cc = MO["chat_cierre"]
poner(fx, silbido(0.5), cc["desde_s"] - 0.15, 0, 0.10)
pop(83, 0.07, cc["desde_s"] + 0.25, 0.3)
pop(88, 0.08, cc["responde_s"], -0.3)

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
# La musica nueva sale mucho mas fuerte que la de antes: se nivela a -16 LUFS antes de mezclar
# (bajo la voz queda ~7,5 dB abajo con el ducking y la curva de nivel).
escribir_wav(a("_mus.wav"), mus)
mus *= 10 ** ((-14.5 - lufs(a("_mus.wav"))) / 20)
os.remove(a("_mus.wav"))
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
    ff("-i", a("_tmp.wav"), "-af", f"volume={g:.2f}dB,alimiter=limit=0.82:attack=2:release=50:level=disabled",
       "-ar", str(SR), "-c:a", "pcm_s24le", a(nombre))
    os.remove(a("_tmp.wav"))
    print(nombre, "->", round(lufs(a(nombre)), 1), "LUFS")
