import type { ProjectId } from "@/data/links";
import type { Art } from "./art";
import { type Brush, type Surface, surface } from "./brush";
import type { Light } from "./clock";
import type { Depth } from "./depth";
import type { Layout } from "./layout";
import { type Blob, type Bridge, type Island, worldMaps } from "./map";
import { random } from "./scene";

/** What a pixel is made of, generated directly from the declarative island map. */
const AIR = 0;
const WATER = 2;
const GRASS = 3;
const SOLID = 4;
const SAND = 5;

export type Thing = {
	name: string;
	landmark?: ProjectId;
	/** Depth sort line in world units (2 * picture y). */
	foot: number;
	x: number;
	y: number;
	width: number;
	height: number;
	surface: Surface;
	/** Original daytime RGBA pixels, used to repair dug holes. */
	original: Uint32Array;
	/** Live RGBA pixels (reflects dug holes). */
	image: ImageData;
	colors: Uint32Array;
	changed: boolean;
};

type Crumb = {
	thing: Thing | undefined;
	pixelIndex: number;
	homeX: number;
	homeY: number;
	foot: number;
	x: number;
	y: number;
	speedX: number;
	speedY: number;
	floor: number;
	state: "flying" | "lying" | "sunk" | "returning";
	progress: number;
	fromX: number;
	fromY: number;
	color: string;
};

type Ripple = {
	x: number;
	y: number;
	radius: number;
	maxRadius: number;
	strength: number;
};

type Window = { top: number; bottom: number; left: number; right: number };

const MOST_CRUMBS = 2400;
const smooth = (part: number) => part * part * (3 - 2 * part);
const pack = (r: number, g: number, b: number, a = 255) =>
	((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
const css = (c: number) =>
	`rgb(${c & 255} ${(c >> 8) & 255} ${(c >> 16) & 255})`;

/** Fast deterministic 2D hash in [0, 1). */
function hash2(x: number, y: number) {
	let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
	n = Math.imul(n ^ (n >>> 13), 1274126177);
	return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Smooth 2D value noise in [0, 1]. */
function noise2(x: number, y: number) {
	const [ix, iy] = [Math.floor(x), Math.floor(y)];
	const [fx, fy] = [smooth(x - ix), smooth(y - iy)];
	const a = hash2(ix, iy);
	const b = hash2(ix + 1, iy);
	const c = hash2(ix, iy + 1);
	const d = hash2(ix + 1, iy + 1);
	return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** 4x4 Bayer ordered dither threshold in [0, 1). */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x: number, y: number) => BAYER[((y & 3) << 2) | (x & 3)] / 16;

/** Smooth polynomial minimum for organic metaball-style island coastlines. */
function smin(a: number, b: number, k: number) {
	const h = Math.max(k - Math.abs(a - b), 0) / k;
	return Math.min(a, b) - h * h * k * 0.25;
}

/** Signed distance to a single ellipse (negative inside, ~pixels outside). */
function ellipseSdf(x: number, y: number, [cx, cy, rx, ry]: Blob) {
	const dx = (x - cx) / rx;
	const dy = (y - cy) / ry;
	const d = Math.hypot(dx, dy);
	return (d - 1) * Math.min(rx, ry);
}

/** Smooth-union SDF of an island's lobes with subtle organic coastline perturbation. */
function islandSdf(island: Island, x: number, y: number) {
	let d = Number.POSITIVE_INFINITY;
	for (const blob of island.blobs) d = smin(d, ellipseSdf(x, y, blob), 26);
	const wobble =
		(noise2(x * 0.022, y * 0.022) - 0.5) * 16 +
		(noise2(x * 0.065, y * 0.065) - 0.5) * 6;
	return d + wobble;
}

/** Distance from point (x, y) to segment a-b. */
function segmentDist(
	x: number,
	y: number,
	ax: number,
	ay: number,
	bx: number,
	by: number,
) {
	const [dx, dy] = [bx - ax, by - ay];
	const len2 = dx * dx + dy * dy || 1;
	const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2));
	return { dist: Math.hypot(x - (ax + dx * t), y - (ay + dy * t)), t };
}

/** Warm-palette pixel colors matching our 24 atlas sprites. */
const C = {
	outline: pack(28, 32, 50),
	seaDeep: [40, 122, 184] as const,
	seaMid: [54, 156, 204] as const,
	seaShallow: [96, 200, 214] as const,
	foamBright: pack(236, 251, 255),
	foamMid: pack(162, 230, 240),
	grassSun: pack(144, 206, 92),
	grassHi: pack(112, 182, 76),
	grassMid: pack(84, 152, 62),
	grassShade: pack(60, 118, 50),
	grassLip: pack(45, 92, 42),
	cliffHi: pack(176, 138, 108),
	cliffMid: pack(138, 102, 82),
	cliffShade: pack(98, 70, 64),
	cliffDark: pack(64, 46, 52),
	sandHi: pack(246, 224, 166),
	sandMid: pack(232, 202, 136),
	sandWet: pack(202, 164, 104),
	pathHi: pack(232, 198, 142),
	pathMid: pack(210, 168, 112),
	pathEdge: pack(172, 132, 84),
};

export type Terrain = ReturnType<typeof createTerrain>;

/**
 * Modular HD Pixel-Art Terrain & Y-Sorted Prop Manager.
 * Bakes the declarative island map once at startup, animates ocean shimmer & ripples,
 * and manages interactive digging/repair across ground and modular atlas props.
 */
export function createTerrain(art: Art, layout: Layout, depth: Depth) {
	const map = worldMaps[layout.kind];
	const width = layout.width / 2;
	const height = layout.height / 2;
	const horizon = layout.horizon / 2;
	const groundSize = width * height;

	const material = new Uint8Array(groundSize);
	const groundSurface = surface(width, height);
	const groundImage = groundSurface.createImageData(width, height);
	const groundColors = new Uint32Array(groundImage.data.buffer);
	const groundBase = new Uint32Array(groundSize);
	const missingGround = new Uint8Array(groundSize);

	// ---- 1. Bake seamless HD pixel-art ocean, islands, sculpted cliffs, beaches, and roads

	// Precompute per-island bounding boxes so rasterization only touches nearby pixels (~30 ms!).
	const islandBounds = map.islands.map((island) => {
		let [minX, minY, maxX, maxY] = [width, height, 0, 0];
		for (const [cx, cy, rx, ry] of island.blobs) {
			minX = Math.min(minX, cx - rx - 40);
			maxX = Math.max(maxX, cx + rx + 40);
			minY = Math.min(minY, cy - ry - 40);
			maxY = Math.max(maxY, cy + ry + island.cliff + 45);
		}
		return {
			island,
			minX: Math.max(0, Math.floor(minX)),
			maxX: Math.min(width - 1, Math.ceil(maxX)),
			minY: Math.max(horizon, Math.floor(minY)),
			maxY: Math.min(height - 1, Math.ceil(maxY)),
		};
	});

	// Fill ocean below horizon with Bayer-dithered azure-to-cerulean depth gradient
	for (let y = horizon; y < height; y++) {
		const t = (y - horizon) / Math.max(1, height - horizon);
		const row = y * width;
		for (let x = 0; x < width; x++) {
			const wave = Math.sin(x * 0.015 + y * 0.08) * 0.04;
			const mix = Math.max(
				0,
				Math.min(1, t * 0.85 + wave + (bayer(x, y) - 0.5) * 0.06),
			);
			const r = Math.round(C.seaDeep[0] + (C.seaMid[0] - C.seaDeep[0]) * mix);
			const g = Math.round(C.seaDeep[1] + (C.seaMid[1] - C.seaDeep[1]) * mix);
			const b = Math.round(C.seaDeep[2] + (C.seaMid[2] - C.seaDeep[2]) * mix);
			groundBase[row + x] = pack(r, g, b);
			material[row + x] = WATER;
		}
	}

	// Track shoreline foam spots for live animation
	const foamSpots: { x: number; y: number; phase: number }[] = [];

	// Paint each island back-to-front
	for (const { island, minX, maxX, minY, maxY } of islandBounds) {
		const { cliff, style, hills = [] } = island;
		// For each column x, track bottom-most top-surface row so we can sculpt cliffs & seafoam below it
		const topRim = new Int16Array(maxX - minX + 1).fill(-1);
		const topStart = new Int16Array(maxX - minX + 1).fill(height);

		// First pass: evaluate top surface mask
		const bw = maxX - minX + 1;
		const bh = maxY - minY + 1;
		const sdfGrid = new Float32Array(bw * bh);
		for (let y = minY; y <= maxY; y++) {
			const gy = (y - minY) * bw;
			for (let x = minX; x <= maxX; x++) {
				const d = islandSdf(island, x, y);
				sdfGrid[gy + (x - minX)] = d;
				if (d <= 0) {
					if (y < topStart[x - minX]) topStart[x - minX] = y;
					if (y > topRim[x - minX]) topRim[x - minX] = y;
				}
			}
		}

		// Coastal shallows + animated white seafoam halo around cliff base / beach edge
		for (let y = minY; y <= maxY; y++) {
			const row = y * width;
			for (let x = minX; x <= maxX; x++) {
				const colIdx = x - minX;
				const baseRow = topRim[colIdx];
				const dTop = sdfGrid[(y - minY) * bw + colIdx];
				if (dTop <= 0) continue;
				// Effective distance to the island's footprint (either top shoreline or cliff foot)
				let distWater = dTop;
				if (cliff > 0 && baseRow >= 0 && y > baseRow) {
					const footY = baseRow + cliff;
					if (style === "floating") {
						// Floating sky-island casts an oval shadow on the turquoise sea below it!
						const [fcx, fcy, frx] = island.blobs[0];
						const sd = Math.hypot(
							(x - fcx) / (frx * 0.78),
							(y - (fcy + cliff + 42)) / 24,
						);
						if (sd < 1 && material[row + x] === WATER) {
							const cur = groundBase[row + x];
							const k = sd < 0.72 ? 0.68 : 0.82;
							groundBase[row + x] = pack(
								Math.round((cur & 255) * k),
								Math.round(((cur >> 8) & 255) * k),
								Math.round(((cur >> 16) & 255) * (k + 0.06)),
							);
						}
						continue;
					}
					if (y > footY) distWater = Math.min(distWater, y - footY);
					else continue;
				}
				if (material[row + x] !== WATER) continue;
				if (distWater < 34) {
					const sh = 1 - distWater / 34;
					const dit = sh + (bayer(x, y) - 0.5) * 0.14;
					if (distWater < 5.5 + Math.sin(x * 0.14) * 1.5) {
						groundBase[row + x] = distWater < 2.8 ? C.foamBright : C.foamMid;
						if ((x & 7) === 0 && distWater < 3.5)
							foamSpots.push({ x, y, phase: hash2(x, y) * 6.28 });
					} else if (dit > 0.35) {
						const cur = groundBase[row + x];
						const k = Math.min(0.75, sh * 0.9);
						groundBase[row + x] = pack(
							Math.round((cur & 255) * (1 - k) + C.seaShallow[0] * k),
							Math.round(((cur >> 8) & 255) * (1 - k) + C.seaShallow[1] * k),
							Math.round(((cur >> 16) & 255) * (1 - k) + C.seaShallow[2] * k),
						);
					}
				}
			}
		}

		// Sculpted rock cliff face below southern rim
		if (cliff > 0) {
			for (let x = minX; x <= maxX; x++) {
				const rim = topRim[x - minX];
				if (rim < 0) continue;
				const topS = topStart[x - minX];
				const span = Math.max(1, rim - topS);
				// Subtle tapered cliff height near left/right island tips
				const edgeFade = Math.min(1, span / 32);
				const colH = Math.round(
					cliff *
						(style === "floating"
							? 0.5 + 0.5 * edgeFade
							: 0.72 + 0.28 * edgeFade) *
						(0.92 + noise2(x * 0.08, rim * 0.05) * 0.16),
				);
				if (colH < 4) continue;
				const facet = Math.floor((x + (noise2(x * 0.06, 3.1) - 0.5) * 10) / 14);
				const facetTone = hash2(facet, minY);
				const drape = 4 + Math.round(noise2(x * 0.18, rim * 0.1) * 7);
				for (let dy = 1; dy <= colH; dy++) {
					const y = rim + dy;
					if (y >= height) break;
					// Floating island tapers inward toward a rocky spire underneath
					if (style === "floating") {
						const [fcx, , frx] = island.blobs[0];
						const maxOff = frx * (1 - (dy / colH) ** 1.35) * 1.04;
						if (Math.abs(x - fcx) > maxOff) continue;
					}
					const i = y * width + x;
					const prog = dy / colH;
					const atBottom = dy >= colH - 2;
					const crack =
						Math.abs(((x + Math.round(Math.sin(y * 0.12) * 2)) % 14) - 0) <= 0;
					const strata =
						(y + Math.round(noise2(x * 0.05, y * 0.05) * 5)) % 16 === 0;
					if (atBottom) {
						groundBase[i] = C.outline;
					} else if (dy <= drape) {
						// Draped overhanging emerald grass lip!
						groundBase[i] =
							dy === drape
								? C.outline
								: dy > drape - 2
									? C.grassLip
									: C.grassShade;
					} else if (crack || strata) {
						groundBase[i] = C.cliffDark;
					} else {
						const lit = facetTone - prog * 0.35 + (bayer(x, y) - 0.5) * 0.16;
						groundBase[i] =
							lit > 0.6
								? C.cliffHi
								: lit > 0.32
									? C.cliffMid
									: lit > 0.1
										? C.cliffShade
										: C.cliffDark;
					}
					material[i] = SOLID;
				}
			}
		}

		// Walkable island top surface (lush 4-tone dithered grass OR golden beach sand)
		for (let y = minY; y <= maxY; y++) {
			const row = y * width;
			const gy = (y - minY) * bw;
			for (let x = minX; x <= maxX; x++) {
				const d = sdfGrid[gy + (x - minX)];
				if (d > 0) continue;
				const i = row + x;
				if (style === "beach") {
					const shore = -d;
					const dit = shore + (bayer(x, y) - 0.5) * 6;
					groundBase[i] =
						dit < 10 ? C.sandWet : dit < 28 ? C.sandMid : C.sandHi;
					material[i] = SAND;
					continue;
				}
				// Exact 2px dark-indigo outline on northern/side coastline (neighbor check avoids SDF saddle blotches)
				const rim = topRim[x - minX];
				const lx = x - minX;
				const ly = y - minY;
				const nearCoast =
					(ly >= 2 && sdfGrid[(ly - 2) * bw + lx] > 0) ||
					(lx >= 2 && sdfGrid[ly * bw + lx - 2] > 0) ||
					(lx + 2 < bw && sdfGrid[ly * bw + lx + 2] > 0);
				if (nearCoast && y < rim - 2) {
					groundBase[i] = C.outline;
					material[i] = SOLID;
					continue;
				}
				// Multi-tone sunlit meadow with elevated hill highlights + subtle Bayer dither
				let elev = noise2(x * 0.025, y * 0.025) * 0.45 + 0.25;
				for (const hill of hills) {
					const hd = ellipseSdf(x, y, hill);
					if (hd < 24) elev += Math.max(0, 1 - Math.max(0, hd) / 24) * 0.42;
				}
				const southShade = Math.max(0, 1 - Math.max(0, rim - y) / 14) * 0.25;
				const val = elev - southShade + (bayer(x, y) - 0.5) * 0.14;
				groundBase[i] =
					val > 0.72
						? C.grassSun
						: val > 0.48
							? C.grassHi
							: val > 0.28
								? C.grassMid
								: C.grassShade;
				material[i] = GRASS;
			}
		}
	}

	// ---- 2. Paint organic winding sandy-dirt roads strictly onto walkable grass

	for (const road of map.roads) {
		for (let s = 0; s < road.length - 1; s++) {
			const [ax, ay, aw] = road[s];
			const [bx, by, bw] = road[s + 1];
			const pad = Math.max(aw, bw) + 8;
			const minX = Math.max(0, Math.floor(Math.min(ax, bx) - pad));
			const maxX = Math.min(width - 1, Math.ceil(Math.max(ax, bx) + pad));
			const minY = Math.max(horizon, Math.floor(Math.min(ay, by) - pad));
			const maxY = Math.min(height - 1, Math.ceil(Math.max(ay, by) + pad));
			for (let y = minY; y <= maxY; y++) {
				const row = y * width;
				for (let x = minX; x <= maxX; x++) {
					if (material[row + x] !== GRASS) continue;
					const { dist, t } = segmentDist(x, y, ax, ay, bx, by);
					const halfW = aw + (bw - aw) * t;
					const edgeNoise = (noise2(x * 0.11, y * 0.11) - 0.5) * 5;
					const dd = dist + edgeNoise;
					if (dd > halfW) continue;
					const ratio = dd / halfW + (bayer(x, y) - 0.5) * 0.16;
					groundBase[row + x] =
						ratio < 0.45 ? C.pathHi : ratio < 0.82 ? C.pathMid : C.pathEdge;
				}
			}
		}
	}

	// Scatter crisp pixel grass tufts & tiny wildflowers on grass meadows
	for (let y = horizon + 6; y < height - 6; y += 9) {
		for (let x = 6; x < width - 6; x += 11) {
			const h = hash2(x, y);
			const i = y * width + x;
			if (material[i] !== GRASS) continue;
			// Skip dirt roads (already painted warm tan)
			const col = groundBase[i];
			if ((col & 255) > ((col >> 8) & 255)) continue;
			if (h > 0.88) {
				// Crisp 3-blade grass tuft
				groundBase[i] = C.grassLip;
				groundBase[i - width] = C.grassShade;
				groundBase[i + 2] = C.grassLip;
				groundBase[i + 2 - width] = C.grassSun;
				groundBase[i + 4] = C.grassShade;
			} else if (h < 0.035) {
				// Tiny 2x2 cozy wildflower
				const petal =
					h < 0.012
						? pack(255, 250, 226)
						: h < 0.024
							? pack(250, 218, 94)
							: pack(246, 152, 178);
				groundBase[i] = petal;
				groundBase[i + 1] = petal;
				groundBase[i - width] = petal;
			}
		}
	}

	// Commit baked terrain pixels onto groundSurface
	groundColors.set(groundBase);
	groundSurface.putImageData(groundImage, 0, 0);

	// ---- 3. Paint soft contact shadows under modular props + build Y-sorted Thing list

	const things: Thing[] = [];
	const pushThing = (
		name: string,
		x: number,
		y: number,
		w: number,
		h: number,
		foot: number,
		drawTo: (ctx: Surface) => void,
		landmark?: ProjectId,
	) => {
		const own = surface(w, h);
		drawTo(own);
		const image = own.getImageData(0, 0, w, h);
		const colors = new Uint32Array(image.data.buffer);
		things.push({
			name,
			landmark,
			foot,
			x,
			y,
			width: w,
			height: h,
			surface: own,
			original: new Uint32Array(colors),
			image,
			colors,
			changed: false,
		});
	};

	// Modular Bridges: draw deck + back rail onto groundSurface, and push front rail as a Y-sorted Thing!
	for (let bi = 0; bi < map.bridges.length; bi++) {
		const bridge: Bridge = map.bridges[bi];
		const [ax, ay] = bridge.from;
		const [bx, by] = bridge.to;
		const span = Math.hypot(bx - ax, by - ay);
		const steps = Math.max(8, Math.round(span / 12));
		const sag = bridge.sag ?? 0;
		const half = bridge.deckHalf;
		const at = (t: number) => ({
			x: ax + (bx - ax) * t,
			y: ay + (by - ay) * t + Math.sin(t * Math.PI) * sag,
		});

		// Back railing + wooden deck planks on groundSurface
		const g = groundSurface;
		// Back posts & rail
		const postCount = bridge.kind === "rope" ? 2 : 5;
		const postPts = Array.from({ length: postCount }, (_, i) =>
			at(i / (postCount - 1)),
		);
		for (const p of postPts) {
			const px = Math.round(p.x);
			const py = Math.round(p.y - half);
			g.fillStyle = "#1c2032";
			g.fillRect(px - 6, py - 30, 12, 34);
			g.fillStyle = "#8a5634";
			g.fillRect(px - 4, py - 28, 8, 30);
			g.fillStyle = "#b87b4a";
			g.fillRect(px - 4, py - 28, 3, 28);
		}
		// Back rail/rope connecting back posts
		for (let i = 0; i <= steps * 4; i++) {
			const t = i / (steps * 4);
			const p = at(t);
			const drop = bridge.kind === "rope" ? Math.sin(t * Math.PI) * 10 : 0;
			g.fillStyle = "#1c2032";
			g.fillRect(
				Math.round(p.x) - 1,
				Math.round(p.y - half - 22 + drop) - 2,
				3,
				7,
			);
			g.fillStyle = bridge.kind === "rope" ? "#d6b482" : "#b87b4a";
			g.fillRect(Math.round(p.x) - 1, Math.round(p.y - half - 22 + drop), 3, 3);
		}
		// Bridge deck planks
		for (let i = 0; i <= steps; i++) {
			const t = i / steps;
			const p = at(t);
			const px = Math.round(p.x);
			const py = Math.round(p.y);
			g.fillStyle = "#1c2032";
			g.fillRect(px - 7, py - half - 2, 14, half * 2 + 6);
			g.fillStyle = i % 2 ? "#b57845" : "#c78952";
			g.fillRect(px - 5, py - half, 10, half * 2);
			g.fillStyle = "#dba066";
			g.fillRect(px - 5, py - half, 10, 3);
			g.fillStyle = "#7a492a";
			g.fillRect(px - 5, py + half - 4, 10, 6);
			// Mark bridge deck walkable SOLID so characters don't splash into water
			for (let ry = py - half; ry <= py + half; ry++) {
				if (ry < horizon || ry >= height) continue;
				for (let rx = px - 6; rx <= px + 6; rx++) {
					if (rx >= 0 && rx < width) material[ry * width + rx] = SOLID;
				}
			}
		}

		// Front railing & front posts as an independent Y-sorted foreground Thing!
		const minX = Math.max(0, Math.floor(Math.min(ax, bx) - 18));
		const maxX = Math.min(width - 1, Math.ceil(Math.max(ax, bx) + 18));
		const minY = Math.max(0, Math.floor(Math.min(ay, by) - 28));
		const maxY = Math.min(
			height - 1,
			Math.ceil(Math.max(ay, by) + sag + half + 22),
		);
		const fw = maxX - minX + 1;
		const fh = maxY - minY + 1;
		const frontFoot = (Math.max(ay, by) + sag + half + 6) * 2;
		pushThing(`bridgeRail_${bi}`, minX, minY, fw, fh, frontFoot, (ctx) => {
			// Front handrail / sagging braided rope
			for (let i = 0; i <= steps * 4; i++) {
				const t = i / (steps * 4);
				const p = at(t);
				const drop = bridge.kind === "rope" ? Math.sin(t * Math.PI) * 12 : 0;
				const rx = Math.round(p.x - minX);
				const ry = Math.round(p.y + half - 22 + drop - minY);
				ctx.fillStyle = "#1c2032";
				ctx.fillRect(rx - 1, ry - 2, 3, 7);
				ctx.fillStyle = bridge.kind === "rope" ? "#dfc08c" : "#c78952";
				ctx.fillRect(rx - 1, ry, 3, 3);
				if (bridge.kind === "wood") {
					// Lower wooden curb beam
					const cy = Math.round(p.y + half - 2 - minY);
					ctx.fillStyle = "#1c2032";
					ctx.fillRect(rx - 1, cy - 2, 3, 7);
					ctx.fillStyle = "#8a5634";
					ctx.fillRect(rx - 1, cy, 3, 4);
				}
			}
			// Front wooden posts
			for (const p of postPts) {
				const px = Math.round(p.x - minX);
				const py = Math.round(p.y + half - minY);
				ctx.fillStyle = "#1c2032";
				ctx.fillRect(px - 6, py - 28, 12, 36);
				ctx.fillStyle = "#915b36";
				ctx.fillRect(px - 4, py - 26, 8, 32);
				ctx.fillStyle = "#c78b54";
				ctx.fillRect(px - 4, py - 26, 3, 30);
				ctx.fillStyle = "#e6b37a";
				ctx.fillRect(px - 4, py - 26, 8, 3);
			}
		});
	}

	// Sync groundBase & groundColors after bridges + soft contact shadows under props
	for (const prop of map.props) {
		const [sx, sy, sw, sh, sfoot] = art.sprites[prop.sprite];
		const scale = prop.scale ?? 1;
		const [cropX, cropW] = prop.crop ?? [0, sw];
		const dw = Math.max(1, Math.round(cropW * scale));
		const dh = Math.max(1, Math.round(sh * scale));
		const dfoot = Math.round(sfoot * scale);
		const left = Math.round(prop.x - dw / 2);
		const top = Math.round(prop.y - dfoot);

		// Soft contact shadow directly on the baked ground so props feel grounded
		if (prop.sprite !== "boat" && prop.sprite !== "dock") {
			groundSurface.save();
			groundSurface.fillStyle = "rgba(20, 26, 60, 0.22)";
			groundSurface.beginPath();
			groundSurface.ellipse(
				prop.x,
				prop.y + 4,
				dw * 0.42,
				Math.max(6, Math.min(20, dh * 0.08)),
				0,
				0,
				Math.PI * 2,
			);
			groundSurface.fill();
			groundSurface.restore();
		}

		pushThing(
			prop.id,
			left,
			top,
			dw,
			dh,
			(prop.foot ?? prop.y) * 2,
			(ctx) => {
				ctx.imageSmoothingEnabled = false;
				if (prop.flip) {
					ctx.translate(dw, 0);
					ctx.scale(-1, 1);
				}
				ctx.drawImage(art.atlas, sx + cropX, sy, cropW, sh, 0, 0, dw, dh);
			},
			prop.landmark,
		);
	}
	// Refresh groundBase after bridge + contact-shadow painting
	const bakedFinal = groundSurface.getImageData(0, 0, width, height);
	groundColors.set(new Uint32Array(bakedFinal.data.buffer));
	groundBase.set(groundColors);
	things.sort((a, b) => a.foot - b.foot);

	// Collect water & grass lists for fast random splash / firefly lookup
	const waterSample: number[] = [];
	const grassSample: number[] = [];
	for (let y = horizon + 4; y < height - 4; y += 4) {
		for (let x = 4; x < width - 4; x += 4) {
			const i = y * width + x;
			if (material[i] === WATER) waterSample.push(i);
			else if (material[i] === GRASS) grassSample.push(i);
		}
	}
	const grass = Int32Array.from(grassSample);

	// ---- 4. Fast live water shimmer, interactive ripples & digging/repair

	const ripples: Ripple[] = [];
	const crumbs: Crumb[] = [];
	let crater: { x: number; y: number } | null = null;
	let quiet = 0;
	let groundDirty = false;
	let currentMix: Record<Light, number> = { day: 1, sunset: 0, night: 0 };

	function relight(mix: Record<Light, number>) {
		currentMix = { ...mix };
	}

	const objectAt = (name: string) =>
		things.find((thing) => thing.name === name);
	const footOf = (name: string) => objectAt(name)?.foot ?? 0;

	const isWater = (x: number, y: number) =>
		x >= 0 &&
		x < width &&
		y >= 0 &&
		y < height &&
		material[Math.floor(y) * width + Math.floor(x)] === WATER;

	function someWater(top: number, bottom: number) {
		for (let tries = 0; tries < 24; tries++) {
			const i = waterSample[Math.floor(random(0, waterSample.length))];
			if (i === undefined) return undefined;
			const y = Math.floor(i / width);
			if (y >= top && y < bottom) return { x: i % width, y };
		}
		return undefined;
	}

	function ripple(x: number, y: number, push: number, radius = 6) {
		if (!isWater(x, y)) return;
		if (ripples.length > 48) ripples.shift();
		ripples.push({
			x,
			y,
			radius: Math.max(2, radius * 0.6),
			maxRadius: Math.max(18, radius * 5 + push * 5),
			strength: Math.min(8, Math.abs(push) * 1.4 + 1.5),
		});
	}

	function flow(
		secondsOrTime: number,
		window: Window,
		_pointer: { x: number; y: number; over: boolean },
		_camera: number,
	) {
		// Advance active ripples smoothly (decay out-of-sight ripples cleanly too)
		for (let i = ripples.length - 1; i >= 0; i--) {
			const rp = ripples[i];
			rp.radius += 1.4;
			rp.strength *= 0.94;
			const outOfView =
				rp.x < window.left - 20 ||
				rp.x > window.right + 20 ||
				rp.y < window.top - 20 ||
				rp.y > window.bottom + 20;
			if (outOfView) rp.strength *= 0.85;
			if (rp.radius >= rp.maxRadius || rp.strength < 0.12) ripples.splice(i, 1);
		}
		void secondsOrTime;
	}

	/** Draw crisp animated ocean shimmer, bobbing shoreline foam, and interactive pixel ripples. */
	function drawWaterEffects(
		target: Surface,
		time: number,
		{ top, bottom, left, right }: Window,
		camera: number,
	) {
		const night = currentMix.night;
		const sunset = currentMix.sunset;
		const glint =
			night > 0.5
				? "rgba(180, 212, 255, 0.36)"
				: sunset > 0.4
					? "rgba(255, 216, 152, 0.45)"
					: "rgba(232, 252, 255, 0.42)";
		// Gentle horizontal pixel ocean sparkles
		target.fillStyle = glint;
		const startRow = Math.max(horizon + 8, top);
		for (let y = Math.ceil(startRow / 26) * 26; y < bottom; y += 26) {
			const slide = depth.shift(y * 2, camera);
			for (let x = Math.floor(left / 56) * 56; x < right; x += 56) {
				const h = hash2(x, y);
				const px = Math.round(
					x + h * 36 + Math.sin(time * 1.4 + y * 0.05 + h * 6) * 8,
				);
				if (px < 4 || px >= width - 14 || material[y * width + px] !== WATER)
					continue;
				const shimmer = Math.sin(time * 2.2 + h * 18);
				if (shimmer < 0.15) continue;
				const len = Math.round(6 + shimmer * 12);
				target.fillRect(px + slide, y, len, 2);
			}
		}
		// Bobbing white shoreline foam flecks
		target.fillStyle =
			night > 0.5 ? "rgba(170, 206, 255, 0.55)" : "rgba(240, 252, 255, 0.72)";
		for (let i = 0; i < foamSpots.length; i++) {
			const f = foamSpots[i];
			if (f.y < top || f.y >= bottom || f.x < left || f.x >= right) continue;
			const bob = Math.sin(time * 2.4 + f.phase);
			if (bob < 0) continue;
			const slide = depth.shift(f.y * 2, camera);
			target.fillRect(
				f.x + slide - 3,
				Math.round(f.y + bob * 1.6),
				6 + Math.round(bob * 4),
				2,
			);
		}
		// Expanding crisp pixel ripple rings
		for (const rp of ripples) {
			if (rp.y < top - 40 || rp.y > bottom + 40) continue;
			const slide = depth.shift(rp.y * 2, camera);
			const alpha = Math.min(0.8, rp.strength * 0.22);
			target.fillStyle = `rgba(232, 252, 255, ${alpha.toFixed(2)})`;
			const rx = rp.radius;
			const ry = rp.radius * 0.42;
			const dots = Math.max(12, Math.round(rx * 1.4));
			for (let d = 0; d < dots; d++) {
				const a = (d / dots) * Math.PI * 2;
				const px = Math.round(rp.x + Math.cos(a) * rx);
				const py = Math.round(rp.y + Math.sin(a) * ry);
				if (isWater(px, py)) target.fillRect(px + slide, py, 2, 2);
			}
		}
	}

	/** What is under a spot on screen, nearest thing first. */
	function under(
		x: number,
		y: number,
		camera: number,
	): { index: number; thing?: Thing } {
		const [column, row] = [Math.floor(x), Math.floor(y)];
		for (let n = things.length - 1; n >= 0; n--) {
			const thing = things[n];
			const left = column - depth.shift(thing.foot, camera) - thing.x;
			const top = row - thing.y;
			if (left < 0 || left >= thing.width || top < 0 || top >= thing.height)
				continue;
			const local = top * thing.width + left;
			if (thing.original[local] >>> 24 > 128) return { index: local, thing };
		}
		const left = Math.max(
			0,
			Math.min(width - 1, column - depth.shift(row * 2, camera)),
		);
		return { index: Math.max(0, Math.min(height - 1, row)) * width + left };
	}

	function footAt(x: number, y: number) {
		for (const down of [0, 6, 12, 20]) {
			const thing = under(x, y + down, 0).thing;
			if (thing) return thing.foot;
		}
		return y * 2;
	}

	function holeColor(color: number, grassy: boolean) {
		const keep = grassy ? 0.55 : 0.42;
		const red = Math.min(
			255,
			Math.round((color & 255) * keep + (grassy ? 34 : 0)),
		);
		const green = Math.round(((color >> 8) & 255) * keep);
		const blue = Math.round(((color >> 16) & 255) * keep);
		return pack(red, green, blue);
	}

	/** Knock out pixels around a spot on screen (ground or prop sprite). */
	function dig(x: number, y: number, radius: number, camera: number) {
		let loose = 0;
		for (let j = -radius; j <= radius; j += 2) {
			for (let i = -radius; i <= radius; i += 2) {
				const [column, row] = [Math.floor(x + i), Math.floor(y + j)];
				if (
					column < 2 ||
					column >= width - 2 ||
					row < 2 ||
					row >= height - 2 ||
					crumbs.length > MOST_CRUMBS
				)
					continue;
				if (i * i + j * j > radius * radius * random(0.55, 1.05)) continue;
				const { index, thing } = under(column, row, camera);
				if (thing) {
					if (thing.colors[index] >>> 24 === 0) continue;
					const col = thing.original[index];
					// Clear a 2x2 pixel block on the prop sprite
					const lx = index % thing.width;
					const ly = Math.floor(index / thing.width);
					for (let dy = 0; dy < 2 && ly + dy < thing.height; dy++) {
						for (let dx = 0; dx < 2 && lx + dx < thing.width; dx++) {
							thing.colors[(ly + dy) * thing.width + (lx + dx)] = 0;
						}
					}
					thing.changed = true;
					loose++;
					crumbs.push({
						thing,
						pixelIndex: index,
						homeX: column - depth.shift(thing.foot, camera),
						homeY: row,
						foot: thing.foot,
						x: column,
						y: row,
						speedX: i * 4 + random(-46, 46),
						speedY: -random(55, 170),
						floor: Math.min(
							height - 2,
							Math.max(row + 4, thing.foot / 2 + random(0, 18)),
						),
						state: "flying",
						progress: 0,
						fromX: 0,
						fromY: 0,
						color: css(col),
					});
					continue;
				}
				if (
					missingGround[index] ||
					material[index] === AIR ||
					material[index] === WATER
				)
					continue;
				const col = groundBase[index];
				const hole = holeColor(col, material[index] === GRASS);
				for (let dy = 0; dy < 2; dy++) {
					for (let dx = 0; dx < 2; dx++) {
						const gi = index + dy * width + dx;
						if (
							gi < groundSize &&
							material[gi] !== WATER &&
							material[gi] !== AIR
						) {
							missingGround[gi] = 1;
							groundColors[gi] = hole;
						}
					}
				}
				groundDirty = true;
				loose++;
				crumbs.push({
					thing: undefined,
					pixelIndex: index,
					homeX: column - depth.shift(row * 2, camera),
					homeY: row,
					foot: row * 2,
					x: column,
					y: row,
					speedX: i * 4 + random(-46, 46),
					speedY: -random(55, 170),
					floor: Math.min(height - 2, row + random(6, 36)),
					state: "flying",
					progress: 0,
					fromX: 0,
					fromY: 0,
					color: css(col),
				});
			}
		}
		if (loose) {
			quiet = 0;
			crater = { x, y };
		}
		return loose;
	}

	function settle(
		seconds: number,
		brush: Brush,
		camera: number,
		lean: number,
		repairing: boolean,
	) {
		if (crumbs.length) quiet += seconds;
		const mending = quiet > 3.2 && (repairing || quiet > 8);
		let sentHome = 0;
		for (let n = crumbs.length - 1; n >= 0; n--) {
			const crumb = crumbs[n];
			if (crumb.state === "flying") {
				crumb.speedY += 440 * seconds;
				crumb.speedX -= lean * 500 * seconds;
				crumb.x += crumb.speedX * seconds;
				crumb.y += crumb.speedY * seconds;
				if (crumb.speedY > 0 && crumb.y >= crumb.floor) {
					crumb.x = Math.max(1, Math.min(width - 2, crumb.x));
					crumb.y = crumb.floor;
					const inPainting = crumb.x - depth.shift(crumb.y * 2, camera);
					if (isWater(inPainting, crumb.y)) {
						ripple(inPainting, crumb.y, 0.7, 3);
						crumb.state = "sunk";
					} else if (crumb.speedY > 85) {
						crumb.speedY *= -0.32;
						crumb.speedX *= 0.5;
					} else crumb.state = "lying";
				}
			} else if (
				mending &&
				crumb.state !== "returning" &&
				sentHome < 28 &&
				Math.random() < 0.5
			) {
				crumb.state = "returning";
				crumb.fromX = crumb.x;
				crumb.fromY = crumb.y;
				sentHome++;
			}
			if (crumb.state === "returning") {
				crumb.progress = Math.min(1, crumb.progress + seconds * 1.9);
				const part = smooth(crumb.progress);
				const arc = Math.sin(part * Math.PI);
				crumb.x =
					crumb.fromX +
					(crumb.homeX + depth.shift(crumb.foot, camera) - crumb.fromX) * part +
					arc * 16 * Math.sin(crumb.pixelIndex);
				crumb.y = crumb.fromY + (crumb.homeY - crumb.fromY) * part - arc * 28;
				if (crumb.progress === 1) {
					if (crumb.thing) {
						const t = crumb.thing;
						const lx = crumb.pixelIndex % t.width;
						const ly = Math.floor(crumb.pixelIndex / t.width);
						for (let dy = 0; dy < 2 && ly + dy < t.height; dy++) {
							for (let dx = 0; dx < 2 && lx + dx < t.width; dx++) {
								const k = (ly + dy) * t.width + (lx + dx);
								t.colors[k] = t.original[k];
							}
						}
						t.changed = true;
					} else {
						for (let dy = 0; dy < 2; dy++) {
							for (let dx = 0; dx < 2; dx++) {
								const gi = crumb.pixelIndex + dy * width + dx;
								if (gi < groundSize) {
									missingGround[gi] = 0;
									groundColors[gi] = groundBase[gi];
								}
							}
						}
						groundDirty = true;
					}
					crumbs.splice(n, 1);
					continue;
				}
			}
			if (crumb.state !== "sunk")
				brush.rect(crumb.x, crumb.y, 2, 2, crumb.color);
		}
		if (!crumbs.length) crater = null;
	}

	function refresh({ top, bottom, left, right }: Window) {
		if (groundDirty) {
			groundSurface.putImageData(
				groundImage,
				0,
				0,
				left,
				top,
				right - left,
				bottom - top,
			);
			groundDirty = false;
		}
		for (const thing of things) {
			if (!thing.changed || thing.y >= bottom || thing.y + thing.height <= top)
				continue;
			thing.changed = false;
			thing.surface.putImageData(thing.image, 0, 0);
		}
	}

	/** Draw baked terrain in horizontal parallax strips, clipped to the visible window. */
	function drawGround(
		target: Surface,
		top: number,
		bottom: number,
		left: number,
		right: number,
		camera: number,
		time: number,
	) {
		const { canvas } = groundSurface;
		const start = Math.max(horizon, top);
		for (let row = start; row < bottom; ) {
			const slide = depth.shift(row * 2, camera);
			let end = row + 1;
			while (end < bottom && depth.shift(end * 2, camera) === slide) end++;
			const rows = end - row;
			const srcLeft = Math.max(0, left - slide);
			const srcRight = Math.min(width, right - slide);
			if (srcRight > srcLeft) {
				const span = srcRight - srcLeft;
				target.drawImage(
					canvas,
					srcLeft,
					row,
					span,
					rows,
					srcLeft + slide,
					row,
					span,
					rows,
				);
			}
			if (slide && (left < slide || right > width + slide)) {
				const gap = Math.abs(slide);
				target.save();
				target.transform(-1, 0, 0, 1, slide > 0 ? slide : width * 2 + slide, 0);
				const from = slide > 0 ? 0 : width - gap;
				target.drawImage(canvas, from, row, gap, rows, from, row, gap, rows);
				target.restore();
			}
			row = end;
		}
		drawWaterEffects(target, time, { top: start, bottom, left, right }, camera);
	}

	const visible = (
		top: number,
		bottom: number,
		left = 0,
		right = width,
		camera = 0,
	) =>
		things.filter((thing) => {
			if (thing.y >= bottom || thing.y + thing.height <= top) return false;
			const x = thing.x + depth.shift(thing.foot, camera);
			return x < right && x + thing.width > left;
		});

	return {
		things,
		visible,
		relight,
		objectAt,
		footOf,
		footAt,
		under,
		isWater,
		someWater,
		grass,
		ripple,
		flow,
		dig,
		settle,
		refresh,
		drawGround,
		isAir: (index: number, thing?: Thing) => !thing && material[index] === AIR,
		isWaterIndex: (index: number, thing?: Thing) =>
			!thing && material[index] === WATER,
		groundAt(column: number, row: number): "grass" | "sand" | "solid" {
			const x = Math.max(0, Math.min(width - 1, Math.round(column)));
			const y = Math.max(0, Math.min(height - 1, Math.round(row)));
			const m = material[y * width + x];
			return m === GRASS ? "grass" : m === SAND ? "sand" : "solid";
		},
		crater: () => crater,
		quiet: () => quiet,
		count: () => ({
			missing: crumbs.length + missingGround.reduce((sum, v) => sum + v, 0),
			wave: ripples.reduce((most, r) => Math.max(most, r.strength), 0),
		}),
	};
}
