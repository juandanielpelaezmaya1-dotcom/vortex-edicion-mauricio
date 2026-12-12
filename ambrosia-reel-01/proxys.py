"""Proxys de las tomas de montaje.json: cache/tomas/<id>.mp4, 1080x1920, desde in_s hasta out_s.

    .venv/Scripts/python -I ambrosia-reel-01/proxys.py        (desde la raiz)

El cuadro 0 del proxy es in_s del original (lo que espera AmbrosiaReel.tsx). GOP corto para que
Remotion salte rapido entre cuadros en las rampas. Solo rehace las tomas que cambiaron.
"""
import json
import os
import subprocess
from concurrent.futures import ThreadPoolExecutor

PROY = os.path.dirname(os.path.abspath(__file__))
M = json.load(open(os.path.join(PROY, "montaje.json"), encoding="utf-8"))
OUT = os.path.join(PROY, "cache", "tomas")
os.makedirs(OUT, exist_ok=True)


def proxy(t):
    dst = os.path.join(OUT, f"{t['id']}.mp4")
    firma = f"{t['in_s']}-{t['out_s']}"
    marca = dst + ".corte"
    if os.path.exists(dst) and os.path.exists(marca) and open(marca).read() == firma:
        return f"{t['id']} igual"
    src = os.path.join(PROY, "material", f"C20261211_{t['id']}.MP4")
    dur = t["out_s"] - t["in_s"] + 0.2
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(t["in_s"]), "-i", src, "-t", f"{dur:.3f}",
                    "-vf", "scale=1080:1920:flags=lanczos,format=yuv420p", "-an",
                    "-c:v", "libx264", "-crf", "14", "-preset", "medium", "-g", "6",
                    "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", dst], check=True)
    open(marca, "w").write(firma)
    return f"{t['id']} listo"


with ThreadPoolExecutor(4) as ex:
    for r in ex.map(proxy, M["tomas"]):
        print(r, flush=True)
