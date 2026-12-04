#!/bin/sh
# Apoyos IMG_9343 (ceremonia con el golden) e IMG_9356 (huellas y llaveros) para 55,6-66 s.
# Sin audio, 1080x1920 a 59,94, con el color del manifest horneado (el overlay no recibe
# el filtro de las tomas): CSS contrast(1.25) saturate(0.95) brightness(1.1), en ese orden,
# mas saturacion 0,75 y un enfriado: el iPhone los grabo mas naranjas que el testimonio.
D="/c/CREALAB/DANIEL PELAEZ/Nuevo mundo/Dejaste huella/Dejaste huella 02 testimonio"
COLOR="scale=1080:1920:flags=lanczos,format=gbrp,\
lutrgb=r='clip((val-127.5)*1.25+127.5,0,255)':g='clip((val-127.5)*1.25+127.5,0,255)':b='clip((val-127.5)*1.25+127.5,0,255)',\
colorchannelmixer=rr=0.96265:rg=0.03575:rb=0.0036:gr=0.01065:gg=0.98575:gb=0.0036:br=0.01065:bg=0.03575:bb=0.9964,\
lutrgb=r='clip(val*1.1,0,255)':g='clip(val*1.1,0,255)':b='clip(val*1.1,0,255)',hue=s=0.75,colorbalance=rm=-0.05:bm=0.04:rs=-0.04:bs=0.03"
FIN="format=yuv420p,fps=60000/1001"
# Final (2026-12-03): Mauricio vio la ceremonia (9343) muy oscura: gamma para levantar caras y
# el perro sin quemar la pared, con un poco de contraste y color para que no se lave.
ACLARA_9343="${ACLARA_9343:-format=yuv444p,eq=gamma=1.32:saturation=1.1}"
ffmpeg -v error -y -ss 0 -t 6.3 -i "$D/IMG_9343.MOV" -an -vf "$COLOR,$ACLARA_9343,$FIN" -c:v libx264 -crf 14 -preset slow -movflags +faststart ${SALIDA_9343:-material/apoyo-9343.mp4}
[ -n "$SOLO_9343" ] && exit 0
ffmpeg -v error -y -ss 3.9 -t 5.1 -i "$D/IMG_9356.MOV" -an -vf "$COLOR,$FIN" -c:v libx264 -crf 14 -preset slow -movflags +faststart material/apoyo-9356.mp4
