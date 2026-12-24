#!/bin/sh
# Sonido del gancho (4,42 s) + el audio del video de AE (cache/audio.wav, de audio/mezcla.sh).
# Gancho: el ambiente de cada toma (motores, publico) en su tramo y a su velocidad, como en
# _render/src/KhronoxGancho.tsx (TOMAS), + woosh en cada barrido e impacto en el golpe de zoom.
# Se nivela a -14 LUFS y se pega delante del cuerpo. Salida: cache/audio-final.wav
# Desde la carpeta del proyecto: sh audio/mezcla.sh && sh audio/gancho.sh
set -e
G=4.42
E=material/efectos
IN=""; F=""; n=0
amb() { # toma desde hasta trim rate volumen
  d=$(node -e "console.log(($3-$2).toFixed(3))"); ms=$(node -e "console.log(Math.round($2*1000))")
  IN="$IN -i material/gancho/$1.mp4"
  F="$F[$n:a]atrim=start=$4,asetpts=PTS-STARTPTS,atempo=$5,atrim=0:$d,afade=t=in:d=0.03,afade=t=out:st=$(node -e "console.log(($d-0.05).toFixed(3))"):d=0.05,volume=$6,adelay=${ms}|${ms}[a$n];"
  n=$((n+1))
}
sfx() { # archivo en_s volumen
  ms=$(node -e "console.log(Math.round($2*1000))")
  IN="$IN -i $E/$1.wav"
  F="$F[$n:a]aresample=48000,aformat=channel_layouts=stereo,volume=$3,adelay=${ms}|${ms}[a$n];"
  n=$((n+1))
}
amb moto-polvo 0.0 0.95 0.1 1.0 0.9
amb mula 0.95 1.7 0.3 1.2 0.6
amb kart 0.1 1.73 0.0 1.25 0.45
amb downhill 0.2 1.76 0.2 1.4 0.35
amb moto-salida 1.7 3.4 0.0 1.0 0.9
amb maraton 1.76 2.62 0.3 1.3 0.5
amb confeti 2.62 3.4 2.0 1.0 0.6
amb llegada 3.36 4.42 0.2 1.0 0.8
sfx woosh 0.0 0.5
sfx woosh-2 0.86 0.45
sfx transition 1.6 0.5
sfx woosh 2.52 0.45
sfx impacto 3.3 0.4
sfx cinematic 3.8 0.35
MIX=$(i=0; while [ $i -lt $n ]; do printf "[a$i]"; i=$((i+1)); done)
ffmpeg -v error -y $IN -filter_complex "${F}${MIX}amix=inputs=$n:normalize=0,apad,atrim=0:$G,afade=t=out:st=$(node -e "console.log($G-0.06)"):d=0.06,loudnorm=I=-14:TP=-1.5:LRA=11,volume=2.5dB,alimiter=limit=0.84:level=false,aresample=48000[g]" -map "[g]" -c:a pcm_s16le cache/audio-gancho.wav
# gancho + cuerpo, y un ultimo woosh que cruza la entrada al video de AE
ffmpeg -v error -y -i cache/audio-gancho.wav -i cache/audio.wav -i $E/woosh-2.wav -filter_complex \
 "[0:a][1:a]concat=n=2:v=0:a=1[c];[2:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.4,adelay=4200|4200[w];[c][w]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.84:level=false[o]" \
 -map "[o]" -c:a pcm_s16le cache/audio-final.wav
ffmpeg -hide_banner -i cache/audio-final.wav -af loudnorm=print_format=summary -f null - 2>&1 | grep -E "Input Integrated|Input True"
ffprobe -v error -show_entries format=duration -of csv=p=0 cache/audio-final.wav
