"""Tiras densas (un cuadro cada 0,5 s, 9:16) de las tomas dadas, 3 tomas por hoja: cache/tiras/<nombre>.jpg"""
import os, subprocess, sys, io
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw, ImageFont
P = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = os.path.join(P, "cache"); M = os.path.join(P, "material")
OUT = os.path.join(D, "tiras"); os.makedirs(OUT, exist_ok=True)
W, H, POR, PASO = 100, 178, 14, float(os.environ.get("PASO", "0.5"))
F = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 13); FG = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 18)
def tira(n):
    src = os.path.join(M, f"C20261212_{n}.MP4")
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-vf", f"fps=1/{PASO},scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout
    k = len(raw) // (W * H * 3)
    filas = (k + POR - 1) // POR
    im = Image.new("RGB", (W * POR, H * filas + 22), "white"); dr = ImageDraw.Draw(im)
    dr.text((4, 1), str(n), fill="black", font=FG)
    for i in range(k):
        fr = Image.frombytes("RGB", (W, H), raw[i * W * H * 3:(i + 1) * W * H * 3])
        x, y = (i % POR) * W, 22 + (i // POR) * H
        im.paste(fr, (x, y)); d2 = ImageDraw.Draw(im)
        d2.rectangle([x, y, x + 34, y + 15], fill="black"); d2.text((x + 2, y + 1), f"{i*PASO:.1f}", fill="yellow", font=F)
    return im
ids = sys.argv[2:]; nombre = sys.argv[1]
with ThreadPoolExecutor(6) as ex:
    ims = list(ex.map(tira, ids))
G = int(os.environ.get("GRUPO", "3"))
for g in range(0, len(ims), G):
    grupo = ims[g:g + G]
    h = sum(i.height + 6 for i in grupo)
    hoja = Image.new("RGB", (W * POR, h), "gray"); y = 0
    for i in grupo:
        hoja.paste(i, (0, y)); y += i.height + 6
    hoja.save(os.path.join(OUT, f"{nombre}-{g//G:02d}.jpg"), quality=82)
print("listo", len(ims))
