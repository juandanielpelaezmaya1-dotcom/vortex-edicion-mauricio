"""Quita la reverberacion de la sala a la voz (pedido de Mauricio, 29-nov: «que no suene con eco»).

    .venv/Scripts/python -I dejaste-huella-resumen/audio/sin-eco.py      (desde la raiz)

WPE (Weighted Prediction Error, Nakatani/Yoshioka), escrito aqui con numpy porque el estudio no
trae el paquete: en cada banda de la STFT se predice la cola de reverberacion a partir de los
cuadros de hace 30-200 ms y se resta. La voz directa (los primeros ~30 ms) no se toca, asi que no
suena «a filtro» como una puerta de ruido. Despues: un paso alto en 90 Hz (el retumbe grave de la
sala) y un expansor suave que baja la cola que queda entre palabras.

Hace copias derivadas, el material original no se toca (el video va copiado, sin recodificar):
    material/full.mp4           -> material/full-sin-eco.mp4
    material/gancho-gris.mp4    -> material/gancho-gris-sin-eco.mp4
    material/toma-decision.mp4  -> material/toma-decision-sin-eco.mp4
"""
import os
import subprocess
import sys
import wave

import numpy as np
from scipy.signal import stft, istft

PROY = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAT = os.path.join(PROY, "material")
TMP = os.path.join(PROY, "cache")
SR = 48000
NFFT, HOP = 2048, 512          # 42,7 ms de ventana, 10,7 ms de paso
DELAY, TAPS, ITER = 2, int(os.environ.get("TAPS", 30)), 3   # predice desde ~21 ms hasta ~340 ms atras
BLOQUE, SOLAPE = 20.0, 1.0     # segundos por bloque (memoria) y fundido entre bloques


def ff(*a):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *a],
                       capture_output=True, text=True, stdin=subprocess.DEVNULL)
    if r.returncode:
        sys.exit(r.stderr[-2000:])


def wpe(x):
    """x: senal mono float. Devuelve la senal sin la cola de reverberacion."""
    _, _, X = stft(x, SR, nperseg=NFFT, noverlap=NFFT - HOP)
    X = X.astype(np.complex64)                      # (F, T)
    F, T = X.shape
    # Cuadros pasados apilados: Xd[f, t, k] = X[f, t - DELAY - k]
    Xd = np.zeros((F, T, TAPS), np.complex64)
    for k in range(TAPS):
        d = DELAY + k
        Xd[:, d:, k] = X[:, :T - d]
    D = X.copy()
    for _ in range(ITER):
        pot = np.abs(D) ** 2
        # varianza de la voz: suavizada entre bandas vecinas, con piso para no dividir por cero
        pot = (pot + np.roll(pot, 1, 0) + np.roll(pot, -1, 0)) / 3
        lam = np.maximum(pot, 1e-10 + 1e-4 * pot.mean())
        Xw = Xd / lam[:, :, None]
        R = np.einsum("ftk,ftl->fkl", Xw, Xd.conj())
        P = np.einsum("ftk,ft->fk", Xw, X.conj())
        R += np.eye(TAPS, dtype=np.complex64)[None] * (1e-6 * np.trace(R, axis1=1, axis2=2).real[:, None, None] / TAPS)
        G = np.linalg.solve(R, P[:, :, None])[:, :, 0]          # (F, K)
        D = X - np.einsum("fk,ftk->ft", G.conj(), Xd)
    _, y = istft(D, SR, nperseg=NFFT, noverlap=NFFT - HOP)
    return y[: len(x)]


def leer(ruta):
    with wave.open(ruta) as w:
        return np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(np.float32) / 32768


def procesar(nombre):
    src = os.path.join(MAT, f"{nombre}.mp4")
    crudo = os.path.join(TMP, f"_eco_{nombre}_in.wav")
    limpio = os.path.join(TMP, f"_eco_{nombre}_wpe.wav")
    final = os.path.join(TMP, f"_eco_{nombre}_out.wav")
    out = os.path.join(MAT, f"{nombre}-sin-eco.mp4")
    ff("-i", src, "-vn", "-ac", "1", "-ar", str(SR), "-c:a", "pcm_s16le", crudo)
    x = leer(crudo)
    n, paso, sol = len(x), int(BLOQUE * SR), int(SOLAPE * SR)
    y = np.zeros(n, np.float32)
    peso = np.zeros(n, np.float32)
    ini = 0
    while ini < n:
        fin = min(n, ini + paso + sol)
        tramo = wpe(x[ini:fin])
        w = np.ones(fin - ini, np.float32)
        if ini > 0:
            w[:sol] = np.linspace(0, 1, sol)
        if fin < n:
            w[-sol:] = np.linspace(1, 0, sol)
        y[ini:fin] += tramo * w
        peso[ini:fin] += w
        print(f"  {nombre}: {fin / SR:6.1f} / {n / SR:.1f} s", flush=True)
        if fin == n:
            break
        ini += paso
    y /= np.maximum(peso, 1e-6)
    # mismo nivel que el original (WPE quita energia de la cola, no de la voz)
    y *= np.sqrt(np.mean(x ** 2) / max(np.mean(y ** 2), 1e-12)) ** 0.5
    with wave.open(limpio, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(y, -1, 1) * 32767).astype("<i2").tobytes())
    # paso alto contra el retumbe y expansor suave (baja 2:1 lo que cae 30 dB bajo la voz)
    ff("-i", limpio, "-af",
       "highpass=f=90:poles=2,agate=threshold=0.012:ratio=2:range=0.35:attack=4:release=120:knee=4",
       "-ac", "2", "-c:a", "pcm_s16le", final)
    ff("-i", src, "-i", final, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k",
       "-shortest", out)
    for f in (crudo, limpio):
        os.remove(f)
    print(f"listo: {out}")


for nombre in sys.argv[1:] or ("gancho-gris", "toma-decision", "full"):
    procesar(nombre)
