"""Recorte de Daniel (con alfa) para poner texto DETRAS de el, como el "200" de la referencia
de JD (borrador 5, 2026-12-10).

Lee cache/base.mp4 (tiempo final) entre DESDE y HASTA y escribe cache/recorte.webm (VP9 con
alfa): los pixeles son los de la base tal cual (mismo color), solo se le suma el alfa de
RobustVideoMatting. En la composicion va encima del texto gigante y debajo del Look.

    _assets/audio-venv/Scripts/python -I vortex-intro-02/motion/recorte.py     (desde la raiz)

El modelo se carga del cache local de torch.hub (ya bajado por herramientas/recortar-personas.py),
sin ir a internet.
"""
import json
import os
import subprocess
import sys

import numpy as np
import torch

AQUI = os.path.dirname(os.path.abspath(__file__))
PROY = os.path.dirname(AQUI)
M = json.load(open(os.path.join(PROY, "manifest.json"), encoding="utf-8"))
R = M["motion"]["detras"]
DESDE, HASTA = R["recorte_desde_s"], R["recorte_hasta_s"]
W, H = 1080, 1920
src = os.path.join(PROY, "cache", "base.mp4")
dst = os.path.join(PROY, "cache", "recorte.webm")

hub = os.path.join(os.path.expanduser("~"), ".cache", "torch", "hub", "PeterL1n_RobustVideoMatting_master")
sys.path.insert(0, hub)
from model import MattingNetwork  # noqa: E402

dev = "cuda" if torch.cuda.is_available() else "cpu"
modelo = MattingNetwork("resnet50").eval().to(dev)
pesos = os.path.join(os.path.expanduser("~"), ".cache", "torch", "hub", "checkpoints", "rvm_resnet50.pth")
modelo.load_state_dict(torch.load(pesos, map_location=dev))

lee = subprocess.Popen(
    ["ffmpeg", "-v", "error", "-ss", f"{DESDE}", "-to", f"{HASTA}", "-i", src,
     "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
escribe = subprocess.Popen(
    ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{W}x{H}",
     "-r", "60000/1001", "-i", "-", "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0",
     "-crf", "16", "-row-mt", "1", "-auto-alt-ref", "0", dst], stdin=subprocess.PIPE)

rec = [None] * 4
n = 0
with torch.no_grad():
    while True:
        buf = lee.stdout.read(W * H * 3)
        if len(buf) < W * H * 3:
            break
        img = np.frombuffer(buf, np.uint8).reshape(H, W, 3)
        x = torch.from_numpy(img).to(dev).permute(2, 0, 1).float().div(255).unsqueeze(0)
        _, pha, *rec = modelo(x, *rec, downsample_ratio=0.375)
        a = pha[0, 0].clamp(0, 1).mul(255).byte().cpu().numpy()
        escribe.stdin.write(np.dstack([img, a]).tobytes())
        n += 1
escribe.stdin.close()
escribe.wait()
lee.wait()
print(f"{n} cuadros -> cache/recorte.webm ({DESDE}-{HASTA} s)")
