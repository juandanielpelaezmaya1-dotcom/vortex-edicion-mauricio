#!/usr/bin/env bash
# Julissa recortada con alfa (material/persona.webm) para la capa de ENCIMA de JulissaKPresentacion:
# el video original + la mascara de motion/mascara.py como canal alfa. VP9 con alfa.
# Uso (desde la carpeta del proyecto): bash motion/persona.sh
set -euo pipefail
ffmpeg -v error -y -i material/video-02.mp4 -i material/mascara.mp4 \
  -filter_complex "[1:v]format=gray,lut=y='clip((val-10)*1.08,0,255)'[m];[0:v][m]alphamerge,format=yuva420p[v]" \
  -map "[v]" -t 30.4 -c:v libvpx-vp9 -pix_fmt yuva420p -b:v 0 -crf 18 -row-mt 1 -deadline good -cpu-used 4 -auto-alt-ref 0 \
  material/persona.webm
echo "listo: material/persona.webm"
