"""Mide el brillo medio (Y, 0-255) del tramo usado de cada toma y escribe luz.json con un gamma por toma.

    .venv/Scripts/python -I julissa-k-nexus-parte-2/luz.py          (desde la raiz, despues de montaje.py)

Toma con Y < 95: gamma para llevar el medio a ~105 (tope 1,9, para no lavar los negros), con un poco de
contraste y saturacion para que no se vea gris. Despues se vuelve a correr montaje.py.
"""
import json
import math
import os
import subprocess

AQUI = os.path.dirname(os.path.abspath(__file__))
CORTES = json.load(open(os.path.join(AQUI, "cache", "cortes.json")))
OBJETIVO, UMBRAL, TOPE = 105, 95, 1.9


def brillo(arch, a, dur):
    ys = []
    for k in range(3):
        t = a + dur * (k + 0.5) / 3
        r = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.3f}", "-i", os.path.join(AQUI, arch), "-frames:v", "1",
                            "-vf", "scale=240:-1,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-",
                            "-f", "null", "-"], capture_output=True, text=True)
        ys += [float(l.split("=")[1]) for l in r.stdout.splitlines() if "YAVG=" in l]
    return sum(ys) / len(ys)


luz = {}
for arch, a, en, dur, clave in CORTES["tomas"]:
    if clave == "logo":
        continue
    y = brillo(arch, a, dur)
    if y < UMBRAL:
        g = min(TOPE, math.log(y / 255) / math.log(OBJETIVO / 255))
        luz[clave] = f"eq=gamma={g:.2f}:contrast=1.06:saturation=1.06"
    print(f"{clave:14s} Y {y:5.1f}  {luz.get(clave, '')}")
# la misma toma con el mismo gamma en todos sus cortes (que la persona no cambie de luz entre cortes)
por_archivo = {}
for clave, f in luz.items():
    por_archivo.setdefault(clave.split("@")[0], []).append(float(f.split("gamma=")[1].split(":")[0]))
for clave in luz:
    gs = por_archivo[clave.split("@")[0]]
    luz[clave] = f"eq=gamma={sum(gs) / len(gs):.2f}:contrast=1.06:saturation=1.06"
json.dump(luz, open(os.path.join(AQUI, "luz.json"), "w"), indent=1)
