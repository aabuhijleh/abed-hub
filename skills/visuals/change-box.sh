#!/usr/bin/env bash
# Usage: change-box.sh <before.png> <after.png>
# Prints one line per region that differs between two screenshots of the same viewport:
#   x y w h  x% y% w% h%
# Exit 0: regions printed. Exit 1: the shots match. Exit 2: bad input.
# Exit 3: over 10% of the pixels differ, so the scroll or state differs beyond the change.
set -euo pipefail

command -v magick >/dev/null || {
  echo "change-box.sh needs ImageMagick 7 (the magick command): brew install imagemagick, or the ImageMagick 7 AppImage on Linux" >&2
  exit 2
}

before=${1:?usage: change-box.sh <before.png> <after.png>}
after=${2:?usage: change-box.sh <before.png> <after.png>}
for file in "$before" "$after"; do
  [[ -f $file ]] || { echo "no such file: $file" >&2; exit 2; }
done

size_before=$(magick identify -format '%w %h' "$before")
size_after=$(magick identify -format '%w %h' "$after")
if [[ $size_before != "$size_after" ]]; then
  echo "the shots differ in size ($size_before vs $size_after): shoot both with the same viewport" >&2
  exit 2
fi
read -r width height <<<"$size_before"

mask=$(mktemp "${TMPDIR:-/tmp}/change-box.XXXXXX")
trap 'rm -f "$mask"' EXIT
magick "$before" "$after" -background white -alpha remove -alpha off -compose difference -composite \
  -colorspace gray -threshold 8% "png:$mask"
changed=$(magick "png:$mask" -format '%[fx:round(mean*1000)]' info:)

regions=$(
  magick "png:$mask" -morphology Dilate Square:12 \
    -define connected-components:verbose=true \
    -define connected-components:area-threshold=200 \
    -connected-components 8 null: 2>&1 |
    awk '/gray\(255\)|white/ { print $2 }'
)

if [[ -z $regions ]]; then
  echo "the shots match: nothing changed between before and after" >&2
  exit 1
fi

count=0 x0=$width y0=$height x1=0 y1=0
while IFS= read -r box; do
  [[ $box =~ ^([0-9]+)x([0-9]+)\+([0-9]+)\+([0-9]+)$ ]] || continue
  w=${BASH_REMATCH[1]} h=${BASH_REMATCH[2]} x=${BASH_REMATCH[3]} y=${BASH_REMATCH[4]}
  count=$((count + 1))
  ((x < x0)) && x0=$x
  ((y < y0)) && y0=$y
  ((x + w > x1)) && x1=$((x + w))
  ((y + h > y1)) && y1=$((y + h))
  awk -v x="$x" -v y="$y" -v w="$w" -v h="$h" -v W="$width" -v H="$height" \
    'BEGIN { printf "%d %d %d %d  %.1f%% %.1f%% %.1f%% %.1f%%\n", x, y, w, h, 100*x/W, 100*y/H, 100*w/W, 100*h/H }'
done <<<"$regions"

if ((count > 1)); then
  echo "all $count regions fit in: $x0 $y0 $((x1 - x0)) $((y1 - y0))" >&2
fi
if ((count > 8)); then
  echo "$count separate regions: the change moved other content (a column widened, a row shifted). Prove the move or crop to the cause." >&2
fi

if ((changed > 100)); then
  echo "$((changed / 10))% of the pixels differ: scroll, selection, hover or data differ between before and after. Match them and shoot again, or crop to the region and name the move." >&2
  exit 3
fi
