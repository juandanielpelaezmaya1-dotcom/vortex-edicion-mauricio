"""Capas de la transicion del logo viejo de Salud Can al nuevo.

Deja en material/capas/:
  - logo-viejo.png: la placa cian del logo viejo sin el fondo blanco (con alfa), a 1600 px.

El logo nuevo, el patron y los dibujos son las capas de la cortina final del video 01
(salud-can-video-01/capas.py), copiadas a material/capas/: patron.png, simbolo-arriba.png,
simbolo-abajo.png, wordmark.png, casa-veterinaria.png y dibujos/.

La primera version (tela de saten y logo en metal, calcada de la referencia) quedo en
material/_descartes/version-referencia/.

Correr desde la carpeta del proyecto:  ../.venv/Scripts/python capas.py
"""
import os

import numpy as np
from PIL import Image
from scipy import ndimage

SRC = "material/logo"
OUT = "material/capas"
os.makedirs(OUT, exist_ok=True)


def suave(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


# Placa cian con letras blancas sobre fondo blanco: el fondo es el blanco que toca el borde.
v = np.array(Image.open(f"{SRC}/Logo viejo salud can.jpg").convert("RGB")).astype(np.float32) / 255
blanco = v.min(2) > 0.86
lab, _ = ndimage.label(blanco)
bordes = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
fondo = np.isin(lab, bordes[bordes > 0])
alfa = ndimage.gaussian_filter((~fondo).astype(np.float32), 1.2)
alfa = suave((alfa - 0.5) / 0.35 + 0.5)
ys, xs = np.where(alfa > 0.02)
v = v[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
alfa = alfa[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
# El blanco de las letras se limpia (el JPEG trae ruido de color en el borde).
v = np.where((v.min(2) > 0.8)[..., None], 1.0, v)

ANCHO = 1600
img = Image.fromarray((np.dstack([v, alfa]) * 255).astype(np.uint8))
img = img.resize((ANCHO, round(img.height * ANCHO / img.width)), Image.LANCZOS)
img.save(f"{OUT}/logo-viejo.png")
print("logo-viejo.png", img.size)
