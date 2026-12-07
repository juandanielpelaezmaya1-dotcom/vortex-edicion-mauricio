"""Mascara de Gabriela para poner las fotos flotando DETRAS de ella (pedido de Mauricio, 2026-12-06).

Recorta a la persona cuadro a cuadro con rembg (modelo birefnet-portrait, el mejor en pelo) y
escribe la mascara en gris (blanco = ella). Un suavizado temporal leve (media con el cuadro
anterior) evita que el borde parpadee.

Fuente: el final aprobado salida/dejaste-huella-03_9x16_20261201.mp4 (el material original no
esta en este equipo). Solo los primeros SEGUNDOS.

No va en la .venv del estudio (pesa ~3 GB):
    python -m venv rvm
    rvm/Scripts/python -m pip install torch --index-url https://download.pytorch.org/whl/cu121
    rvm/Scripts/python -m pip install "rembg[gpu]" "onnxruntime-gpu==1.22.0"   (1.32 pide CUDA 13: se cae a CPU y tarda horas)
    rvm/Scripts/python motion/mascara.py salida/dejaste-huella-03_9x16_20261201.mp4 material/fotos/mascara.mp4
(importar torch antes que onnxruntime carga las DLL de CUDA: asi corre en la GPU)
"""
import subprocess
import sys

import torch  # noqa: F401  (DLL de CUDA para onnxruntime)
import numpy as np
from PIL import Image
from rembg import new_session, remove

SEGUNDOS = 10.6
W, H = 1080, 1920
FPS = "60000/1001"
MEZCLA = 0.35  # peso del cuadro anterior

src, dst = sys.argv[1], sys.argv[2]
sesion = new_session("birefnet-portrait", providers=["CUDAExecutionProvider", "CPUExecutionProvider"])

lee = subprocess.Popen(
    ["ffmpeg", "-v", "error", "-i", src, "-t", str(SEGUNDOS), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
    stdout=subprocess.PIPE,
)
escribe = subprocess.Popen(
    ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "gray", "-s", f"{W}x{H}", "-r", FPS, "-i", "-",
     "-c:v", "libx264", "-crf", "8", "-pix_fmt", "yuv420p", dst],
    stdin=subprocess.PIPE,
)
prev = None
n = 0
while True:
    buf = lee.stdout.read(W * H * 3)
    if len(buf) < W * H * 3:
        break
    img = Image.fromarray(np.frombuffer(buf, np.uint8).reshape(H, W, 3))
    a = np.asarray(remove(img, session=sesion, only_mask=True), np.float32)
    if prev is not None:
        a = (1 - MEZCLA) * a + MEZCLA * prev
    prev = a
    escribe.stdin.write(a.round().clip(0, 255).astype(np.uint8).tobytes())
    n += 1
    if n % 60 == 0:
        print(n, flush=True)
escribe.stdin.close()
escribe.wait()
print(f"{n} cuadros -> {dst}")
