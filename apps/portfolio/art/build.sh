#!/bin/sh
# Rebuild the shared modular sprite atlas in src/assets/world/ from art/sprites/.
# Needs Python 3 with Pillow and NumPy.
set -e
cd "$(dirname "$0")"
mkdir -p ../src/assets/world
python3 pack_atlas.py
limit=500000
size=$(wc -c < ../src/assets/world/atlas.webp)
echo "atlas.webp: $size bytes of $limit"
[ "$size" -le $limit ] || { echo "atlas.webp is over the limit"; exit 1; }
