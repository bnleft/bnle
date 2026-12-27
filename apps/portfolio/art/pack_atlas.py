"""Slice the generated magenta-keyed HD pixel-art sprite sheets, de-fringe edges,
quantize every sprite and seamless terrain tile onto ONE unified 2x2 shared pixel grid
(matching the Bruhs pixel-art guide: whole-multiple grid, hard edges, zero mixed pixel sizes),
and shelf-pack them into src/assets/world/atlas.webp + atlas.json.

usage: python3 art/pack_atlas.py   (from apps/portfolio/)
"""
import json
import os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

SRC = "art/sprites"
DST = "src/assets/world"
os.makedirs(DST, exist_ok=True)
GRID = 2  # Shared native pixel size in picture pixels (every sprite is exact 2x nearest-neighbor)


def chroma_clean(im: Image.Image, soft: bool = False) -> Image.Image:
    """Remove pure #FF00FF magenta background + interior holes and de-fringe border pixels."""
    arr = np.asarray(im.convert("RGB")).astype(np.float32)
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    mag_strength = np.minimum(r, b) - g

    if soft:
        is_bg = (mag_strength > 36) & (r > 110) & (b > 110) & (g < 195)
        fg = ~is_bg
        fg = nd.binary_erosion(fg, iterations=2)
        is_bg = ~fg
        edge = fg & nd.binary_dilation(is_bg, iterations=3)
        rgb = arr.copy()
        spill = edge & (mag_strength > 4)
        rgb[spill, 0] = np.minimum(rgb[spill, 0], rgb[spill, 1] + 4)
        rgb[spill, 2] = np.minimum(rgb[spill, 2], rgb[spill, 1] + 28)
        out = np.zeros((*arr.shape[:2], 4), dtype=np.uint8)
        out[..., :3] = np.clip(rgb, 0, 255).astype(np.uint8)
        out[..., 3] = np.where(fg, 255, 0).astype(np.uint8)
        return Image.fromarray(out, "RGBA")

    is_bg = (mag_strength > 58) & (r > 130) & (b > 130) & (g < 155)
    fg = ~is_bg
    edge1 = fg & nd.binary_dilation(is_bg, iterations=1)
    pink_fringe = edge1 & (mag_strength > 24) & (g < 140)
    fg &= ~pink_fringe
    is_bg = ~fg
    edge = fg & nd.binary_dilation(is_bg, iterations=2)

    out = np.zeros((*arr.shape[:2], 4), dtype=np.uint8)
    rgb = arr.copy()
    spill = edge & (mag_strength > 8)
    k = np.clip((mag_strength[spill] - 6) / 60.0, 0.0, 1.0)
    rgb[spill, 0] = rgb[spill, 0] * (1 - k * 0.85) + 28 * (k * 0.85)
    rgb[spill, 1] = rgb[spill, 1] * (1 - k * 0.45) + 32 * (k * 0.45)
    rgb[spill, 2] = rgb[spill, 2] * (1 - k * 0.80) + 50 * (k * 0.80)
    out[..., :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    out[..., 3] = np.where(fg, 255, 0).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def crop_cell(
    rgba: Image.Image,
    box: tuple[float, float, float, float],
    min_speck: int = 35,
    largest_only: bool = False,
) -> Image.Image:
    """Crop a fractional region (x0, y0, x1, y1) and trim tightly to non-transparent pixels."""
    w, h = rgba.size
    sub = rgba.crop((int(box[0] * w), int(box[1] * h), int(box[2] * w), int(box[3] * h)))
    arr = np.asarray(sub).copy()
    alpha = arr[..., 3] > 0
    if largest_only:
        # Remove thin 1-3px detached antennas/specks on distant silhouettes, then keep only the main landmass.
        alpha = nd.binary_opening(alpha, iterations=2)
    lab, n = nd.label(alpha)
    if n >= 1:
        sz = nd.sum(alpha, lab, range(n + 1))
        if largest_only:
            best = int(np.argmax(sz[1:]) + 1)
            keep = lab == best
        else:
            keep = np.isin(lab, [i for i in range(1, n + 1) if sz[i] >= min_speck])
        arr[~keep, 3] = 0
        sub = Image.fromarray(arr, "RGBA")
    bbox = sub.getbbox()
    return sub.crop(bbox) if bbox else sub


def crop_seamless_tile(im: Image.Image, box: tuple[float, float, float, float], size: int = 160) -> Image.Image:
    """Extract a clean square terrain swatch, cross-blend edges seamlessly, and quantize onto the 2x2 pixel grid."""
    w, h = im.size
    sub = im.convert("RGB").crop((int(box[0] * w), int(box[1] * h), int(box[2] * w), int(box[3] * h)))
    arr = np.asarray(sub).astype(np.float32)
    mag = (np.minimum(arr[..., 0], arr[..., 2]) - arr[..., 1]) > 40
    non_mag = ~mag
    ys = np.where(non_mag.mean(axis=1) > 0.9)[0]
    xs = np.where(non_mag.mean(axis=0) > 0.9)[0]
    pad = 8
    y0, y1 = int(ys[0]) + pad, int(ys[-1]) - pad
    x0, x1 = int(xs[0]) + pad, int(xs[-1]) - pad
    side = min(x1 - x0, y1 - y0)
    cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    sq = sub.crop((cx - side // 2, cy - side // 2, cx - side // 2 + side, cy - side // 2 + side))
    # Quantize onto the exact shared 2x2 pixel grid with a 4-way periodic toroidal blend (zero tile seams!).
    native = size // GRID
    sq_native = sq.resize((native, native), Image.LANCZOS)
    a00 = np.asarray(sq_native).astype(np.float32)
    h2 = native // 2
    a01 = np.roll(a00, h2, axis=1)
    a10 = np.roll(a00, h2, axis=0)
    a11 = np.roll(a10, h2, axis=1)
    t = np.linspace(0, 1, native, endpoint=False)
    wx = (np.sin(np.pi * t) ** 2)[None, :, None]
    wy = (np.sin(np.pi * t) ** 2)[:, None, None]
    blended = (
        wy * wx * a00
        + wy * (1.0 - wx) * a01
        + (1.0 - wy) * wx * a10
        + (1.0 - wy) * (1.0 - wx) * a11
    )
    blended = np.clip(blended, 0, 255).astype(np.uint8)
    rgba_native = Image.fromarray(
        np.dstack([blended, np.full((native, native, 1), 255, dtype=np.uint8)]),
        "RGBA",
    )
    return rgba_native.resize((native * GRID, native * GRID), Image.NEAREST)


def scale_sprite(im: Image.Image, target_w: int | None = None, target_h: int | None = None) -> Image.Image:
    """Scale sprite cleanly onto the shared 2x2 native pixel grid (exact 2x nearest-neighbor upscale)."""
    w, h = im.size
    if target_w is not None and target_h is not None:
        tw, th = target_w, target_h
    elif target_w is not None:
        tw, th = target_w, max(GRID, round(h * target_w / w))
    elif target_h is not None:
        th, tw = target_h, max(GRID, round(w * target_h / h))
    else:
        tw, th = w, h
    # Snap to whole multiples of GRID and sample at native 1x resolution, then upscale 2x with NEAREST!
    nw = max(1, round(tw / GRID))
    nh = max(1, round(th / GRID))
    arr = np.asarray(im).astype(np.float32)
    a = arr[..., 3:4] / 255.0
    pm = arr[..., :3] * a
    r_rgb = np.stack(
        [np.asarray(Image.fromarray(pm[..., c]).resize((nw, nh), Image.LANCZOS)) for c in range(3)],
        axis=-1,
    )
    r_a = np.asarray(Image.fromarray(arr[..., 3]).resize((nw, nh), Image.LANCZOS))
    mask = r_a >= 120
    safe_a = np.maximum(r_a / 255.0, 0.01)[..., None]
    rgb = np.clip(r_rgb / safe_a, 0, 255).astype(np.uint8)
    native = Image.fromarray(np.dstack([rgb, np.where(mask, 255, 0).astype(np.uint8)]), "RGBA")
    return native.resize((nw * GRID, nh * GRID), Image.NEAREST)


# Monumental architecture & props all quantized to exact 2x2 shared pixel grid (placed at 1:1 in map.ts!)
SHEETS = [
    (
        "sheet1_tech.jpg",
        False,
        [
            ("shop",   (0.05, 0.02, 0.52, 0.57), 496, None, 0.90),
            ("cubes",  (0.55, 0.08, 0.94, 0.57), 264, None, 0.88),
            ("arcade", (0.05, 0.57, 0.28, 0.98), None, 200, 0.92),
            ("pad",    (0.32, 0.62, 0.68, 0.96), 212, None, 0.88),
            ("cap",    (0.72, 0.57, 0.95, 0.98), None, 144, 0.92),
        ],
    ),
    (
        "sheet2_center.jpg",
        False,
        [
            ("mill",    (0.37, 0.02, 0.63, 0.53), None, 276, 0.92),
            ("post",    (0.73, 0.03, 0.96, 0.65), 284, 484, 0.97),
            ("house_a", (0.14, 0.52, 0.49, 0.98), 256, None, 0.90),
            ("house_b", (0.52, 0.57, 0.82, 0.98), 208, None, 0.90),
        ],
    ),
    (
        "arch.jpg",
        False,
        [
            ("arch",    (0.02, 0.04, 0.98, 0.96), 420, None, 0.88),
        ],
    ),
    (
        "sheet3_science_beach.jpg",
        False,
        [
            ("dome",    (0.03, 0.04, 0.32, 0.53), 424, None, 0.89),
            ("book",    (0.33, 0.10, 0.58, 0.48), 328, None, 0.92),
            ("letters", (0.59, 0.18, 0.98, 0.42), 760, None, 0.94),
            ("hut",     (0.07, 0.52, 0.35, 0.97), 276, None, 0.90),
            ("palm",    (0.40, 0.54, 0.62, 0.96), None, 312, 0.96),
            ("beach",   (0.688, 0.62, 0.93, 0.94), 244, None, 0.86),
        ],
    ),
    (
        "sheet4_nature.jpg",
        False,
        [
            ("tree_oak",  (0.03, 0.10, 0.29, 0.62), None, 236, 0.94),
            ("tree_pine", (0.30, 0.06, 0.48, 0.62), None, 260, 0.95),
            ("bush",      (0.49, 0.31, 0.72, 0.62), 128, None, 0.90),
            ("rock",      (0.73, 0.31, 0.97, 0.62), 136, None, 0.88),
            ("fence",     (0.03, 0.70, 0.27, 0.92), 152, None, 0.92),
            ("dock",      (0.27, 0.68, 0.50, 0.92), 224, None, 0.88),
            ("boat",      (0.50, 0.70, 0.72, 0.91), 156, None, 0.85),
        ],
    ),
    (
        "sheet6_cliffs.jpg",
        False,
        [
            ("cliff_l",    (0.02, 0.04, 0.23, 0.54), 192, None, 0.95),
            ("cliff_m1",   (0.23, 0.06, 0.50, 0.54), 252, None, 0.95),
            ("cliff_m2",   (0.50, 0.06, 0.77, 0.54), 252, None, 0.95),
            ("cliff_r",    (0.77, 0.04, 0.98, 0.54), 192, None, 0.95),
            ("sea_rock_a", (0.01, 0.56, 0.25, 0.94), 164, None, 0.86),
            ("sea_rock_b", (0.26, 0.58, 0.49, 0.94), 144, None, 0.88),
            ("sea_rock_c", (0.51, 0.62, 0.74, 0.93), 140, None, 0.85),
            ("float_root", (0.76, 0.56, 0.98, 0.96), 276, None, 0.40),
        ],
    ),
    (
        "sheet7_sky_bridges.jpg",
        True,
        [
            ("cloud_a", (0.01, 0.06, 0.33, 0.34), 344, None, 1.0),
            ("cloud_b", (0.33, 0.08, 0.56, 0.34), 256, None, 1.0),
            ("cloud_c", (0.54, 0.08, 0.695, 0.26), 168, None, 1.0),
            ("cloud_d", (0.70, 0.10, 0.99, 0.34), 360, None, 1.0),
            ("far_a",   (0.01, 0.42, 0.27, 0.60), 260, None, 1.0),
            ("far_b",   (0.28, 0.42, 0.67, 0.60), 400, None, 1.0),
            ("far_c",   (0.68, 0.42, 0.98, 0.60), 296, None, 1.0),
        ],
    ),
    (
        "sheet7_sky_bridges.jpg",
        False,
        [
            ("bridge_wood", (0.04, 0.66, 0.46, 0.96), 336, None, 0.88),
            ("bridge_rope", (0.50, 0.66, 0.97, 0.96), 276, None, 0.86),
        ],
    ),
    (
        "sheet8_foliage.jpg",
        False,
        [
            ("fg_1",    (0.01, 0.06, 0.25, 0.49), 312, None, 0.96),
            ("fg_2",    (0.26, 0.06, 0.50, 0.49), 300, None, 0.96),
            ("fg_3",    (0.51, 0.06, 0.74, 0.49), 288, None, 0.96),
            ("fg_4",    (0.75, 0.06, 0.99, 0.49), 300, None, 0.96),
            ("wall",    (0.01, 0.62, 0.25, 0.92), 176, None, 0.90),
            ("flowers", (0.25, 0.56, 0.49, 0.92), 124, None, 0.88),
            ("firepit", (0.50, 0.60, 0.75, 0.92), 124, None, 0.82),
            ("crates",  (0.76, 0.56, 0.98, 0.92), 120, None, 0.90),
        ],
    ),
]

TERRAIN_TILES = [
    ("tex_grass", (0.02, 0.02, 0.49, 0.49)),
    ("tex_hill",  (0.51, 0.02, 0.98, 0.49)),
    ("tex_sand",  (0.02, 0.51, 0.49, 0.98)),
    ("tex_road",  (0.51, 0.51, 0.98, 0.98)),
]


def main():
    sprites = {}
    terr_im = Image.open(os.path.join(SRC, "sheet5_terrain.jpg"))
    for name, box in TERRAIN_TILES:
        sp = crop_seamless_tile(terr_im, box, size=160)
        sprites[name] = (sp, 1.0)
        print(f"  {name:12s} {sp.size[0]:3d}x{sp.size[1]:3d}")

    for fname, soft, items in SHEETS:
        path = os.path.join(SRC, fname)
        clean = chroma_clean(Image.open(path), soft=soft)
        for name, box, tw, th, foot_ratio in items:
            raw = crop_cell(clean, box, largest_only=name.startswith("far_") or name == "house_b")
            sp = scale_sprite(raw, tw, th)
            sprites[name] = (sp, foot_ratio)
            print(f"  {name:12s} {sp.size[0]:3d}x{sp.size[1]:3d}")

    MAX_W = 2048
    PAD = 4
    ordered = sorted(sprites.items(), key=lambda kv: -kv[1][0].size[1])
    x, y, row_h = PAD, PAD, 0
    placements = {}
    for name, (sp, foot_ratio) in ordered:
        w, h = sp.size
        if x + w + PAD > MAX_W:
            x = PAD
            y += row_h + PAD
            row_h = 0
        # Snap foot to even grid too
        foot = round((h * foot_ratio) / GRID) * GRID
        placements[name] = (x, y, w, h, foot)
        x += w + PAD
        row_h = max(row_h, h)
    atlas_h = y + row_h + PAD
    atlas = Image.new("RGBA", (MAX_W, atlas_h), (0, 0, 0, 0))
    for name, (px, py, w, h, _) in placements.items():
        atlas.paste(sprites[name][0], (px, py))

    out_webp = os.path.join(DST, "atlas.webp")
    atlas.save(out_webp, quality=86, method=6)
    meta = {k: list(v) for k, v in placements.items()}
    with open(os.path.join(DST, "atlas.json"), "w") as f:
        json.dump(meta, f)
    print(f"Packed atlas: {MAX_W}x{atlas_h}, {os.path.getsize(out_webp)} bytes ({len(placements)} sprites)")

    prev = Image.new("RGB", (MAX_W, atlas_h), (83, 165, 223))
    prev.paste((26, 36, 78), (MAX_W // 2, 0, MAX_W, atlas_h))
    prev.paste(atlas, (0, 0), atlas)
    prev.save("/tmp/atlas-preview-v3.png")
    print("Saved /tmp/atlas-preview-v3.png")


if __name__ == "__main__":
    main()
