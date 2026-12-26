#!/bin/sh
# Rebuild every finished picture in src/assets/world/ from the painted sources.
# Needs Python 3 with Pillow, NumPy and SciPy.
set -e
cd "$(dirname "$0")"
mkdir -p .build ../src/assets/world
python3 scenes.py wide & wide=$!
python3 scenes.py tall & tall=$!
wait $wide; wait $tall
python3 layers.py wide & wide=$!
python3 layers.py tall & tall=$!
wait $wide; wait $tall
limit=700000
for world in wide tall; do
	size=$(cat ../src/assets/world/$world/[!s]*.webp ../src/assets/world/$world/sky-*.webp ../src/assets/world/$world/*.png ../src/assets/world/plants.webp | wc -c)
	echo "$world: $size bytes of $limit"
	[ "$size" -le $limit ] || { echo "$world is over the limit"; exit 1; }
done
