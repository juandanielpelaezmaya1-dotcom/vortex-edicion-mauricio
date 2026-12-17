#!/usr/bin/env bash
# Renderiza las piezas de montaje/motion.json (SaludCan02Motion) a material/motion/<pieza>.webm con alfa.
# Uso, desde la carpeta del proyecto: bash montaje/motion.sh [pieza ...]
set -e
P="$(pwd)"; R="$P/../_render"; T="$P/cache/motion"; mkdir -p "$T/pub/material"
cp -rn "$P/material/fuentes" "$P/material/capas" "$T/pub/material/"   # carpeta publica liviana
piezas="$*"; [ -z "$piezas" ] && piezas=$(node -e 'console.log(Object.keys(require(process.argv[1])).join(" "))' "$P/montaje/motion.json")
for k in $piezas; do
  node -e 'const m=require(process.argv[1])[process.argv[2]];for(const x in m) if(x.startsWith("_")) delete m[x];require("fs").writeFileSync(process.argv[3],JSON.stringify(m))' "$P/montaje/motion.json" "$k" "$T/$k.json"
  (cd "$R" && node node_modules/@remotion/cli/remotion-cli.js render src/index.ts SaludCan02Motion9x16 "$P/material/motion/$k.webm" \
     --codec=vp9 --pixel-format=yuva420p --image-format=png --props="$T/$k.json" --public-dir="$T/pub" --log=error)
  echo "  $k"
done
