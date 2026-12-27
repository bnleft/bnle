"""Slice the 4 generated magenta-keyed HD pixel-art sprite sheets, de-fringe edges,
normalize sprite sizes, and shelf-pack them into src/assets/world/atlas.webp + atlas.json.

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


def chroma_clean(im: Image.Image) -> Image.Image:
    """Remove pure #FF00FF magenta background + interior holes and de-fringe border pixels."""
    arr = np.asarray(im.convert("RGB")).astype(np.float32)
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    # Magenta distance: high R & B, low G
    mag_strength = np.minimum(r, b) - g
    is_bg = (mag_strength > 58) & (r > 130) & (b > 130) & (g < 155)
    # Remove tiny 1-2px isolated noise specks in background, keep all real foreground
    fg = ~is_bg
    # Any pixel adjacent to background that still carries pink/magenta cast gets de-fringed
    edge1 = fg & nd.binary_dilation(is_bg, iterations=1)
    edge2 = fg & nd.binary_dilation(is_bg, iterations=2)
    # Remove semi-magenta fringe pixels outright if strongly pink
    pink_fringe = edge1 & (mag_strength > 24) & (g < 140)
    fg &= ~pink_fringe
    is_bg = ~fg
    edge = fg & nd.binary_dilation(is_bg, iterations=2)

    out = np.zeros((*arr.shape[:2], 4), dtype=np.uint8)
    rgb = arr.copy()
    # Clamp magenta spill on 2px perimeter so dark-indigo outlines stay crisp with zero pink halo
    spill = edge & (mag_strength > 8)
    # Pull R and B down toward dark-indigo outline (#1c2032) proportional to magenta spill
    k = np.clip((mag_strength[spill] - 6) / 60.0, 0.0, 1.0)
    rgb[spill, 0] = rgb[spill, 0] * (1 - k * 0.85) + 28 * (k * 0.85)
    rgb[spill, 1] = rgb[spill, 1] * (1 - k * 0.45) + 32 * (k * 0.45)
    rgb[spill, 2] = rgb[spill, 2] * (1 - k * 0.80) + 50 * (k * 0.80)
    out[..., :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    out[..., 3] = np.where(fg, 255, 0).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def crop_cell(rgba: Image.Image, box: tuple[float, float, float, float]) -> Image.Image:
    """Crop a fractional region (x0, y0, x1, y1) and trim tightly to non-transparent pixels."""
    w, h = rgba.size
    sub = rgba.crop((int(box[0] * w), int(box[1] * h), int(box[2] * w), int(box[3] * h)))
    arr = np.asarray(sub)
    alpha = arr[..., 3] > 0
    # Drop tiny stray specks (< 40px)
    lab, n = nd.label(alpha)
    if n > 1:
        sz = nd.sum(alpha, lab, range(n + 1))
        keep = np.isin(lab, [i for i in range(1, n + 1) if sz[i] >= 35])
        arr = arr.copy()
        arr[~keep, 3] = 0
        sub = Image.fromarray(arr, "RGBA")
    bbox = sub.getbbox()
    return sub.crop(bbox) if bbox else sub


def scale_sprite(im: Image.Image, target_w: int | None = None, target_h: int | None = None) -> Image.Image:
    w, h = im.size
    if target_w is not None and target_h is not None:
        tw, th = target_w, target_h
    elif target_w is not None:
        tw, th = target_w, max(1, round(h * target_w / w))
    elif target_h is not None:
        th, tw = target_h, max(1, round(w * target_h / h))
    else:
        return im
    # Premultiplied-alpha LANCZOS resize + crisp alpha threshold so edges stay pixel-sharp!
    arr = np.asarray(im).astype(np.float32)
    a = arr[..., 3:4] / 255.0
    pm = arr[..., :3] * a
    r_rgb = np.stack(
        [np.asarray(Image.fromarray(pm[..., c]).resize((tw, th), Image.LANCZOS)) for c in range(3)],
        axis=-1,
    )
    r_a = np.asarray(Image.fromarray(arr[..., 3]).resize((tw, th), Image.LANCZOS))
    mask = r_a >= 120
    safe_a = np.maximum(r_a / 255.0, 0.01)[..., None]
    rgb = np.clip(r_rgb / safe_a, 0, 255).astype(np.uint8)
    out = np.dstack([rgb, np.where(mask, 255, 0).astype(np.uint8)])
    return Image.fromarray(out, "RGBA")


# Sheet definitions: (filename, list of (name, (x0,y0,x1,y1), target_w, target_h, foot_ratio))
# foot_ratio = where the ground-contact foot Y sits relative to sprite height (default 0.92..1.0)
SHEETS = [
    (
        "sheet1_tech.jpg",
        [
            ("shop",   (0.05, 0.02, 0.52, 0.57), 390, None, 0.90),
            ("cubes",  (0.55, 0.08, 0.94, 0.57), 205, None, 0.88),
            ("arcade", (0.05, 0.57, 0.28, 0.98), None, 158, 0.92),
            ("pad",    (0.32, 0.62, 0.68, 0.96), 165, None, 0.88),
            ("cap",    (0.72, 0.57, 0.95, 0.98), None, 112, 0.92),
        ],
    ),
    (
        "sheet2_center.jpg",
        [
            ("arch",    (0.01, 0.03, 0.34, 0.51), 320, None, 0.92),
            ("mill",    (0.37, 0.02, 0.63, 0.53), None, 215, 0.92),
            ("post",    (0.73, 0.03, 0.96, 0.65), 242, 412, 0.97),
            ("house_a", (0.14, 0.52, 0.49, 0.98), 192, None, 0.90),
            ("house_b", (0.52, 0.57, 0.82, 0.98), 156, None, 0.90),
        ],
    ),
    (
        "sheet3_science_beach.jpg",
        [
            ("dome",    (0.03, 0.04, 0.32, 0.53), 330, None, 0.89),
            ("book",    (0.33, 0.10, 0.58, 0.48), 255, None, 0.92),
            ("letters", (0.59, 0.18, 0.98, 0.42), 620, None, 0.94),
            ("hut",     (0.07, 0.52, 0.35, 0.97), 212, None, 0.90),
            ("palm",    (0.40, 0.54, 0.62, 0.96), None, 245, 0.96),
            ("beach",   (0.67, 0.62, 0.93, 0.94), 190, None, 0.86),
        ],
    ),
    (
        "sheet4_nature.jpg",
        [
            ("tree_oak",  (0.03, 0.10, 0.29, 0.62), None, 175, 0.94),
            ("tree_pine", (0.30, 0.06, 0.48, 0.62), None, 195, 0.95),
            ("bush",      (0.49, 0.31, 0.72, 0.62), 100, None, 0.90),
            ("rock",      (0.73, 0.31, 0.97, 0.62), 112, None, 0.88),
            ("fence",     (0.03, 0.70, 0.27, 0.92), 124, None, 0.92),
            ("dock",      (0.27, 0.68, 0.50, 0.92), 172, None, 0.88),
            ("boat",      (0.50, 0.70, 0.72, 0.91), 122, None, 0.85),
            ("plant",     (0.72, 0.66, 0.97, 0.92), 296, None, 0.96),
        ],
    ),
]


def main():
    sprites = {}
    for fname, items in SHEETS:
        path = os.path.join(SRC, fname)
        clean = chroma_clean(Image.open(path))
        for name, box, tw, th, foot_ratio in items:
            raw = crop_cell(clean, box)
            sp = scale_sprite(raw, tw, th)
            sprites[name] = (sp, foot_ratio)
            print(f"  {name:10s} {sp.size[0]:3d}x{sp.size[1]:3d}")

    # Shelf-pack into a compact atlas (max width 1536)
    MAX_W = 1536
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
        placements[name] = (x, y, w, h, round(h * foot_ratio))
        x += w + PAD
        row_h = max(row_h, h)
    atlas_h = y + row_h + PAD
    atlas = Image.new("RGBA", (MAX_W, atlas_h), (0, 0, 0, 0))
    for name, (px, py, w, h, _) in placements.items():
        atlas.paste(sprites[name][0], (px, py))

    out_webp = os.path.join(DST, "atlas.webp")
    atlas.save(out_webp, quality=90, method=6)
    meta = {k: list(v) for k, v in placements.items()}
    with open(os.path.join(DST, "atlas.json"), "w") as f:
        json.dump(meta, f)
    print(f"Packed atlas: {MAX_W}x{atlas_h}, {os.path.getsize(out_webp)} bytes ({len(placements)} sprites)")

    # Save visual inspection sheet (half on sunlit sky blue, half on night indigo) to check for zero magenta fringe!
    prev = Image.new("RGB", (MAX_W, atlas_h), (83, 165, 223))
    prev.paste((26, 36, 78), (MAX_W // 2, 0, MAX_W, atlas_h))
    prev.paste(atlas, (0, 0), atlas)
    prev.save("/tmp/atlas-preview.png")
    print("Saved /tmp/atlas-preview.png")


if __name__ == "__main__":
    main()
