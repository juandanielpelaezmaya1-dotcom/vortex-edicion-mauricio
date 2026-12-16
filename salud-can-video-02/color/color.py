"""LUT de las tomas de apoyo: la misma correccion que llevan los testimonios en el Video 02.

Mide los dos testimonios crudos (Fernando 6558, Alejandra 6591) contra los mismos tramos del
Video 02 ya corregido (alineados por audio: +2,53 s y -49,42 s), promedia las curvas y deja
color/apoyo.cube. Usa las funciones de herramientas/color-referencia.py.

    ../_assets/audio-venv/Scripts/python color/color.py
"""
import importlib.util
from pathlib import Path

import numpy as np

AQUI = Path(__file__).resolve().parent
PROY = AQUI.parent
spec = importlib.util.spec_from_file_location("cr", PROY.parent / "herramientas" / "color-referencia.py")
cr = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cr)

REF = str(PROY / "material" / "video-salud-can-02.mp4")
# (crudo, tramo en el editado, desfase crudo = editado + d)
TESTIMONIOS = [
    ("material/testimonios/C20261214_6558.MP4", (1.0, 50.0), 2.53),
    ("material/testimonios/C20261214_6591.MP4", (53.0, 106.0), -49.42),
]

curvas = []
for crudo, (a, b), d in TESTIMONIOS:
    src = cr.cuadros(str(PROY / crudo), a + d, b + d, n=16)
    ref = cr.cuadros(REF, a, b, n=16)
    curvas.append([cr.curva(src[:, c], ref[:, c]) for c in range(3)])
    print(f"  {crudo}: medido {a}-{b} s")
prom = [np.mean([v[c] for v in curvas], 0) for c in range(3)]
cr.escribir_cube(AQUI / "apoyo.cube", prom, {"fuerza": 1.0})
print("  color/apoyo.cube")
