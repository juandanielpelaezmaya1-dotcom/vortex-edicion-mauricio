#!/bin/sh
# Audio del Video 01 Navidad de Khronox: la mezcla de Mauricio (voz + musica, dentro del MP4 de AE)
# tal cual, solo nivelada. Llega a -7,7 LUFS con picos de +0,3 dBTP (satura): se baja a -14 LUFS /
# -1,5 dBTP (Instagram) en dos pasadas lineales, con fundido de 0,6 s al final de la cortina.
# Desde la carpeta del proyecto: sh audio/mezcla.sh  ->  cache/audio.wav
set -e
SRC="material/Video 01 Navidad.mp4"
DUR=37.5375
F="afade=t=out:st=36.9375:d=0.6"
M=$(ffmpeg -hide_banner -i "$SRC" -af "$F,loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json" -f null - 2>&1 | sed -n '/^{/,/^}/p')
g() { echo "$M" | grep "\"$1\"" | sed 's/.*: "\(.*\)".*/\1/'; }
ffmpeg -v error -y -i "$SRC" -af "$F,loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true,aresample=48000" -c:a pcm_s16le cache/audio.wav
ffmpeg -hide_banner -i cache/audio.wav -af loudnorm=print_format=summary -f null - 2>&1 | grep -E "Input Integrated|Input True"
