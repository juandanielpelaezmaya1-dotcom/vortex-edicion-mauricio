"""Sonido de la transicion: la voz en off adelante y efectos suaves sintetizados debajo
(sin bancos de efectos ni licencias). Mismos tiempos que SaludCanTransicion.tsx (T).

Efectos:
  - un colchon calido (acorde de La mayor filtrado) muy bajo, toda la pieza
  - dos latidos graves en «corazon»
  - subida de ruido filtrado (whoosh) mientras se abren los circulos desde el corazon
  - un "tic" suave por cada icono (casa, calidad, amor) y otro mas agudo con la huella
  - golpe corto cuando el perro y el gato encajan, con su cola, y campanitas con el wordmark

Deja material/audio/efectos.wav (solo efectos) y material/audio/mezcla.wav (voz + efectos,
nivelada a -14 LUFS), que es la que usa la composicion.
Correr desde la carpeta del proyecto:  ../.venv/Scripts/python audio/sonido.py
"""
import os
import subprocess

import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
DUR = 14.8  # = DURACION_SCT_S
LATIDOS = [2.22, 2.6]  # = T.latidos
CORTINA = 2.95  # = T.cortina
ICONOS = [3.25, 4.6, 5.85]  # = T.casa, T.calidad, T.amor
HUELLA = 6.85
ENCAJE = 8.15  # = T.encaje
VOZ_DB = 0.0  # ganancia de la voz en la mezcla
EFECTOS_DB = -11.0  # los efectos, por debajo de la voz

rng = np.random.default_rng(3)
n = int(SR * DUR)
t = np.arange(n) / SR
mix = np.zeros((n, 2))


def env(a, b, c, d):
    """Sube de a a b, sostiene hasta c y baja hasta d (en s), con curvas suaves."""
    e = np.interp(t, [a, b, c, d], [0, 1, 1, 0])
    return e * e * (3 - 2 * e)


def mono(x, g=1.0):
    global mix
    mix += np.stack([x, x], 1) * g


# Colchon: acorde de La mayor muy filtrado; crece un poco con el logo nuevo.
acorde = sum(np.sin(2 * np.pi * f * t + j) for j, f in enumerate([110, 220, 277.2, 329.6, 440]))
acorde = signal.sosfilt(signal.butter(2, 1200, "low", fs=SR, output="sos"), acorde)
acorde *= (0.035 * env(0, 1.5, DUR - 1.5, DUR) + 0.035 * env(ENCAJE, ENCAJE + 1.5, DUR - 1.5, DUR))
mix += np.stack([acorde, acorde * 0.95], 1)

# Latidos: dos golpes graves cortos (60 Hz) en «corazon».
for k, t0 in enumerate(LATIDOS):
    d = np.clip(t - t0, 0, None)
    mono(np.sin(2 * np.pi * (55 + 30 * np.exp(-d * 30)) * d) * np.exp(-d * 14) * (t >= t0), 0.55 - 0.15 * k)

# Whoosh: ruido por un pasabanda que sube de 300 a 5000 Hz mientras abren los circulos.
w0, w1 = CORTINA - 0.45, CORTINA + 0.35
ruido = rng.standard_normal(n)
whoosh = np.zeros(n)
bloque = 512
for i in range(int(w0 * SR), int((w1 + 0.6) * SR), bloque):
    k = np.clip((i / SR - w0) / (w1 - w0), 0, 1)
    fc = 300 * (5000 / 300) ** (k ** 1.6)
    sos = signal.butter(2, [fc * 0.6, min(fc * 1.6, SR / 2 - 100)], "band", fs=SR, output="sos")
    trozo = ruido[max(i - 2048, 0):i + bloque]
    whoosh[i:i + bloque] = signal.sosfilt(sos, trozo)[-bloque:][: len(whoosh[i:i + bloque])]
whoosh *= np.clip((t - w0) / (w1 - w0), 0, 1) ** 2.2 * np.exp(-np.clip(t - w1, 0, None) * 9) * 0.5
mono(whoosh)

# Tics: un "toc" de madera suave por icono y uno mas agudo con la huella.
for t0, f in [(x, 900) for x in ICONOS] + [(HUELLA, 1400)]:
    d = np.clip(t - t0, 0, None)
    mono((np.sin(2 * np.pi * f * d) + 0.5 * np.sin(2 * np.pi * f * 2.01 * d)) * np.exp(-d * 45) * (t >= t0), 0.22)

# Golpe del encaje: grave que cae + rafaga corta, con cola.
d = np.clip(t - ENCAJE, 0, None)
activo = t >= ENCAJE
boom = np.sin(2 * np.pi * np.cumsum(38 + 52 * np.exp(-d * 8)) / SR) * np.exp(-d * 3) * activo * 0.6
rafaga = signal.sosfilt(signal.butter(2, 2500, "low", fs=SR, output="sos"), rng.standard_normal(n)) * np.exp(-d * 18) * activo * 0.35
golpe = boom + rafaga
mono(golpe)
ir_t = np.arange(int(SR * 2.5)) / SR
for c in range(2):
    ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t * 2.0)
    ir = signal.sosfilt(signal.butter(2, 4000, "low", fs=SR, output="sos"), ir)
    cola = signal.fftconvolve(golpe, ir)[:n]
    mix[:, c] += cola / np.abs(cola).max() * 0.18

# Campanitas con el wordmark (La mayor, escalonadas, a los lados).
for j, f in enumerate([1760, 2217.5, 2637, 3520]):
    t0 = ENCAJE + 0.1 + j * 0.14
    dj = np.clip(t - t0, 0, None)
    tono = np.sin(2 * np.pi * f * t) * np.exp(-dj * 3) * (t >= t0) * 0.05
    p = 0.25 + 0.5 * (j % 2)
    mix[:, 0] += tono * (1 - p)
    mix[:, 1] += tono * p

mix *= env(0, 0.05, DUR - 0.4, DUR)[:, None]
mix /= np.abs(mix).max() / 0.8
os.makedirs("material/audio", exist_ok=True)
wavfile.write("material/audio/efectos.wav", SR, (mix * 32767).astype(np.int16))

# Mezcla: voz + efectos por debajo, nivelada a -14 LUFS.
subprocess.run([
    "ffmpeg", "-v", "error", "-y", "-i", "material/voz/voz.mp3", "-i", "material/audio/efectos.wav",
    "-filter_complex",
    f"[0]aresample={SR},aformat=channel_layouts=stereo,volume={VOZ_DB}dB,apad=whole_dur={DUR}[v];"
    f"[1]volume={EFECTOS_DB}dB[e];[v][e]amix=inputs=2:normalize=0:duration=longest,"
    "loudnorm=I=-14:TP=-1.5:LRA=11",
    "-ar", str(SR), "-t", str(DUR), "material/audio/mezcla.wav",
], check=True)
print("listo: material/audio/efectos.wav y material/audio/mezcla.wav")
