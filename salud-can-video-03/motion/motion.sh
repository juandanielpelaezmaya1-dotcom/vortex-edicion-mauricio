#!/usr/bin/env bash
# Renderiza las piezas de SaludCan03Motion (tabla PIEZAS_SC3) a material/motion/<pieza>.webm con alfa.
# Uso, desde la carpeta del proyecto: bash motion/motion.sh [pieza ...]
set -e
P="$(pwd)"; R="$P/../_render"; T="$P/cache/motion"; mkdir -p "$T/pub/material"
cp -rn "$P/material/fuentes" "$P/material/capas" "$T/pub/material/"   # carpeta publica liviana
piezas="${*:-gracias anios historias huellas cuidados navidad corazones fiesta}"
for k in $piezas; do
  (cd "$R" && node node_modules/@remotion/cli/remotion-cli.js render src/index.ts SaludCan03Motion9x16 "$P/material/motion/$k.webm" \
     --codec=vp9 --pixel-format=yuva420p --image-format=png --props="{\"pieza\":\"$k\"}" --public-dir="$T/pub" --log=error)
  echo "  $k"
done
