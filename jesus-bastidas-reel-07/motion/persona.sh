#!/usr/bin/env bash
# Personas recortadas con alfa (material/persona.webm). Uso, desde el proyecto: bash motion/persona.sh
set -euo pipefail
ffmpeg -v error -y -i material/reel-07.mp4 -i material/mascara.mp4 \
  -filter_complex "[1:v]format=gray,lut=y='clip((val-10)*1.08,0,255)'[m];[0:v][m]alphamerge,format=yuva420p[v]" \
  -map "[v]" -t 29.6 -c:v libvpx-vp9 -pix_fmt yuva420p -b:v 0 -crf 18 -row-mt 1 -threads 12 -tile-columns 2 -deadline good -cpu-used 5 -auto-alt-ref 0 material/persona.webm
