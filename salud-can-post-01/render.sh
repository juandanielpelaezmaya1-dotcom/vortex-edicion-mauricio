#!/bin/bash
# post.html -> cache/post-{v,h}<sufijo>.png  (v=1080x1350, h=1350x1080), los dos a la vez
cd "$(dirname "$0")"; R="$(cygpath -m "$PWD")"
r(){ "/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$R/cache/edge-$1" --force-device-scale-factor=1 --allow-file-access-from-files --virtual-time-budget=4000 --window-size=$2 --screenshot="$R/cache/post-$1$3.png" "file:///$R/post.html#$1" 2>/dev/null; }
r v 1080,1350 "$1" & r h 1350,1080 "$1" & wait
