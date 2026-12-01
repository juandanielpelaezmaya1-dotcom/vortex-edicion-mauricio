"""Sigue la pantalla de la tablet en la ultima toma y deja motion/tablet.json.

    .venv/Scripts/python -I vortex-intro-02/motion/seguir-tablet.py      (desde la raiz)

Las cuatro esquinas de la pantalla se marcaron a mano en un cuadro de referencia (REF); en
cada cuadro de la toma se busca la homografia contra ese cuadro con SIFT + RANSAC (solo con
puntos de la tablet) y se proyectan las esquinas. Si un cuadro trae pocos puntos buenos se
encadena con el anterior. Al final se suaviza para quitar el temblor del seguimiento.
Salida en tiempo FINAL: {"desde_cuadro": n, "esquinas": [[x0,y0,...,x3,y3], ...]} en px de 1080x1920.
"""
import json
import os
import subprocess

import cv2
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
PROY = os.path.dirname(AQUI)
M = json.load(open(os.path.join(PROY, "manifest.json"), encoding="utf-8"))
src = os.path.join(PROY, M["material"])

DESDE, HASTA = 1853, 2172  # cuadros del material: la ultima toma
DESFASE = 834 - 417  # material -> final
REF = 2165
# Esquinas de la pantalla en REF (sup-izq, sup-der, inf-der, inf-izq), medidas a mano.
ESQ_REF = np.float32([[77, 1213], [496, 1187], [700, 1673], [244, 1749]])
W, H = 1080, 1920

p = subprocess.Popen(
    ["ffmpeg", "-v", "error", "-i", src, "-vf", f"select='between(n,{DESDE},{HASTA - 1})'", "-fps_mode", "passthrough",
     "-f", "rawvideo", "-pix_fmt", "gray", "-"], stdout=subprocess.PIPE)
cuadros = []
while True:
    b = p.stdout.read(W * H)
    if len(b) < W * H:
        break
    cuadros.append(np.frombuffer(b, np.uint8).reshape(H, W))
assert len(cuadros) == HASTA - DESDE, len(cuadros)

sift = cv2.SIFT_create(nfeatures=4000)
mascara = np.zeros((H, W), np.uint8)
c = ESQ_REF.mean(0)
cv2.fillPoly(mascara, [((ESQ_REF - c) * 1.12 + c).astype(np.int32)], 255)
ref = cuadros[REF - DESDE]
kr, dr = sift.detectAndCompute(ref, mascara)
bf = cv2.BFMatcher()


def homografia(img, kp0, d0):
    k, d = sift.detectAndCompute(img, None)
    if d is None or len(k) < 8:
        return None, 0
    m = [a for a, b in bf.knnMatch(d0, d, k=2) if a.distance < 0.72 * b.distance]
    if len(m) < 12:
        return None, len(m)
    A = np.float32([kp0[x.queryIdx].pt for x in m])
    B = np.float32([k[x.trainIdx].pt for x in m])
    Hm, inl = cv2.findHomography(A, B, cv2.RANSAC, 3.0)
    return Hm, int(inl.sum()) if inl is not None else 0


def valido(e, vecino):
    """Cuadrilatero convexo y sin saltos grandes respecto del vecino ya seguido."""
    if not cv2.isContourConvex(e.astype(np.float32).reshape(-1, 1, 2)):
        return False
    return vecino is None or np.abs(e - vecino).max() < 70


def encadenar(i, j, ej):
    """De la pantalla en el cuadro j (ya seguido) a la del cuadro i."""
    mk = np.zeros((H, W), np.uint8)
    cv2.fillPoly(mk, [ej.astype(np.int32)], 255)
    kp, dp = sift.detectAndCompute(cuadros[j], mk)
    if dp is None:
        return None, 0
    H2, n = homografia(cuadros[i], kp, dp)
    return (cv2.perspectiveTransform(ej[None], H2)[0] if H2 is not None else None), n


# Del cuadro de referencia hacia atras y hacia adelante: cada cuadro se apoya en su vecino
# ya resuelto (el mas cercano a REF).
esq = [None] * len(cuadros)
r0 = REF - DESDE
esq[r0] = ESQ_REF.copy()
orden = [(i, i + 1) for i in range(r0 - 1, -1, -1)] + [(i, i - 1) for i in range(r0 + 1, len(cuadros))]
for i, j in orden:
    vec = esq[j]
    Hm, n = homografia(cuadros[i], kr, dr)
    e = cv2.perspectiveTransform(ESQ_REF[None], Hm)[0] if Hm is not None and n >= 25 else None
    if e is None or not valido(e, vec):
        e, n = encadenar(i, j, vec)
        if e is None or not valido(e, vec):
            e, n = vec.copy(), -1
    esq[i] = e
    if i % 30 == 0:
        print(i + DESDE, n, np.round(e).astype(int).tolist())

E = np.array(esq).reshape(len(esq), 8)
# Suavizado: media movil de 7 cuadros con bordes replicados
k = 7
Ep = np.pad(E, ((k // 2, k // 2), (0, 0)), mode="edge")
S = np.stack([Ep[j : j + len(E)] for j in range(k)]).mean(0)
json.dump({"desde_cuadro": DESDE - DESFASE, "esquinas": np.round(S, 1).tolist()},
          open(os.path.join(AQUI, "tablet.json"), "w"))
print("motion/tablet.json:", len(S), "cuadros")
