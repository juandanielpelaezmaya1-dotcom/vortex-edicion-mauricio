"""Color por toma tomando de referencia otro video ya corregido.

Para cada toma del video nuevo saca cuadros, saca cuadros de la MISMA toma en la referencia
y calcula curvas por canal (igualacion de histograma R, G, B) que llevan una a la otra. Asi
se copia el balance de blancos, el contraste y la densidad del color de la referencia, toma
por toma: las que estaban a contraluz en la referencia ya venian levantadas y eso se copia.

Las tomas que no existen en la referencia usan la curva promedio de todas las que si, y si
estan a contraluz llevan `contraluz` (0-1): levanta sombras y medios y comprime las altas
antes de la curva.

Deja un .cube por toma en <proyecto>/color/ para usar en el manifest:
    "filtro": "lut3d=color/toma07.cube"

Uso (con el python de _assets/audio-venv, que trae numpy):
    python herramientas/color-referencia.py <proyecto> <tomas.json>

tomas.json:
    { "nuevo": "material/x.mp4", "referencia": "../otro/salida/y.mp4",
      "tomas": [ { "id": "toma07", "desde_s": 6.24, "hasta_s": 7.42, "ref": [0.3, 3.9] },
                 { "id": "toma01", "desde_s": 0, "hasta_s": 1.38, "contraluz": 0.5 } ] }
    Opcionales por toma: "fuerza" (0-1, cuanto de la curva se aplica; defecto 0.85),
    "brillo" (multiplica el medio tono tras la curva, defecto 1), "saturacion" (defecto 1).
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

N_CUADROS = 6
ANCHO = 270  # para medir alcanza
LUT = 33


def cuadros(video, desde, hasta, n=N_CUADROS):
    """n cuadros RGB repartidos dentro del tramo (sin el 10 % de los bordes: fundidos)."""
    margen = (hasta - desde) * 0.1
    ts = np.linspace(desde + margen, hasta - margen, n)
    out = []
    for t in ts:
        r = subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-ss", f"{t:.3f}", "-i", video, "-frames:v", "1",
             "-vf", f"scale={ANCHO}:-2", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
            capture_output=True, check=True)
        px = np.frombuffer(r.stdout, np.uint8).reshape(-1, 3)
        out.append(px)
    return np.concatenate(out).astype(np.float64) / 255.0


def curva(src, ref):
    """Curva 0-1 de 256 puntos que lleva el histograma de src al de ref (un canal)."""
    q = np.linspace(0.002, 0.998, 400)
    xs = np.quantile(src, q)
    ys = np.quantile(ref, q)
    # Monotona y sin escalones: se interpola sobre 256 niveles y se suaviza.
    xs, idx = np.unique(xs, return_index=True)
    ys = np.maximum.accumulate(ys[idx])
    x = np.linspace(0, 1, 256)
    y = np.interp(x, xs, ys)
    # Extremos: se extienden con pendiente suave en vez de cortar a negro / blanco duro.
    lo, hi = xs[0], xs[-1]
    y = np.where(x < lo, ys[0] * (x / max(lo, 1e-3)), y)
    y = np.where(x > hi, ys[-1] + (1 - ys[-1]) * ((x - hi) / max(1 - hi, 1e-3)), y)
    k = np.exp(-0.5 * (np.arange(-12, 13) / 5.0) ** 2)
    k /= k.sum()
    pad = np.pad(y, 12, mode="edge")
    y = np.convolve(pad, k, mode="valid")
    return np.clip(np.maximum.accumulate(y), 0, 1)


def contraluz(x, f):
    """Levanta sombras y medios y protege las altas. f=0 no hace nada."""
    if f <= 0:
        return x
    g = 1 + 0.9 * f  # gamma
    y = x ** (1 / g)
    # compresion de altas para que la ventana no se queme mas
    hombro = 0.80
    alto = y > hombro
    y = np.where(alto, hombro + (1 - hombro) * np.tanh((y - hombro) / (1 - hombro) * (1 - 0.35 * f)) / np.tanh(1 - 0.35 * f), y)
    return y


def escribir_cube(ruta, curvas, t):
    x = np.linspace(0, 1, LUT)
    with open(ruta, "w", newline="\n") as fh:
        fh.write(f'TITLE "{ruta.stem}"\nLUT_3D_SIZE {LUT}\nDOMAIN_MIN 0 0 0\nDOMAIN_MAX 1 1 1\n')
        b, g, r = np.meshgrid(x, x, x, indexing="ij")  # r varia mas rapido
        rgb = np.stack([r.ravel(), g.ravel(), b.ravel()], 1)
        rgb = contraluz(rgb, t.get("contraluz", 0))
        lv = np.linspace(0, 1, 256)
        out = np.stack([np.interp(rgb[:, c], lv, curvas[c]) for c in range(3)], 1)
        fuerza = t.get("fuerza", 0.85)
        out = rgb + (out - rgb) * fuerza
        if t.get("brillo", 1) != 1:
            out = np.clip(out, 1e-6, 1) ** (1 / t["brillo"])
        sat = t.get("saturacion", 1)
        if sat != 1:
            luma = out @ np.array([0.2126, 0.7152, 0.0722])
            out = luma[:, None] + (out - luma[:, None]) * sat
        out = np.clip(out, 0, 1)
        for p in out:
            fh.write(f"{p[0]:.6f} {p[1]:.6f} {p[2]:.6f}\n")


def main():
    proyecto = Path(sys.argv[1]).resolve()
    spec = json.loads(Path(sys.argv[2]).read_text(encoding="utf8"))
    nuevo = str(proyecto / spec["nuevo"])
    ref = str((proyecto / spec["referencia"]).resolve())
    dest = proyecto / "color"
    dest.mkdir(exist_ok=True)

    curvas = {}
    for t in spec["tomas"]:
        if "ref" not in t:
            continue
        # `medir`: el tramo de la toma que se compara, si solo una parte esta en la referencia.
        a = cuadros(nuevo, *t.get("medir", [t["desde_s"], t["hasta_s"]]))
        b = cuadros(ref, *t["ref"])
        curvas[t["id"]] = [curva(a[:, c], b[:, c]) for c in range(3)]
        print(f"  {t['id']}: medida contra la referencia {t['ref'][0]}-{t['ref'][1]} s")
    if not curvas:
        sys.exit("Ninguna toma trae 'ref': no hay de donde medir.")
    promedio = [np.mean([v[c] for v in curvas.values()], 0) for c in range(3)]

    for t in spec["tomas"]:
        cs = curvas.get(t["id"], promedio)
        escribir_cube(dest / f"{t['id']}.cube", cs, t)
    print(f"\n  {len(spec['tomas'])} LUT en {dest}")


if __name__ == "__main__":
    main()
