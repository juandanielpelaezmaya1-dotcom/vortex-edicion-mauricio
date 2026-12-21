"""Recorta personas de las fotos (rembg birefnet-portrait, modelo en ~/.rembg).
Uso: <venv con rembg>/python recortar.py  -> cache/recortes/*.png"""
import glob, os
from PIL import Image, ImageOps
from rembg import remove, new_session
s = new_session("birefnet-portrait")
for f in sorted(glob.glob("material/fotos/*.jpg")):
    o = "cache/recortes/" + os.path.basename(f)[:8] + ".png"
    if os.path.exists(o): continue
    im = ImageOps.exif_transpose(Image.open(f)).convert("RGB")
    im.thumbnail((2000, 2000))
    r = remove(im, session=s)
    r.save(o); print(o, r.size, flush=True)
