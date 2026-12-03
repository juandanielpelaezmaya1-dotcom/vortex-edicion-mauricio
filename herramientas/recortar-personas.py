"""Recorta a la persona de una toma (sin fondo) con RobustVideoMatting y la deja en WebM VP9
con alfa, listo para un OffthreadVideo `transparent` de Remotion.

Uso (desde la raiz del repo):
  _assets/audio-venv/Scripts/python herramientas/recortar-personas.py <video> <in_s> <out_s> <salida.webm>
      [--ratio 0.375] [--modelo resnet50]

- El WebM empieza en `in_s`: en la linea de tiempo su segundo 0 es el `in_s` del material.
- Conserva los fps del material (59,94 sigue siendo 59,94: la camara lenta usa cuadros reales).
- La primera vez baja el modelo por torch.hub (PeterL1n/RobustVideoMatting, ~100 MB). Pide
  torchvision en el entorno (cu121, la misma version de torch).
- `--ratio`: resolucion a la que el modelo mira la toma. 0,25 para planos abiertos, 0,375-0,5
  si la persona llena el cuadro (pelo y guantes con mejor borde).
"""
import argparse
import json
import subprocess

import numpy as np
import torch

ap = argparse.ArgumentParser()
ap.add_argument("video")
ap.add_argument("in_s", type=float)
ap.add_argument("out_s", type=float)
ap.add_argument("salida")
ap.add_argument("--ratio", type=float, default=0.375)
ap.add_argument("--modelo", default="resnet50")
a = ap.parse_args()

info = json.loads(subprocess.check_output([
    "ffprobe", "-v", "error", "-select_streams", "v:0",
    "-show_entries", "stream=width,height,r_frame_rate", "-of", "json", a.video]))["streams"][0]
w, h = info["width"], info["height"]
fps = info["r_frame_rate"]

lee = subprocess.Popen([
    "ffmpeg", "-v", "error", "-ss", f"{a.in_s}", "-to", f"{a.out_s}", "-i", a.video,
    "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
escribe = subprocess.Popen([
    "ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{w}x{h}", "-r", fps, "-i", "-",
    "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "18", "-row-mt", "1",
    "-auto-alt-ref", "0", a.salida], stdin=subprocess.PIPE)

dev = "cuda" if torch.cuda.is_available() else "cpu"
modelo = torch.hub.load("PeterL1n/RobustVideoMatting", a.modelo, trust_repo=True).eval().to(dev)
rec = [None] * 4
n = 0
with torch.no_grad():
    while True:
        buf = lee.stdout.read(w * h * 3)
        if len(buf) < w * h * 3:
            break
        img = np.frombuffer(buf, np.uint8).reshape(h, w, 3)
        src = torch.from_numpy(img).to(dev).permute(2, 0, 1).float().div(255).unsqueeze(0)
        fgr, pha, *rec = modelo(src, *rec, downsample_ratio=a.ratio)
        rgba = torch.cat([fgr, pha], 1)[0].clamp(0, 1).mul(255).byte().permute(1, 2, 0).cpu().numpy()
        escribe.stdin.write(rgba.tobytes())
        n += 1
escribe.stdin.close()
escribe.wait()
lee.wait()
print(f"{n} cuadros -> {a.salida}")
