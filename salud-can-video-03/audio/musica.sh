#!/usr/bin/env bash
# Musica navidena con ducking: la voz del video (material/video-navidad.mp4) comprime la musica.
# Sale material/musica-mezcla.wav (40 s); el render le pone el volumen y el fundido final.
set -e
ffmpeg -y -v error -i material/musica.mp3 -i material/video-navidad.mp4 -filter_complex "\
[0:a]atrim=0:41,asetpts=N/SR/TB,aresample=48000,afade=t=in:d=0.4[m];\
[1:a]aresample=48000,highpass=f=120,apad=whole_dur=41[k];\
[m][k]sidechaincompress=threshold=0.02:ratio=5:attack=60:release=450:makeup=1[d]" \
 -map "[d]" -t 41 -c:a pcm_s16le material/musica-mezcla.wav
