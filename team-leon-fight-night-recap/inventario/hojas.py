"""Hojas de contacto: una tira de 6 cuadros por toma, 8 tomas por hoja (cache/hojas/hoja-XX.jpg)."""
import os, subprocess, sys, json
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw, ImageFont
SRC = "G:/PRIVATE/M4ROOT/CLIP"
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "cache", "hojas")
ids = [n for n in range(6389, 6548) if os.path.exists(f"{SRC}/C20261212_{n}.MP4")]
W, H, K = 256, 144, 6
def tira(n):
    src = f"{SRC}/C20261212_{n}.MP4"
    d = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src], capture_output=True, text=True).stdout)
    im = Image.new("RGB", (W * K, H), "black")
    for k in range(K):
        t = d * (k + 0.5) / K
        p = os.path.join(OUT, f"_{n}_{k}.jpg")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.2f}", "-i", src, "-frames:v", "1", "-vf", f"scale={W}:{H},format=yuvj420p", p])
        if os.path.exists(p):
            im.paste(Image.open(p), (k * W, 0)); os.remove(p)
    dr = ImageDraw.Draw(im); f = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 20)
    dr.rectangle([0, 0, 150, 26], fill="black"); dr.text((4, 2), f"{n}  {d:.1f}s", fill="yellow", font=f)
    return n, d, im
with ThreadPoolExecutor(6) as ex:
    res = list(ex.map(tira, ids))
json.dump({n: d for n, d, _ in res}, open(os.path.join(OUT, "duraciones.json"), "w"))
for i in range(0, len(res), 8):
    grupo = res[i:i + 8]
    hoja = Image.new("RGB", (W * K, H * len(grupo) + 4 * len(grupo)), "white")
    for j, (_, _, im) in enumerate(grupo):
        hoja.paste(im, (0, j * (H + 4)))
    hoja.save(os.path.join(OUT, f"hoja-{i // 8:02d}.jpg"), quality=85)
print(len(res), "tomas")
