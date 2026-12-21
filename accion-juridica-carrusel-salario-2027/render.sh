#!/bin/bash
# Renderiza carrusel.html (4320x1350) con Edge headless y lo corta en 4 posts de 1080x1350.
# Uso: bash render.sh [sufijo]   -> salida/post-0N[sufijo].jpg
set -e
cd "$(dirname "$0")"
EDGE="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
RUTA="$(cygpath -m "$PWD")"
"$EDGE" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
  --allow-file-access-from-files --virtual-time-budget=4000 --window-size=4320,1350 \
  --screenshot="$RUTA/cache/lienzo.png" "file:///$RUTA/carrusel.html" 2>/dev/null || true
../.venv/Scripts/python - "$1" <<'PY'
import sys; from PIL import Image
suf = sys.argv[1] if len(sys.argv) > 1 else ""
L = Image.open("cache/lienzo.png").convert("RGB"); print("lienzo", L.size)
for i in range(4):
    L.crop((i*1080, 0, (i+1)*1080, 1350)).save(f"salida/post-0{i+1}{suf}.jpg", quality=93, subsampling=0, optimize=True)
L.resize((2160, 675)).save("cache/tira.jpg", quality=85)
PY
