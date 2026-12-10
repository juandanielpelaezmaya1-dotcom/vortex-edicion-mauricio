"""Capas de la cortina final de Salud Can, a partir de material/logo/ (lo que mando el cliente).

Deja en material/capas/:
  - simbolo-arriba.png / simbolo-abajo.png: las dos mitades de la S (perro y gato) con sus
    ojos y boca, en un lienzo comun de 3556x3184 (asi se alinean solas al superponerlas).
  - wordmark.png ("SaludCan") y casa-veterinaria.png, en el mismo lienzo.
  - dibujos/NN.png: los dibujos de linea recortados y a 700 px.
  - patron.png: el patron azul (lineas sobre transparente) a 2200 px.

Correr desde la carpeta del proyecto:  ../.venv/Scripts/python capas.py
"""
import glob
import os
import re

import numpy as np
from PIL import Image
from scipy import ndimage

SRC = "material/logo"
OUT = "material/capas"
os.makedirs(f"{OUT}/dibujos", exist_ok=True)

# El logo real es "Logo Salud can.jpeg" (azul marino sobre blanco, 496x650): JD lo confirmo el
# 2026-12-10; el "Salud can blanco.png" de la carpeta trae otro perro y otro gato. El JPEG es
# chico, asi que se amplia suavizando y re-afilando el borde (logo plano de dos colores) y se
# pasa a blanco sobre transparente: lo azul es la capa, las caras quedan huecas y los rasgos
# (ojos, boca, bigotes) vuelven a ser blancos.
L = np.array(Image.open(f"{SRC}/Logo Salud can.jpeg").convert("L")).astype(np.float32)
A = L < 128
lab, n = ndimage.label(A)
objs = ndimage.find_objects(lab)
ys, xs = np.where(A)
x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1

# Mismo lienzo de antes (3556x3184, margen 20) para que la cortina no cambie de geometria;
# una sola escala para respetar las proporciones del logo.
LW, LH, M = 3556, 3184, 20
S = min((LW - 2 * M) / (x1 - x0), (LH - 2 * M) / (y1 - y0))
ox = (LW - (x1 - x0) * S) / 2 - x0 * S
oy = M - y0 * S

def a_lienzo(img, modo):
    """Lleva una imagen del JPEG al lienzo: escala S y desplaza (ox, oy)."""
    im = Image.fromarray(img)
    return np.array(im.transform((LW, LH), Image.AFFINE, (1 / S, 0, -ox / S, 0, 1 / S, -oy / S), resample=modo))

oscuro = np.clip((235 - L) / (235 - 45), 0, 1)
alfa = a_lienzo(oscuro.astype(np.float32), Image.BICUBIC)
alfa = ndimage.gaussian_filter(alfa, S * 0.45)  # borra los bloques del JPEG
alfa = np.clip((alfa - 0.5) / 0.12 + 0.5, 0, 1)  # borde nitido otra vez
alfa = (alfa * alfa * (3 - 2 * alfa) * 255).astype(np.uint8)

# Cada pixel del lienzo toma la pieza mas cercana del JPEG (asi el borde suave va con su pieza).
_, (iy, ix) = ndimage.distance_transform_edt(lab == 0, return_indices=True)
cerca = lab[iy, ix].astype(np.int32)
pieza = a_lienzo(cerca, Image.NEAREST)

# Piezas: las dos grandes son las mitades de la S; los rasgos van con la mitad de su altura;
# abajo, el wordmark y "CASA VETERINARIA" (bandas medidas en el JPEG).
FIN_SIMBOLO, FIN_WORDMARK = 395, 482
grandes = sorted([i + 1 for i, o in enumerate(objs) if (o[0].stop - o[0].start) > 120], key=lambda i: objs[i - 1][0].start)
perro_id, gato_id = grandes
grupo = {}
for i in range(1, n + 1):
    o = objs[i - 1]
    if o[0].start >= FIN_WORDMARK:
        grupo[i] = "casa-veterinaria"
    elif o[0].start >= FIN_SIMBOLO:
        grupo[i] = "wordmark"
    elif i == gato_id or (i != perro_id and o[0].start > objs[gato_id - 1][0].start + 40):
        grupo[i] = "simbolo-abajo"
    else:
        grupo[i] = "simbolo-arriba"

for nombre in ["simbolo-arriba", "simbolo-abajo", "wordmark", "casa-veterinaria"]:
    ids = [i for i, g in grupo.items() if g == nombre]
    capa = np.zeros((LH, LW, 4), np.uint8)
    capa[..., :3] = 255
    capa[..., 3] = np.where(np.isin(pieza, ids), alfa, 0)
    Image.fromarray(capa).save(f"{OUT}/{nombre}.png")
    yy, xx = np.where(capa[..., 3] > 40)
    print(nombre, len(ids), "x", xx.min(), xx.max(), "y", yy.min(), yy.max())

for f in glob.glob(f"{SRC}/Dibujos png/*.png"):
    num = int(re.search(r"Dibujo ?(\d+)", os.path.basename(f)).group(1))
    im = Image.open(f).convert("RGBA")
    im = im.crop(im.getbbox())
    im.thumbnail((700, 700), Image.LANCZOS)
    im.save(f"{OUT}/dibujos/{num:02d}.png")

pat = Image.open(f"{SRC}/Patron azul.png").convert("RGBA")
pat.thumbnail((2200, 2200), Image.LANCZOS)
pat.save(f"{OUT}/patron.png")
print("listo")
