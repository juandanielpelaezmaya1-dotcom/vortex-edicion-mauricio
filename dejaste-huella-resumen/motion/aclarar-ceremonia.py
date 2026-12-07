"""Aclara el apoyo de la ceremonia (IMG_9343, 55,6-61,4 s) sobre el FINAL ya renderizado.

Por que sobre el MP4 y no desde el manifest: en el equipo de Mauricio (2026-12-06) no estaba el
material del proyecto, y Mauricio pidio copiar los subtitulos del video. La toma seguia oscura
(luma media ~94 contra ~158 del resto, negros en 16) aun con la gamma 1,32 del final.

Que hace:
- Curva que levanta sombras y medios (blancos intactos, 1 -> 1) y baja un poco la saturacion,
  para que la toma quede con el tono crema de las demas.
- Peso en el tiempo: sube de 55,6 a 56,1 (fundido de entrada del apoyo) y baja de 60,9 a 61,4
  (entra IMG_9356, que ya esta clara). Fuera de ese tramo los cuadros pasan sin cambios.
- Protege el subtitulo dorado "muy profundo" (el blanco no cambia con la curva): mascara de los
  pixeles que son dorados durante toda la frase y dejan de serlo cuando la frase cambia.

Uso: .venv/Scripts/python dejaste-huella-resumen/motion/aclarar-ceremonia.py ENTRADA.mp4 SALIDA.mp4
"""
import subprocess
import sys

import numpy as np
from PIL import Image, ImageFilter

ENT, SAL = sys.argv[1], sys.argv[2]
W, H = 1080, 1920
FPS = 60000 / 1001
CURVA = "curves=all='0/0.24 0.25/0.52 0.5/0.74 0.8/0.90 1/1'"
SAT = 0.92
T_IN, T_IN_FIN, T_OUT, T_OUT_FIN = 55.6, 56.1, 60.9, 61.4
# zona del subtitulo dorado (recorte y0:y1, x0:x1 del cuadro 1080x1920)
Y0, Y1, X0, X1 = 1020, 1320, 150, 930


def lut_de_curva():
    """La curva de ffmpeg (spline) aplicada a una rampa 0-255 -> tabla por canal."""
    rampa = np.tile(np.arange(256, dtype=np.uint8), (1, 1)).repeat(3).reshape(1, 256, 3)
    p = subprocess.run(
        ["ffmpeg", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "256x1", "-i", "-",
         "-vf", CURVA, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        input=rampa.tobytes(), capture_output=True, check=True)
    return np.frombuffer(p.stdout, np.uint8).reshape(256, 3)[:, 0].astype(np.float32)


def leer(desde_n=None, hasta_n=None):
    vf = []
    if desde_n is not None:
        vf = ["-vf", rf"select=between(n\,{desde_n}\,{hasta_n})", "-fps_mode", "passthrough"]
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", ENT, *vf, "-f", "rawvideo",
                          "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    while True:
        b = p.stdout.read(W * H * 3)
        if len(b) < W * H * 3:
            break
        yield np.frombuffer(b, np.uint8).reshape(H, W, 3)
    p.wait()


def es_dorado(rec):
    r = rec[..., 0].astype(np.float32) + 1
    g, b = rec[..., 1], rec[..., 2]
    return (r > 160) & (g / r > 0.70) & (b / r < 0.70)


def mascara_dorado():
    n0, n1 = int(55.0 * FPS), int(59.5 * FPS)
    pilas = np.array([es_dorado(f[Y0:Y1, X0:X1]) for f in leer(n0, n1)])
    k = lambda t: int(t * FPS) - n0
    nucleo = pilas[k(56.3):k(57.9)].mean(0) > 0.97
    m = np.zeros_like(nucleo)
    m[135:201, 170:612] = nucleo[135:201, 170:612]          # cuerpo de las letras
    for ya, yb, xa, xb in [(201, 214, 316, 342), (201, 214, 418, 440)]:
        m[ya:yb, xa:xb] = nucleo[ya:yb, xa:xb]             # colas de p y f (la de la y ya entra)
    m[178:201, 165:186] = False                             # puntos del piso junto a la m
    m[194:201, 292:318] = False                             # y debajo de la u
    presencia = (pilas & m).sum((1, 2)) / m.sum()           # 0-1 por cuadro (fundido del texto)
    # rellena los huecos de las letras, cubre el borde suavizado y su sombra, y difumina el filo
    im = Image.fromarray((m * 255).astype(np.uint8))
    im = im.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(3))
    im = im.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1.5))
    suave = np.asarray(im, np.float32) / 255
    return suave, {n0 + i: float(np.clip(v, 0, 1)) for i, v in enumerate(presencia)}


def peso(t):
    s = lambda x: x * x * (3 - 2 * x)
    if t < T_IN or t > T_OUT_FIN:
        return 0.0
    if t < T_IN_FIN:
        return s((t - T_IN) / (T_IN_FIN - T_IN))
    if t > T_OUT:
        return s(1 - (t - T_OUT) / (T_OUT_FIN - T_OUT))
    return 1.0


def main():
    lut = lut_de_curva()
    mascara, presencia = mascara_dorado()
    enc = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
         "-r", "60000/1001", "-i", "-", "-i", ENT, "-map", "0:v", "-map", "1:a", "-c:a", "copy",
         "-c:v", "libx264", "-crf", "14", "-preset", "slow", "-pix_fmt", "yuv420p",
         "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
         "-color_range", "tv", "-movflags", "+faststart", SAL], stdin=subprocess.PIPE)
    for n, f in enumerate(leer()):
        w = peso(n / FPS)
        if w > 0:
            x = f.astype(np.float32)
            y = lut[f]                                          # curva por canal
            luma = (y * [0.2126, 0.7152, 0.0722]).sum(-1, keepdims=True)
            y = luma + (y - luma) * SAT
            a = np.full((H, W, 1), w, np.float32)
            p = presencia.get(n, 0.0)
            if p > 0:
                a[Y0:Y1, X0:X1, 0] *= 1 - mascara * p           # el dorado queda como estaba
            f = np.clip(x + (y - x) * a, 0, 255).round().astype(np.uint8)
        enc.stdin.write(f.tobytes())
    enc.stdin.close()
    enc.wait()
    print("listo:", SAL)


if __name__ == "__main__":
    main()
