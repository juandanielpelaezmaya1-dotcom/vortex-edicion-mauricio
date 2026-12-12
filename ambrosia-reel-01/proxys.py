"""Proxys de las tomas de montaje.json: cache/tomas/, 1080x1920, desde in_s hasta out_s.

    .venv/Scripts/python -I ambrosia-reel-01/proxys.py [montaje-b.json]        (desde la raiz)

Un proxy por tramo: cache/tomas/<id>_<in_s>_<out_s>.mp4 (como proxyAmbrosia en AmbrosiaReel.tsx).
Con `"estabilizar": true` (o un numero: el recorte en %) la toma pasa por vidstab (dos pasadas) y el proxy lleva `_e` al final:
se corta con medio segundo de margen a cada lado (para que el suavizado tenga contexto), se
suaviza solo la vibracion (smoothing 10 cuadros) con un recorte fijo del 6 % y correccion acotada
para que no aparezcan bordes, y se recorta el margen para que el cuadro 0 siga siendo in_s.
El cuadro 0 del proxy es in_s del original (lo que espera AmbrosiaReel.tsx). GOP corto para que
Remotion salte rapido entre cuadros en las rampas. Solo rehace las tomas que cambiaron.
"""
import json
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

PROY = os.path.dirname(os.path.abspath(__file__))
M = json.load(open(os.path.join(PROY, sys.argv[1] if len(sys.argv) > 1 else "montaje.json"), encoding="utf-8"))
OUT = os.path.join(PROY, "cache", "tomas")
os.makedirs(OUT, exist_ok=True)


def num(x):
    """Igual que JavaScript al pasar un numero a texto: 2.0 -> "2", 0.55 -> "0.55"."""
    return str(int(x)) if float(x).is_integer() else repr(float(x))


FPS = 24000 / 1001
ESCALA = "scale=1080:1920:flags=lanczos,format=yuv420p"
SALIDA = ["-an", "-c:v", "libx264", "-crf", "14", "-preset", "medium", "-g", "6",
          "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709"]


def estabilizado(t, src, dst):
    # `"estabilizar": true` -> recorte 6 %; un numero -> ese recorte en %, para tomas mas movidas
    zoom = t["estabilizar"] if not isinstance(t["estabilizar"], bool) else 6
    sm = 10 if zoom <= 6 else 16
    shift = int(zoom * 4.6)  # px a 1080 de ancho que caben dentro del recorte
    ang = round(0.002 * zoom, 4)
    pre = min(0.5, t["in_s"])
    dur = t["out_s"] - t["in_s"] + 0.2 + pre + 0.5
    with tempfile.TemporaryDirectory(dir=OUT) as tmp:  # mismo disco que el proxy
        corte = os.path.join(tmp, "corte.mp4")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(t["in_s"] - pre), "-i", src, "-t", f"{dur:.3f}",
                        "-vf", ESCALA, "-an", "-c:v", "libx264", "-crf", "10", "-preset", "fast", corte], check=True)
        # vidstab no acepta rutas con "C:" en el filtro: se corre dentro de la carpeta temporal
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "corte.mp4", "-vf",
                        "vidstabdetect=shakiness=6:accuracy=15:stepsize=6:result=mov.trf", "-f", "null", "-"],
                       check=True, cwd=tmp)
        n0 = round(pre * FPS)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "corte.mp4", "-vf",
                        f"vidstabtransform=input=mov.trf:smoothing={sm}:zoom={zoom}:optzoom=0:maxshift={shift}:maxangle={ang}"
                        f":crop=keep:interpol=bicubic,unsharp=5:5:0.4,trim=start_frame={n0},setpts=PTS-STARTPTS,format=yuv420p",
                        *SALIDA, "salida.mp4"], check=True, cwd=tmp)
        os.replace(os.path.join(tmp, "salida.mp4"), dst)


def proxy(t):
    v = t.get("estabilizar")
    e = "_e" if v is True else (f"_e{num(v)}" if v else "")
    dst = os.path.join(OUT, f"{t['id']}_{num(t['in_s'])}_{num(t['out_s'])}{e}.mp4")
    if os.path.exists(dst):
        return f"{t['id']} igual"
    src = os.path.join(PROY, "material", f"C20261211_{t['id']}.MP4")
    if e:
        estabilizado(t, src, dst)
        return f"{t['id']} estabilizada"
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
