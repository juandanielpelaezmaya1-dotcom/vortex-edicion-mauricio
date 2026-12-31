"""Mascara de las personas (blanco = persona) para poner los fuegos artificiales DETRAS.

BiRefNet-portrait directo en onnxruntime (sin rembg). La busqueda de convolucion en DEFAULT y la
memoria en kSameAsRequested evitan que llene los 12 GB de la 3060 y se arrastre (2,5 s por cuadro).
Uso, desde el proyecto: ../_assets/mascara-venv/Scripts/python motion/mascara.py <segundos> [maximo de cuadros]
"""
import os
import subprocess
import sys
import time

import torch  # noqa: F401  (DLL de CUDA para onnxruntime)
import cv2
import numpy as np
import onnxruntime as ort

W, H, FPS = 1080, 1920, 25
CORTES = {145, 197, 243, 244, 300, 362, 415}  # cambia la toma: no se interpola a traves
seg = sys.argv[1]
tope = int(sys.argv[2]) if len(sys.argv) > 2 else 10**9
s = ort.InferenceSession(
    os.path.expanduser("~/.u2net/birefnet-portrait.onnx"),
    providers=[("CUDAExecutionProvider", {"cudnn_conv_algo_search": os.environ.get("ALG", "DEFAULT"), "cudnn_conv_use_max_workspace": os.environ.get("WS", "1"), "arena_extend_strategy": "kSameAsRequested"})])
assert "CUDAExecutionProvider" in s.get_providers(), "cayo a CPU"
nombre = s.get_inputs()[0].name
MED, DES = np.float32([0.485, 0.456, 0.406]), np.float32([0.229, 0.224, 0.225])
lee = subprocess.Popen(["ffmpeg", "-v", "error", "-i", "material/reel-07.mp4", "-t", seg, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
escribe = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "gray", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                            "-c:v", "libx264", "-crf", "8", "-pix_fmt", "yuv420p", "material/mascara.mp4"], stdin=subprocess.PIPE)
PASO = 3  # uno de cada PASO cuadros pasa por el modelo; los de en medio, por flujo optico
flujo = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
MX, MY = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))


def modelo(img):
    x = cv2.resize(img, (1024, 1024), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    p = s.run(None, {nombre: ((x - MED) / DES).transpose(2, 0, 1)[None]})[0][0, 0]
    return cv2.resize(255 / (1 + np.exp(-p.astype(np.float32))), (W, H), interpolation=cv2.INTER_CUBIC)


def llevar(a, gris_a, gris):
    """La mascara `a` movida a la pose de `gris`."""
    f = cv2.resize(flujo.calc(gris, gris_a, None), (W, H)) * 2
    return cv2.remap(a, MX + f[..., 0], MY + f[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def gris(img):
    return cv2.cvtColor(cv2.resize(img, (W // 2, H // 2), interpolation=cv2.INTER_AREA), cv2.COLOR_RGB2GRAY)


def sacar(a):
    escribe.stdin.write(a.round().clip(0, 255).astype(np.uint8).tobytes())


t0, n, ka, kg, cola, sig = time.time(), 0, None, None, [], None


def leer():
    b = lee.stdout.read(W * H * 3)
    return np.frombuffer(b, np.uint8).reshape(H, W, 3) if len(b) == W * H * 3 else None


act = leer()
while act is not None and n < tope:
    sig = leer()
    if n in CORTES:
        ka = None
    g = gris(act)
    # clave: el primero de la toma, uno de cada PASO y el ultimo antes de un corte
    if ka is None or len(cola) == PASO - 1 or n + 1 in CORTES or sig is None or n + 1 == tope:
        a = modelo(act)
        for j, q in enumerate(cola):
            w = (j + 1) / (len(cola) + 1)
            sacar((1 - w) * llevar(ka, kg, q) + w * llevar(a, g, q))
        sacar(a)
        ka, kg, cola = a, g, []
    else:
        cola.append(g)
    act = sig
    n += 1
    if n % 60 == 0:
        print(n, round(time.time() - t0, 1), flush=True)
lee.kill()
escribe.stdin.close()
escribe.wait()
print(n, "cuadros", round(time.time() - t0, 1), "s")
