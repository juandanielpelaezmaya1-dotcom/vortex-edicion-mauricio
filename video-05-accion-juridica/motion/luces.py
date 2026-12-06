"""Cinco fugas de luz DISTINTAS (una por corte) para el Video 05 de Accion Juridica.
Paleta del manual de AJ: azul #397EBF, lila #BBC3E1, nucleo casi blanco. Rodadas sobre negro:
van en el manifest como overlays con mezcla "screen". Cada una sube rapido y baja despacio, con
el pico al 35 % de su duracion (el overlay se pone en corte - 0,35 * dur).

  barrido   banda diagonal que cruza de izquierda a derecha (la del Video 04, mas corta)
  estallido flor de luz que se abre desde el centro, con anillo
  franja    destello anamorfico: raya horizontal fina que baja de arriba hacia abajo
  esquina   fuga que entra por la esquina inferior derecha y se abre en abanico
  rafaga    haces verticales que barren de derecha a izquierda (entrada al logo)

Uso (desde la raiz):  _assets/audio-venv/Scripts/python -I video-05-accion-juridica/motion/luces.py
Deja material/luz/<nombre>.mp4 (1080x1920, 29,97 fps).
"""
import os
import subprocess

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
SALIDA = os.path.join(os.path.dirname(AQUI), "material", "luz")
W, H, FPS = 270, 480, 30000 / 1001
y, x = np.mgrid[0:H, 0:W].astype(np.float32)
x /= W
y /= H
AZUL = np.array([0.22, 0.49, 0.75], np.float32)
LILA = np.array([0.73, 0.76, 0.88], np.float32)
BLANCO = np.array([0.94, 0.97, 1.0], np.float32)
CIELO = np.array([0.49, 0.71, 0.90], np.float32)  # #7FB6E6, el acento de los subtitulos


def env(p):
    return np.interp(p, [0, 0.35, 1], [0, 1, 0]) ** 1.3


def g(d2):
    return np.exp(-d2)


def barrido(p):
    s = -0.3 + 1.6 * p
    a = g(((x - s) / 0.45) ** 2 + ((y - 0.25 - 0.3 * p) / 0.9) ** 2)
    b = g(((x - s * 0.8 - 0.2) / 0.3) ** 2 + ((y - 0.75 + 0.2 * p) / 0.45) ** 2)
    rayo = g((((x - s) + 0.35 * (y - 0.5)) / 0.05) ** 2) * 0.35
    return a[..., None] * AZUL * 0.9 + b[..., None] * LILA * 0.6 + rayo[..., None] * BLANCO


def estallido(p):
    r = np.sqrt(((x - 0.5) * W / H) ** 2 + (y - 0.45) ** 2)  # radio en fraccion del alto: circulo
    nucleo = g((r / (0.05 + 0.2 * p)) ** 2)
    anillo = g(((r - (0.03 + 0.45 * p)) / 0.03) ** 2) * (1 - p)
    halo = g((r / 0.35) ** 2) * 0.5
    return nucleo[..., None] * BLANCO * 0.9 + anillo[..., None] * CIELO + halo[..., None] * LILA * 0.5


def franja(p):
    cy = -0.1 + 1.2 * p
    raya = g(((y - cy) / 0.012) ** 2) * g(((x - 0.5) / 0.9) ** 2)
    brillo = g(((y - cy) / 0.09) ** 2) * 0.55
    punto = g(((x - 0.5 - 0.15 * np.sin(p * 3)) / 0.12) ** 2 + ((y - cy) / 0.05) ** 2)
    return raya[..., None] * CIELO * 1.2 + brillo[..., None] * AZUL + punto[..., None] * BLANCO * 0.9


def esquina(p):
    dx, dy = 1.05 - x, 1.05 - y
    r = np.sqrt(dx ** 2 + (dy * 1.2) ** 2)
    ang = np.arctan2(dy, dx)
    abanico = (0.6 + 0.4 * np.cos(ang * 9 + p * 4)) * g((r / (0.25 + 0.9 * p)) ** 2)
    nucleo = g((r / (0.12 + 0.3 * p)) ** 2)
    return abanico[..., None] * AZUL * 1.1 + nucleo[..., None] * LILA * 0.9 + (nucleo ** 3)[..., None] * BLANCO * 0.5


def rafaga(p):
    s = 1.3 - 1.6 * p
    haces = sum(g(((x - s - d) / w) ** 2) * k for d, w, k in [(0, 0.05, 1), (0.14, 0.025, 0.6), (-0.12, 0.03, 0.5), (0.3, 0.08, 0.4)])
    caida = 0.55 + 0.45 * (1 - y)
    lavado = g(((x - s) / 0.5) ** 2) * 0.35
    return (haces * caida)[..., None] * CIELO + lavado[..., None] * AZUL + (haces ** 4 * caida)[..., None] * BLANCO * 0.6


LUCES = {"barrido": (barrido, 0.8), "estallido": (estallido, 0.7), "franja": (franja, 0.9), "esquina": (esquina, 1.0), "rafaga": (rafaga, 1.0)}

os.makedirs(SALIDA, exist_ok=True)
for nombre, (fn, dur) in LUCES.items():
    n = int(round(FPS * dur))
    out = os.path.join(SALIDA, f"{nombre}.mp4")
    ff = subprocess.Popen(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
        "-s", f"{W}x{H}", "-r", "30000/1001", "-i", "-", "-vf", "scale=1080:1920:flags=bicubic,gblur=sigma=5",
        "-c:v", "libx264", "-crf", "14", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709",
        "-color_trc", "bt709", out], stdin=subprocess.PIPE)
    for i in range(n):
        p = i / (n - 1)
        img = np.clip(fn(p) * env(p) * 1.15, 0, 1)
        ff.stdin.write((img * 255).astype(np.uint8).tobytes())
    ff.stdin.close()
    ff.wait()
    print(nombre, f"{dur} s ->", out)
