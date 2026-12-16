"""Mascara de Julissa (blanco = ella) para poner TIP 1/2/3 DETRAS de ella (pedido de Mauricio, 2026-12-16).

Recorta a la persona cuadro a cuadro con rembg (birefnet-portrait, el mejor en pelo) y escribe la
mascara en gris. Suavizado temporal leve contra el parpadeo del borde. Adaptado de
dejaste-huella-03/motion/mascara.py.

Venv durable en _assets/mascara-venv (torch cu121 + rembg[gpu] + onnxruntime-gpu==1.22.0; la 1.32
pide CUDA 13 y cae a CPU sin avisar):
    ../_assets/mascara-venv/Scripts/python motion/mascara.py material/video-03-tips.mp4 material/mascara.mp4 45.2
"""
import subprocess
import sys

import torch  # noqa: F401  (DLL de CUDA para onnxruntime)
import numpy as np
from PIL import Image
from rembg import new_session, remove

SEGUNDOS = float(sys.argv[3]) if len(sys.argv) > 3 else 45.2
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
