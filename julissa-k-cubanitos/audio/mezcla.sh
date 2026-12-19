#!/bin/sh
# Audio del borrador: el original (voz + musica de AE) + cola de eco de «compartir» para la
# tarjeta del logo (1,85 s), nivelado a -14 LUFS / -1,5 dBTP (Instagram). Desde la carpeta del proyecto.
set -e
DUR=35.98
FILTRO="[0:a]atrim=0:34.13,afade=t=out:st=34.03:d=0.1[a];[0:a]atrim=33.2:34.13,asetpts=PTS-STARTPTS,afade=t=in:d=0.05,afade=t=out:st=0.85:d=0.08,apad=pad_dur=2.2,aecho=0.8:0.6:220|440|660:0.45|0.3|0.18,atrim=0:2.8,adelay=33200|33200,volume=0.55[e];[e]afade=t=in:st=34.0:d=0.15,afade=t=out:st=35.0:d=0.98[e2];[a][e2]amix=inputs=2:normalize=0,apad,atrim=0:$DUR"
M=$(ffmpeg -hide_banner -i material/cubanitos.mp4 -filter_complex "$FILTRO,loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json" -f null - 2>&1 | sed -n '/^{/,/^}/p')
g() { echo "$M" | grep "\"$1\"" | sed 's/.*: "\(.*\)".*/\1/'; }
ffmpeg -v error -y -i material/cubanitos.mp4 -filter_complex "$FILTRO,loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true,aresample=48000" -c:a pcm_s16le cache/audio.wav
