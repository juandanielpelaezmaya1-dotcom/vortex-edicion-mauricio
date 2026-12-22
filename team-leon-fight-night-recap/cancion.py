"""Musica del borrador 3: la cancion que mando Mauricio, alargada a 120 s y con los efectos al corte.

material/musica/crab_audio-achievements-in-sports-303270.mp3: 92 BPM, primer pulso en 0,018 s.
Estructura (pulsos): intro 0-16, drop A 16-48, puente 48-80, drop B 80-144, salida 144-164 (+cola).
Para llegar a 120 s se repite el bloque 32-48 del drop A (4 compases) justo despues de si mismo:
la frase se empalma en el borde y el resto de la cancion queda intacta. 184 pulsos = 120,0 s.
Los efectos (golpe, campana, boom, barrido) van despues de normalizar, bajos (S2).
Salida: cache/musica.wav. Correr: ../.venv/Scripts/python cancion.py
"""
import json, os, subprocess, re
import numpy as np
from scipy.io import wavfile

PROY = os.path.dirname(os.path.abspath(__file__))
C = lambda *p: os.path.join(PROY, *p)
M = json.load(open(C("montaje.json"), encoding="utf-8"))
SR, BPM, T0 = 48000, 92.0, 0.018
PUL = 60 / BPM
FPS = M["fps"]

def leer(src):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)

x = leer(C("material", "musica", "crab_audio-achievements-in-sports-303270.mp3"))
b = lambda k: int(round((T0 + k * PUL) * SR))
partes = [x[b(0):b(48)], x[b(32):b(48)], x[b(48):]]
F = int(0.008 * SR)  # 8 ms de fundido cruzado en cada empalme
out = partes[0]
for p in partes[1:]:
    r = np.linspace(0, 1, F)[:, None]
    out = np.concatenate([out[:-F], out[-F:] * (1 - r) + p[:F] * r, p[F:]])
TOTAL = int(round(184 * PUL * FPS)) / FPS
n = int(round(TOTAL * SR))
out = np.pad(out, ((0, max(0, n - len(out))), (0, 0)))[:n]
f = int(0.5 * SR); out[-f:] *= np.linspace(1, 0, f)[:, None]
wavfile.write(C("cache", "cancion-larga.wav"), SR, out.astype(np.float32))

# normalizar la cancion a -15 LUFS (deja aire para los efectos y el limitador)
med = subprocess.run(["ffmpeg", "-hide_banner", "-i", C("cache", "cancion-larga.wav"), "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
I = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", med)[-1])
out *= 10 ** ((-15 - I) / 20)
print(f"cancion {len(out)/SR:.2f} s, {I:.1f} LUFS -> -15")

# --- efectos al corte ------------------------------------------------------------------
def efecto(nombre):
    s = leer(C(*M["efectos"].split("/"), nombre + ".wav"))
    return s / (np.abs(s).max() + 1e-9)

def poner(s, t, vol):
    i = int(round(t * SR))
    if i >= len(out): return
    j = min(len(out), i + len(s)); out[i:j] += s[: j - i] * vol

seg = lambda p: round(p * PUL * FPS) / FPS
GOLPE, CAMPANA, BOOM, BARRIDO = efecto("golpe"), efecto("campana"), efecto("boom"), efecto("barrido")
p = 0
secs, acc = {}, 0
for s in M["secciones"]:
    secs[s["id"]] = acc; acc += s["pulsos"]
for t in M["tomas"]:
    ini = seg(p)
    if t.get("golpe") and p > 0: poner(GOLPE, ini, 0.22)
    if t["id"] == "6388": poner(CAMPANA, ini + 0.1, 0.25)
    if t.get("logo"): poner(BOOM, ini, 0.35)
    if t.get("cierre"): poner(BOOM, ini, 0.3)
    p += t["pulsos"]
for nombre in ("drop-a-preparacion", "puente-bn", "drop-b-1"):
    poner(BARRIDO, max(0, seg(secs[nombre]) - len(BARRIDO) / SR + 0.05), 0.2)

wavfile.write(C("cache", "musica-fx.wav"), SR, out.astype(np.float32))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", C("cache", "musica-fx.wav"), "-af",
                "volume=1.5dB,alimiter=limit=0.79:attack=3:release=60:level=false", "-c:a", "pcm_s16le", C("cache", "musica.wav")], check=True)
med = subprocess.run(["ffmpeg", "-hide_banner", "-i", C("cache", "musica.wav"), "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
print("final", re.findall(r"I:\s+(-?[\d.]+) LUFS", med)[-1], "LUFS, pico", re.findall(r"Peak:\s+(-?[\d.]+) dBFS", med)[-1], "dBTP")
