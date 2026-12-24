#!/bin/sh
# Tramos de deportes extremos para el gancho (material/deportes, de "VIDEOS KHRONOX").
# Los HDR (HLG) pasan a SDR bt709 (manual, 6); todo sale 1080x1920 a 30 fps, con su audio.
# Desde la carpeta del proyecto: sh motion/gancho.sh
set -e
HDR="zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p,"
tramo() { # nombre archivo desde duracion hdr(1/0)
  if [ "$5" = 1 ]; then F="$HDR"; else F=""; fi
  ffmpeg -v error -y -ss $3 -t $4 -i "material/deportes/$2" -vf "${F}scale=1080:1920,fps=30,setsar=1" \
    -c:v libx264 -crf 15 -preset medium -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
    -c:a aac -b:a 192k -ar 48000 "material/gancho/$1.mp4"
  echo "  $1 <- $2 [$3 +$4]"
}
tramo moto-polvo  IMG_1845.MOV 0.0 2.2 0
tramo kart        IMG_3547.mov 3.2 2.2 0
tramo mula        IMG_1300.MOV 0.3 2.0 1
tramo downhill    IMG_1825.MOV 1.0 2.6 0
tramo moto-salida IMG_0723.MOV 0.0 2.0 1
tramo maraton     IMG_0924.MOV 1.2 2.2 1
tramo confeti     IMG_6553.MOV 12.0 4.0 1
tramo llegada     IMG_8200.MOV 0.8 2.4 1
