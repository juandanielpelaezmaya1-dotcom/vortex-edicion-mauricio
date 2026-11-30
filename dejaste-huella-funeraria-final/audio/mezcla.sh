#!/bin/sh
# Mezcla del video con apoyos + cierre (borrador 4: termina en el dron, sin logo animado). Tiempos en la linea final (T).
# V = material/final-sin-subtitulos.mp4 (musica ya mezclada por Mauricio):
#   m2 (glitchy cinematic) suena en V a la posicion V-0.021, ganancia ~0.41, y se funde en V 19,0-19,75
#   m1 (celebration) suena en V a la posicion V-21.343, ganancia ~0.33
# T 0-14.965 audio de V | 14.965-27.75 m2 limpia (sigue la cancion, mismo fundido que V)
# T 27.747-56.028 audio de V desde 19.75 | 56.028-fin m1 limpia (continua) con fundido final
V=material/final-sin-subtitulos.mp4
M1=material/originales/ikoliks_aj-celebration-celebration-music-614567.mp3.mpeg
M2=material/originales/yourtunes-inspiring-glitchy-cinematic-324018.mp3.mpeg
FIN=61.38
ffmpeg -v error -y -i $V -i $M2 -i $M1 -filter_complex "
[0:a]aformat=sample_rates=48000:channel_layouts=stereo,asplit[va][vb];
[va]atrim=0:14.995,asetpts=PTS-STARTPTS,afade=t=out:st=14.965:d=0.03[a];
[1:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=14.914:27.75,asetpts=PTS-STARTPTS,volume=0.41,afade=t=in:st=0:d=0.03,afade=t=out:st=11.94:d=0.85,adelay=14935|14935[b];
[vb]atrim=19.75:48.061,asetpts=PTS-STARTPTS,afade=t=out:st=28.251:d=0.06,adelay=27747|27747[c];
[2:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=26.658:36,asetpts=PTS-STARTPTS,volume=0.33,afade=t=in:st=0:d=0.06,afade=t=out:st=3.5:d=1.88,adelay=55998|55998[d];
[a][b][c][d]amix=inputs=4:normalize=0:duration=longest,atrim=0:$FIN" -c:a pcm_s24le material/mezcla.wav
