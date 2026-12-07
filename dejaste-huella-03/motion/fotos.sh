#!/usr/bin/env bash
# Fotos flotando DETRAS de Gabriela en los primeros 10 s (pedido de Mauricio, 2026-12-06).
#
# Capas: el final aprobado (pared) -> material/fotos/fotos.webm (DH03Fotos, alfa) -> Gabriela
# recortada del mismo cuadro con material/fotos/mascara.mp4 (motion/mascara.py). Cuando se
# acaban las fotos y la mascara (10,4 s) el video sigue igual al aprobado. El audio se copia.
#
# Uso (desde dejaste-huella-03/):  bash motion/fotos.sh [salida.mp4]
set -euo pipefail
BASE=salida/dejaste-huella-03_9x16_20261201.mp4
OUT=${1:-cache/borrador-fotos.mp4}
mkdir -p "$(dirname "$OUT")"
ffmpeg -v error -stats -y -i "$BASE" -c:v libvpx -i material/fotos/fotos.webm -i material/fotos/mascara.mp4 \
  -filter_complex "
    [0:v]split=2[pared][ella0];
    [pared][1:v]overlay=0:0:eof_action=pass:format=auto[fondo];
    [2:v]format=gray,setpts=PTS-STARTPTS[m];
    [ella0][m]alphamerge[ella];
    [fondo][ella]overlay=0:0:eof_action=pass:format=auto,format=yuv420p[v]" \
  -map "[v]" -map 0:a -c:v libx264 -preset slow -crf 14 -r 60000/1001 -c:a copy -movflags +faststart "$OUT"
echo "-> $OUT"
