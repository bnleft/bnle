# World artwork

`./build.sh` turns the painted scenes in `source/` into the layers the site downloads, in `../src/assets/world/`. It needs Python 3 with Pillow, NumPy and SciPy, and takes about 10 seconds.

- `source/` holds the painted scenes. Names ending in `-d`/`-day`, `-s` or nothing, and `-n`/`-night` are day, sunset and night. `sg-*` are colour maps that say which pixels belong to which object. `fg` is the close-up plants.
- `prompts/` holds the briefs the scenes were made from, for painting more in the same style.
- `scenes.py` stitches scenes together and finds sky, clouds, water, grass and sand.
- `layers.py` cuts out the objects, fills in what was behind them, moves the windmill and the book, enlarges the signpost and the name, and gives the land its sunset and night light.
- `stills.mjs` draws the still pictures from the running engine.

The wide world runs at 1.5x of the paintings' native pixels (2976x1134) and the tall one at full 1x native resolution (756x2388) (`SCALE` in `scenes.py`, `F` in `layers.py`). More pixels make buildings bigger and crisper next to the bruhs and robots.
