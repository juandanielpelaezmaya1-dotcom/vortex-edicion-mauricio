"""Proxys de las tomas de montaje.json: cache/tomas/, 1080x1920, desde in_s hasta out_s.

    .venv/Scripts/python -I ambrosia-reel-01/proxys.py [montaje-b.json]        (desde la raiz)

Un proxy por tramo: cache/tomas/<id>_<in_s>_<out_s>.mp4 (como proxyAmbrosia en AmbrosiaReel.tsx).
El cuadro 0 del proxy es in_s del original (lo que espera AmbrosiaReel.tsx). GOP corto para que
Remotion salte rapido entre cuadros en las rampas. Solo rehace las tomas que cambiaron.
"""
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

PROY = os.path.dirname(os.path.abspath(__file__))
M = json.load(open(os.path.join(PROY, sys.argv[1] if len(sys.argv) > 1 else "montaje.json"), encoding="utf-8"))
OUT = os.path.join(PROY, "cache", "tomas")
os.makedirs(OUT, exist_ok=True)


def num(x):
    """Igual que JavaScript al pasar un numero a texto: 2.0 -> "2", 0.55 -> "0.55"."""
    return str(int(x)) if float(x).is_integer() else repr(float(x))


def proxy(t):
    dst = os.path.join(OUT, f"{t['id']}_{num(t['in_s'])}_{num(t['out_s'])}.mp4")
    if os.path.exists(dst):
        return f"{t['id']} igual"
    src = os.path.join(PROY, "material", f"C20261211_{t['id']}.MP4")
    dur = t["out_s"] - t["in_s"] + 0.2
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(t["in_s"]), "-i", src, "-t", f"{dur:.3f}",
                    "-vf", "scale=1080:1920:flags=lanczos,format=yuv420p", "-an",
                    "-c:v", "libx264", "-crf", "14", "-preset", "medium", "-g", "6",
                    "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", dst + ".tmp.mp4"], check=True)
    os.replace(dst + ".tmp.mp4", dst)  # si ffmpeg se corta, no queda un proxy a medias
    return f"{t['id']} listo"


with ThreadPoolExecutor(4) as ex:
    for r in ex.map(proxy, M["tomas"]):
        print(r, flush=True)
