#!/bin/sh
# Audio de la base nueva «nexus - regalos» (2026-12-19): voz lineal 0-35,235 sin cortes (el montaje
# ya viene armado), fundido corto al final del video. Cola de 1,85 s: eco de «compartir» bajo el
# logo de Nexus. Nivel -14 LUFS / -1,5 dBTP (Instagram). Desde la carpeta del proyecto.
set -e
DUR=37.085
FILTRO="[0:a]atrim=0:35.235,asetpts=PTS-STARTPTS,afade=t=out:st=35.165:d=0.07[cuerpo];\
[1:a]asetpts=PTS-STARTPTS,afade=t=in:d=0.05,afade=t=out:st=0.85:d=0.08,apad=pad_dur=1.5,aecho=0.8:0.6:220|440|660:0.45|0.3|0.18,atrim=0:1.85,adelay=35235|35235,volume=0.5[e];\
[e]afade=t=out:st=36.1:d=0.98[e2];\
[cuerpo][e2]amix=inputs=2:normalize=0,apad,atrim=0:$DUR"
M=$(ffmpeg -hide_banner -i material/nexus-regalos.mp4 -ss 34.30 -t 0.935 -i material/nexus-regalos.mp4 -filter_complex "$FILTRO,loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json" -f null - 2>&1 | sed -n '/^{/,/^}/p')
g() { echo "$M" | grep "\"$1\"" | sed 's/.*: "\(.*\)".*/\1/'; }
ffmpeg -v error -y -i material/nexus-regalos.mp4 -ss 34.30 -t 0.935 -i material/nexus-regalos.mp4 -filter_complex "$FILTRO,loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true,aresample=48000" -c:a pcm_s16le cache/audio.wav
