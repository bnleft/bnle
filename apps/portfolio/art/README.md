# World artwork

The world uses a **Hybrid Procedural Tilemap + Modular Sprite Atlas** architecture shared across desktop (`wide`, `2976×1134`) and mobile (`tall`, `756×2388`):

- `sprites/` holds the 4 style-locked HD pixel-art sprite sheets (`sheet1_tech`, `sheet2_center`, `sheet3_science_beach`, `sheet4_nature`) on solid magenta `#FF00FF` backgrounds.
- `pack_atlas.py` chroma-keys, trims, de-fringes, scales, and shelf-packs all 24 modular sprites into a single shared `../src/assets/world/atlas.webp` (~260 KB) + `atlas.json` manifest. Run `./build.sh` to rebuild it (needs Python 3 with Pillow and NumPy).
- `../src/world/map.ts` declares the islands, cliffs, roads, bridges, and prop placements for both `wide` and `tall`.
- `../src/world/terrain.ts` bakes the HD pixel-art ocean, seafoam, cliffs, grass meadows, beaches, dirt roads, and Y-sorted bridges directly in code, and `../src/world/sky.ts` renders the procedural sky, stars, sun/moon, and clouds.
- `stills.mjs` captures the 6 static pre-paint / reduced-motion fallback images (`{wide,tall}/still-{day,sunset,night}.webp`) from the running engine.
