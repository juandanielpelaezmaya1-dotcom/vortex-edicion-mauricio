#!/usr/bin/env bash
# Musica con ducking: la voz mejorada comprime la musica. Arranca en 1,096 s, igual que en el montaje de AE.
# Sale material/musica-mezcla.wav (28 s); el render le pone el volumen y el fundido final.
set -e
ffmpeg -y -v error -i material/musica.mp3 -i material/voz/voz-mejorada.mp3 -filter_complex "\
[0:a]atrim=1.096:29.1,asetpts=N/SR/TB,aresample=48000,afade=t=in:d=0.2[m];\
[1:a]aresample=48000,highpass=f=120,apad=whole_dur=28[k];\
[m][k]sidechaincompress=threshold=0.02:ratio=5:attack=60:release=450:makeup=1[d]" \
 -map "[d]" -t 28 -c:a pcm_s16le material/musica-mezcla.wav
