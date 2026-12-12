#!/bin/sh
# Proxy 1080x1920 de una toma de camara, mismo tiempo que el original. Uso: sh montaje/proxy.sh 6262 6263 ...
mkdir -p cache/proxy
for n in "$@"; do
  src=material/C20261211_$n.MP4; dst=cache/proxy/$n.mp4
  [ -f "$dst" ] && continue
  vf="scale=1080:1920:flags=lanczos,setsar=1"
  case $n in 6303|6307) vf="transpose=2,$vf";; esac
  ffmpeg -v error -y -hwaccel cuda -i "$src" -vf "$vf" -c:v libx264 -preset medium -crf 16 -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 192k -ar 48000 "$dst" && echo "ok $n"
done
