"""Capas de la cortina final de Salud Can, a partir de material/logo/ (lo que mando el cliente).

Deja en material/capas/:
  - simbolo-arriba.png / simbolo-abajo.png: las dos mitades de la S (perro y gato) con sus
    ojos y boca, en el lienzo del logo recortado (asi se alinean solas al superponerlas).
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

logo = np.array(Image.open(f"{SRC}/Salud can blanco.png").convert("RGBA"))
A = logo[..., 3] > 40

# Bandas horizontales del logo (medidas): simbolo 0-2214, wordmark 2272-2873, tagline 2998-3143.
CORTE_SIMBOLO, CORTE_TAGLINE = 2240, 2940

sym = A.copy()
sym[CORTE_SIMBOLO:] = False
lab, n = ndimage.label(sym)
objs = ndimage.find_objects(lab)
# La pieza grande que arranca arriba es el perro; la otra grande, el gato. Las chicas (ojos,
# boca) van con la mitad cuyo recuadro las contiene.
grandes = sorted(
    [i + 1 for i, o in enumerate(objs) if (o[0].stop - o[0].start) > 900],
    key=lambda i: objs[i - 1][0].start,
)
arriba_id, abajo_id = grandes
def dentro(i, j):
    a, b = objs[i - 1], objs[j - 1]
    return b[0].start <= a[0].start and a[0].stop <= b[0].stop and b[1].start <= a[1].start and a[1].stop <= b[1].stop
arriba = {arriba_id}
abajo = {abajo_id}
for i in range(1, n + 1):
    if i in grandes:
        continue
    # Los ojos y la boca del gato caen tambien dentro del recuadro del perro (se solapan en
    # el centro de la S): manda la altura.
    (abajo if objs[i - 1][0].start > objs[abajo_id - 1][0].start + 300 else arriba).add(i)

ys, xs = np.where(A)
caja = (xs.min() - 20, ys.min() - 20, xs.max() + 21, ys.max() + 21)

def guardar(mascara, nombre):
    capa = logo.copy()
    capa[..., 3] = np.where(mascara, capa[..., 3], 0)
    Image.fromarray(capa).crop(caja).save(f"{OUT}/{nombre}")

guardar(np.isin(lab, list(arriba)), "simbolo-arriba.png")
guardar(np.isin(lab, list(abajo)), "simbolo-abajo.png")
filas = np.arange(A.shape[0])[:, None]
guardar((filas >= CORTE_SIMBOLO) & (filas < CORTE_TAGLINE), "wordmark.png")
guardar(filas >= CORTE_TAGLINE, "casa-veterinaria.png")
print("logo", caja, "arriba", sorted(arriba), "abajo", sorted(abajo))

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
