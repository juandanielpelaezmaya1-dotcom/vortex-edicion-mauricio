"""Base de vortex-intro-02: corta los tramos del manifest y les aplica el color.

    .venv/Scripts/python -I vortex-intro-02/color/armar.py      (desde la raiz)

Lee `tramos` (segundos del material) y `color` (filtro ffmpeg por tramo) de manifest.json y
deja cache/base.mp4 (solo video, 59,94, todo en el tiempo final). El material no se toca: la
composicion VortexIntro lee cache/base.mp4 y el audio lo arma audio/construir-audio.py con
los mismos tramos.

Color: borrador 2 quito el amarillo (look frio del cinematico de busqueda); borrador 3 lo
aclara y lo hace mas cinematografico: negros apenas levantados, altas suaves, sombras frias y
un halo (`bloom`) en las luces. El gancho lleva una version mas suave del mismo look.
"""
import json
import os
import subprocess
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
PROY = os.path.dirname(AQUI)
M = json.load(open(os.path.join(PROY, "manifest.json"), encoding="utf-8"))
src = os.path.join(PROY, M["material"])
fps = M["fps"]

partes = []
for i, tr in enumerate(M["tramos"]):
    a, b = tr["desde_cuadro"], tr["hasta_cuadro"]  # [a, b) en cuadros del material
    filtro = M["color"].get(tr.get("color", ""), "null")
    cola = f"[v{i}]"
    bloom = tr.get("bloom", 0)
    if bloom:
        # Halo de pelicula: solo las altas luces, desenfocadas y sumadas en pantalla (en RGB)
        cola = (f",format=gbrp,split[s{i}][h{i}];[h{i}]curves=all='0/0 0.62/0 1/1',gblur=sigma=26[g{i}];"
                f"[s{i}][g{i}]blend=all_mode=screen:all_opacity={bloom}[v{i}]")
    partes.append(f"[0:v]trim=start_frame={a}:end_frame={b},setpts=PTS-STARTPTS,{filtro}{cola}")
cadena = ";".join(partes) + ";" + "".join(f"[v{i}]" for i in range(len(partes))) + f"concat=n={len(partes)}:v=1:a=0,format=yuv420p[v]"

os.makedirs(os.path.join(PROY, "cache"), exist_ok=True)
out = os.path.join(PROY, "cache", "base.mp4")
r = subprocess.run(
    ["ffmpeg", "-hide_banner", "-y", "-i", src, "-filter_complex", cadena, "-map", "[v]",
     "-r", "60000/1001", "-c:v", "libx264", "-preset", "medium", "-crf", "13", "-g", "15",
     "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-an", out],
    capture_output=True, text=True)
if r.returncode:
    sys.exit(r.stderr[-2000:])
print("cache/base.mp4 listo")
