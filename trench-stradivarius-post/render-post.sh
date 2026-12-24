#!/bin/bash
# post.html (1080x1350) -> cache/post-unico[sufijo].jpg
set -e
cd "$(dirname "$0")"; R="$(cygpath -m "$PWD")"
"/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --allow-file-access-from-files --virtual-time-budget=4000 --window-size=1080,1350 --screenshot="$R/cache/post.png" "file:///$R/post.html" 2>/dev/null || true
../.venv/Scripts/python -c "
import sys;from PIL import Image
i=Image.open('cache/post.png').convert('RGB');print(i.size);i.save('cache/post-unico'+sys.argv[1]+'.jpg',quality=94,subsampling=0)" "$1"
