"""Proxys de las tomas de montaje.json: cache/tomas/, 1080x1920, desde in_s hasta out_s.

    .venv/Scripts/python -I team-leon-fight-night-recap/proxys.py        (desde la raiz)

Un proxy por tramo: cache/tomas/<id>_<in_s>_<out_s>.mp4 (como proxyRecap en TeamLeonRecap.tsx).
El material es Sony 4K HEVC 23,976 vertical (metadato de giro 90): ffmpeg lo endereza solo.
Las tomas `IMG07xx` son del iPhone (material/IMG_07xx-sdr.mp4, ya en SDR): 0773 la pelea estelar,
0772 la pelea femenina de Muay Thai con el cinturon, 0775 otro peleador de MMA.

Con `"lenta": k` (0,35-0,6) la toma se interpola por movimiento (minterpolate, mci) a 23,976/k
cuadros por segundo y se reproduce a 23,976: sale k veces mas lenta y sin saltos. El proxy lleva
`_l<k>` en el nombre y dura (out_s - in_s) / k. La camara no graba a mas de 23,976 (no hay S&Q
en este lote), asi que la lenta es interpolada: en mallas de la reja puede verse algun borde.
GOP corto para que Remotion salte rapido entre cuadros. Solo rehace las tomas que cambiaron.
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
FPS = 24000 / 1001
SALIDA = ["-an", "-c:v", "libx264", "-crf", "14", "-preset", "medium", "-g", "6",
          "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709"]


def num(x):
    """Igual que JavaScript al pasar un numero a texto: 2.0 -> "2", 0.55 -> "0.55"."""
    return str(int(x)) if float(x).is_integer() else repr(float(x))


def nombre(t):
    l = f"_l{num(t['lenta'])}" if t.get("lenta") else ""
    return f"{t['id']}_{num(t['in_s'])}_{num(t['out_s'])}{l}.mp4"


def proxy(t):
    dst = os.path.join(OUT, nombre(t))
    if os.path.exists(dst):
        return f"{t['id']} igual"
    iphone = t["id"].startswith("IMG")
    src = os.path.join(PROY, "material", f"IMG_{t['id'][3:]}-sdr.mp4" if iphone else f"C20261212_{t['id']}.MP4")
    dur = t["out_s"] - t["in_s"] + 0.2
    vf = "scale=1080:1920:flags=lanczos"
    if iphone:
        # La pelea estelar completa grabada con iPhone (HDR pasado a SDR, 60 fps). Va un poco mas
        # oscura y contrastada para que case con la Sony. Con 60 fps la lenta es real hasta 0,4.
        vf += ",eq=brightness=-0.05:contrast=1.08:saturation=1.05"
        if t.get("lenta"):
            vf += f",setpts=PTS/{t['lenta']}"
    elif t.get("lenta"):
        k = t["lenta"]
        vf += (f",minterpolate=fps={FPS / k:.4f}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1"
               f",setpts=N/({FPS:.6f}*TB)")
    vf += ",format=yuv420p"
    tmp = dst + ".tmp.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(t["in_s"]), "-t", f"{dur:.3f}", "-i", src,
                    "-vf", vf, "-r", f"{FPS:.6f}", *SALIDA, tmp], check=True)
    os.replace(tmp, dst)  # si ffmpeg se corta, no queda un proxy a medias
    return f"{t['id']} listo"


# Las lentas primero y en paralelo con las demas: son las que tardan
tomas = sorted(M["tomas"], key=lambda t: 0 if t.get("lenta") else 1)
with ThreadPoolExecutor(4) as ex:
    for r in ex.map(proxy, tomas):
        print(r, flush=True)
