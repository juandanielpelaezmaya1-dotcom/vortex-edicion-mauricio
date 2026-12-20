#!/usr/bin/env bash
# Las tres presentadoras recortadas con alfa (material/persona-tres.webm) para poner el «26» DETRAS
# de ellas: tramo 3,5871-8,959 de la fuente + la mascara de motion/mascara.py. VP9 con alfa.
# Uso (desde la carpeta del proyecto): bash motion/persona.sh
set -euo pipefail
ffmpeg -v error -y -ss 3.5871 -t 5.3719 -i material/nexus-regalos.mp4 -i material/mascara-tres.mp4 \
  -filter_complex "[1:v]format=gray,lut=y='clip((val-10)*1.08,0,255)'[m];[0:v][m]alphamerge,format=yuva420p[v]" \
  -map "[v]" -c:v libvpx-vp9 -pix_fmt yuva420p -b:v 0 -crf 18 -row-mt 1 -deadline good -cpu-used 4 -auto-alt-ref 0 \
  material/persona-tres.webm
echo "listo: material/persona-tres.webm"
