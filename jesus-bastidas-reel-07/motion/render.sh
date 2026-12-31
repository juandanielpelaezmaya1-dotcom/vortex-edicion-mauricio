#!/usr/bin/env bash
# Borrador completo: imagen (Remotion, por tramos en paralelo) + audio original + efectos.
# Uso, desde el proyecto: bash motion/render.sh [salida] [tramos...]   Ej.: bash motion/render.sh cache/borrador.mp4 0-370
# Con tramos solo se rehacen esos (los demas quedan en cache/partes/).
set -euo pipefail
P="$(pwd -W 2>/dev/null || pwd)"; SAL="${1:-cache/borrador.mp4}"; shift || true
TODOS="0-247 248-494 495-741 742-842"; mkdir -p cache/partes cache/pub/material
# PNG a proposito: con JPEG Remotion codifica con la matriz 601 marcada como 709 y todo sale mas saturado
# carpeta publica liviana: solo lo que usa la composicion
cp -ru material/reel-07.mp4 material/fuentes material/marca cache/pub/material/
[ -f material/persona.webm ] && cp -u material/persona.webm cache/pub/material/
pids=()
for r in ${*:-$TODOS}; do
  (cd ../_render && node node_modules/@remotion/cli/remotion-cli.js render src/index.ts JesusBastidasAnoNuevo9x16 "$P/cache/partes/$r.mp4" --frames=$r --muted --image-format=png --props="$P/montaje.json" --public-dir="$P/cache/pub" --concurrency=3 --log=error) & pids+=($!)
done
for p in "${pids[@]}"; do wait "$p"; done
[ "$SAL" = solo ] && exit 0
for r in $TODOS; do echo "file 'partes/$r.mp4'"; done > cache/partes.txt
# +1 dB para quedar cerca de -14 LUFS, con techo; la musica se apaga en el ultimo medio segundo
ffmpeg -v error -y -f concat -safe 0 -i cache/partes.txt -i material/reel-07.mp4 -i material/efectos.wav \
  -filter_complex "[1:a]aresample=48000[a];[a][2:a]amix=inputs=2:normalize=0:duration=first,volume=1dB,alimiter=limit=0.84:level=false,afade=t=out:st=33.2:d=0.5[m]" \
  -map 0:v -map "[m]" -c:v copy -c:a aac -b:a 320k -movflags +faststart "$SAL"
