import type { ProjectId } from "@/data/links";
import type { Art, SpriteName } from "./art";
import { type Brush, type Surface, surface } from "./brush";
import type { Light } from "./clock";
import type { Depth } from "./depth";
import { type Layout, postTop } from "./layout";
import { type Blob, type Bridge, type Island, worldMaps } from "./map";
import { random, windAt } from "./scene";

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

type TileBuf = { w: number; h: number; px: Uint32Array };
type Window = { top: number; bottom: number; left: number; right: number };

const MOST_CRUMBS = 2400;
const smooth = (part: number) => part * part * (3 - 2 * part);
const pack = (r: number, g: number, b: number, a = 255) =>
	((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
const css = (c: number) =>
	`rgb(${c & 255} ${(c >> 8) & 255} ${(c >> 16) & 255})`;

function lerpPack(a: number, b: number, t: number) {
	const r = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
	const g = Math.round(
		((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t,
	);
	const bl = Math.round(
		((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t,
	);
	return pack(r, g, bl);
}

function shadePack(c: number, k: number, warm = 0) {
	const r = Math.min(255, Math.max(0, Math.round((c & 255) * k + warm * 14)));
	const g = Math.min(
		255,
		Math.max(0, Math.round(((c >> 8) & 255) * k + warm * 8)),
	);
	const b = Math.min(
		255,
		Math.max(0, Math.round(((c >> 16) & 255) * k - warm * 6)),
	);
	return pack(r, g, b);
}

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

/** Signed Euclidean distance approximation to a single ellipse (exact on both axes & rim). */
function ellipseSdf(x: number, y: number, [cx, cy, rx, ry]: Blob) {
	const nx = (x - cx) / rx;
	const ny = (y - cy) / ry;
	const k0 = Math.hypot(nx, ny);
	if (k0 < 1e-4) return -Math.min(rx, ry);
	const k1 = Math.hypot(nx / rx, ny / ry);
	return (k0 * (k0 - 1)) / k1;
}

/** Smooth-union SDF of an island's lobes with multi-octave rocky coastline perturbation (native 1x). */
function islandSdf(island: Island, x: number, y: number) {
	let d = Number.POSITIVE_INFINITY;
	for (const blob of island.blobs) d = smin(d, ellipseSdf(x, y, blob), 14);
	const w1 = (noise2(x * 0.03 + 3.1, y * 0.032 + 1.7) - 0.5) * 12;
	const w2 = (noise2(x * 0.09 + 7.4, y * 0.09 + 2.3) - 0.5) * 4.5;
	return d + w1 + w2;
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

/** Extract a seamless hand-painted pixel-art tile swatch from the shared atlas. */
function extractTile(art: Art, name: SpriteName): TileBuf {
	const [sx, sy, sw, sh] = art.sprites[name];
	const tmp = surface(sw, sh, true);
	tmp.drawImage(art.atlas, sx, sy, sw, sh, 0, 0, sw, sh);
	const img = tmp.getImageData(0, 0, sw, sh);
	return { w: sw, h: sh, px: new Uint32Array(img.data.buffer) };
}

const sampleTile = (tile: TileBuf, x: number, y: number) =>
	tile.px[
		(((y % tile.h) + tile.h) % tile.h) * tile.w +
			(((x % tile.w) + tile.w) % tile.w)
	];

/** Rich sunlit coastal palette matching our 52-sprite pixel-art atlas. */
const C = {
	outline: pack(30, 38, 52),
	grassEdge: pack(36, 68, 44),
	seaHorizon: [24, 86, 152] as const,
	seaDeep: [32, 114, 178] as const,
	seaMid: [44, 148, 198] as const,
	seaShallow: [78, 198, 206] as const,
	seaLagoon: [112, 222, 218] as const,
	foamBright: pack(238, 252, 255),
	foamMid: pack(172, 234, 242),
	cliffBack: pack(78, 56, 56),
	cliffDark: pack(52, 38, 46),
};

export type Terrain = Awaited<ReturnType<typeof createTerrain>>;

/**
 * Studio-Grade 2D Pixel-Art Game-Engine Terrain & Y-Sorted Prop Manager.
 * Combines hand-painted seamless tile textures, sculpted 3D cliff wall stamps,
 * shaded pixel-art bridges with automatic front-railing occlusion, atmospheric
 * distant horizon islands, live shimmering sun/moon ocean reflections, and
 * full pixel-level interactive digging & Jetpack Drone repair.
 */
export async function createTerrain(
	art: Art,
	layout: Layout,
	depth: Depth,
	breathe: () => Promise<void> = () => Promise.resolve(),
	signal?: AbortSignal,
) {
	const map = worldMaps[layout.kind];
	const width = layout.width / 2;
	const height = layout.height / 2;
	const horizon = layout.horizon / 2;
	const groundSize = width * height;
	const wideScene = layout.kind === "wide";

	// Extract the 4 hand-painted seamless pixel-art terrain textures from the shared atlas
	const texGrass = extractTile(art, "tex_grass");
	const texHill = extractTile(art, "tex_hill");
	const texSand = extractTile(art, "tex_sand");
	const texRoad = extractTile(art, "tex_road");

	const material = new Uint8Array(groundSize);
	const groundSurface = surface(width, height);
	const groundImage = groundSurface.createImageData(width, height);
	const groundColors = new Uint32Array(groundImage.data.buffer);
	const groundBase = new Uint32Array(groundSize);
	const missingGround = new Uint8Array(groundSize);

	// ---- 1. Bake layered atmospheric ocean, coves, painted terrain surfaces & road trails

	const islandBounds = map.islands.map((island) => {
		let [minX, minY, maxX, maxY] = [width, height, 0, 0];
		for (const [cx, cy, rx, ry] of island.blobs) {
			minX = Math.min(minX, cx - rx - 44);
			maxX = Math.max(maxX, cx + rx + 44);
			minY = Math.min(minY, cy - ry - 44);
			maxY = Math.max(maxY, cy + ry + island.cliff + 44);
		}
		return {
			island,
			minX: Math.max(0, Math.floor(minX)),
			maxX: Math.min(width - 1, Math.ceil(maxX)),
			minY: Math.max(horizon, Math.floor(minY)),
			maxY: Math.min(height - 1, Math.ceil(maxY)),
		};
	});

	// 4-stop Bayer-dithered ocean depth gradient with subtle gentle horizontal swells
	for (let y = horizon; y < height; y++) {
		const t = (y - horizon) / Math.max(1, height - horizon);
		const row = y * width;
		for (let x = 0; x < width; x++) {
			const swell =
				Math.sin(x * 0.024 + y * 0.18) * 0.035 +
				(noise2(x * 0.036, y * 0.12) - 0.5) * 0.05;
			const mix = Math.max(
				0,
				Math.min(1, t + swell + (bayer(x, y) - 0.5) * 0.05),
			);
			const [fromC, toC, u] =
				mix < 0.32
					? [C.seaHorizon, C.seaDeep, mix / 0.32]
					: [C.seaDeep, C.seaMid, (mix - 0.32) / 0.68];
			const r = Math.round(fromC[0] + (toC[0] - fromC[0]) * u);
			const g = Math.round(fromC[1] + (toC[1] - fromC[1]) * u);
			const b = Math.round(fromC[2] + (toC[2] - fromC[2]) * u);
			groundBase[row + x] = pack(r, g, b);
			material[row + x] = WATER;
		}
	}

	const foamSpots: { x: number; y: number; phase: number }[] = [];
	const cliffRuns: {
		island: Island;
		minX: number;
		maxX: number;
		topRim: Int16Array;
		topStart: Int16Array;
	}[] = [];

	// Paint each island's coastal lagoon, cliff backing, and hand-painted grass/sand top
	// Yield between islands so startup never freezes low-power mobile browsers!
	await breathe();
	signal?.throwIfAborted();
	for (const { island, minX, maxX, minY, maxY } of islandBounds) {
		const { cliff, style, hills = [] } = island;
		const bw = maxX - minX + 1;
		const bh = maxY - minY + 1;
		const topRim = new Int16Array(bw).fill(-1);
		const topStart = new Int16Array(bw).fill(height);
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

		// Coastal turquoise lagoons, soft shallow shelves, and animated white seafoam arcs
		for (let y = minY; y <= maxY; y++) {
			const row = y * width;
			for (let x = minX; x <= maxX; x++) {
				const colIdx = x - minX;
				const baseRow = topRim[colIdx];
				const dTop = sdfGrid[(y - minY) * bw + colIdx];
				if (dTop <= 0) continue;
				let distWater = dTop;
				if (cliff > 0 && baseRow >= 0 && y > baseRow) {
					if (style === "floating") {
						const [fcx, fcy, frx] = island.blobs[0];
						const sd = Math.hypot(
							(x - fcx) / (frx * 0.8),
							(y - (fcy + cliff + 29)) / 13,
						);
						if (sd < 1 && material[row + x] === WATER) {
							const cur = groundBase[row + x];
							const k = sd < 0.68 ? 0.66 : 0.82;
							groundBase[row + x] = pack(
								Math.round((cur & 255) * k),
								Math.round(((cur >> 8) & 255) * k),
								Math.round(((cur >> 16) & 255) * (k + 0.06)),
							);
						}
						continue;
					}
					const footY = baseRow + cliff;
					if (y > footY) distWater = Math.min(distWater, y - footY);
					else continue;
				}
				if (material[row + x] !== WATER) continue;
				if (distWater < 24) {
					const sh = 1 - distWater / 24;
					const dit = sh + (bayer(x, y) - 0.5) * 0.14;
					const foamW = 2.6 + Math.sin(x * 0.22 + y * 0.14) * 0.9;
					if (distWater < foamW) {
						groundBase[row + x] = distWater < 1.3 ? C.foamBright : C.foamMid;
						if ((x & 3) === 0 && distWater < 1.6)
							foamSpots.push({ x, y, phase: hash2(x, y) * 6.28 });
					} else if (dit > 0.25) {
						const cur = groundBase[row + x];
						const shallowCol = dit > 0.68 ? C.seaLagoon : C.seaShallow;
						const k = Math.min(0.82, sh * 0.96);
						groundBase[row + x] = pack(
							Math.round((cur & 255) * (1 - k) + shallowCol[0] * k),
							Math.round(((cur >> 8) & 255) * (1 - k) + shallowCol[1] * k),
							Math.round(((cur >> 16) & 255) * (1 - k) + shallowCol[2] * k),
						);
					}
				}
			}
		}

		// Save cliff rim geometry so we can stamp real hand-painted 3D cliff chunks onto groundSurface
		if (cliff > 0) {
			cliffRuns.push({ island, minX, maxX, topRim, topStart });
			// Paint subtle rocky backing shadow beneath rim so zero gaps ever appear between cliff stamps
			if (style !== "floating") {
				for (let x = minX; x <= maxX; x++) {
					const rim = topRim[x - minX];
					if (rim < 0) continue;
					const span = Math.max(1, rim - topStart[x - minX]);
					const colH = Math.round(
						cliff * 0.84 * (0.76 + 0.24 * Math.min(1, span / 14)),
					);
					for (let dy = 1; dy <= colH; dy++) {
						const y = rim + dy;
						if (y >= height) break;
						const i = y * width + x;
						groundBase[i] = dy > colH - 2 ? C.cliffDark : C.cliffBack;
						material[i] = SOLID;
					}
				}
			}
		}

		// Hand-painted pixel-art top surface (meadow grass OR golden beach sand)
		for (let y = minY; y <= maxY; y++) {
			const row = y * width;
			const gy = (y - minY) * bw;
			for (let x = minX; x <= maxX; x++) {
				const d = sdfGrid[gy + (x - minX)];
				if (d > 0) continue;
				const i = row + x;
				if (style === "beach") {
					const wet = Math.max(0, 1 + d / 8);
					const base = sampleTile(texSand, x, y);
					groundBase[i] = wet > 0.05 ? shadePack(base, 1 - wet * 0.16) : base;
					material[i] = SAND;
					continue;
				}
				const rim = topRim[x - minX];
				const lx = x - minX;
				const ly = y - minY;
				const nearNorthCoast =
					(ly >= 1 && sdfGrid[(ly - 1) * bw + lx] > 0) ||
					(lx >= 1 && sdfGrid[ly * bw + lx - 1] > 0) ||
					(lx + 1 < bw && sdfGrid[ly * bw + lx + 1] > 0);
				if (nearNorthCoast && y < rim - 1) {
					const pebble = noise2(x * 0.28, y * 0.28);
					groundBase[i] =
						pebble > 0.6
							? pack(132, 126, 102)
							: pebble > 0.32
								? pack(86, 114, 72)
								: pack(52, 84, 54);
					material[i] = SOLID;
					continue;
				}
				const nearCoastSoft =
					(ly >= 3 && sdfGrid[(ly - 3) * bw + lx] > 0) ||
					(lx >= 3 && sdfGrid[ly * bw + lx - 3] > 0) ||
					(lx + 3 < bw && sdfGrid[ly * bw + lx + 3] > 0);
				let hillWeight = 0;
				for (const hill of hills) {
					const hd = ellipseSdf(x, y, hill);
					if (hd < 14)
						hillWeight = Math.max(
							hillWeight,
							Math.max(0, 1 - Math.max(0, hd) / 14),
						);
				}
				const dapple = noise2(x * 0.028, y * 0.028);
				const gLit = sampleTile(texGrass, x, y);
				const gDeep = sampleTile(texHill, x, y);
				const shadeMix = Math.max(
					0,
					Math.min(1, (1 - hillWeight) * 0.55 * (1 - dapple * 0.65)),
				);
				let col = lerpPack(gLit, gDeep, shadeMix);
				if (hillWeight > 0.35)
					col = shadePack(col, 1 + (hillWeight - 0.35) * 0.12, 0.25);
				if (nearCoastSoft && y < rim - 1) col = shadePack(col, 0.86);
				const nearSouth = Math.max(0, 1 - Math.max(0, rim - y) / 5);
				if (nearSouth > 0) col = shadePack(col, 1 - nearSouth * 0.12);
				groundBase[i] = col;
				material[i] = GRASS;
			}
		}
		await breathe();
		signal?.throwIfAborted();
	}

	// ---- 2. Paint worn cobblestone & dirt country roads strictly onto walkable grass

	for (const road of map.roads) {
		for (let s = 0; s < road.length - 1; s++) {
			const [ax, ay, aw] = road[s];
			const [bx, by, bw] = road[s + 1];
			const pad = Math.max(aw, bw) + 5;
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
					const edgeNoise = (noise2(x * 0.24, y * 0.24) - 0.5) * 3.5;
					const dd = dist + edgeNoise;
					if (dd > halfW) continue;
					const roadCol = sampleTile(texRoad, x, y);
					const edgeBlend = Math.max(0, (dd - halfW * 0.68) / (halfW * 0.32));
					groundBase[row + x] =
						edgeBlend > 0.05
							? lerpPack(roadCol, groundBase[row + x], edgeBlend * 0.65)
							: roadCol;
				}
			}
		}
	}

	// Commit painted ocean + tiled terrain base onto groundSurface
	groundColors.set(groundBase);
	groundSurface.putImageData(groundImage, 0, 0);

	// ---- 3. Stamp sculpted 3D hand-painted pixel-art cliff walls along every island rim!

	const drawAtlas = (
		ctx: Surface,
		name: SpriteName,
		dx: number,
		dy: number,
		dw: number,
		dh: number,
		flip = false,
	) => {
		const [sx, sy, sw, sh] = art.sprites[name];
		ctx.save();
		ctx.imageSmoothingEnabled = false;
		if (flip) {
			ctx.translate(dx + dw, dy);
			ctx.scale(-1, 1);
			ctx.drawImage(art.atlas, sx, sy, sw, sh, 0, 0, dw, dh);
		} else {
			ctx.drawImage(art.atlas, sx, sy, sw, sh, dx, dy, dw, dh);
		}
		ctx.restore();
	};

	for (const { island, minX, maxX, topRim } of cliffRuns) {
		if (island.style === "floating") {
			// Exact 1:1 native pixel floating-island spire underneath Bloxed sky-island!
			const [fcx, fcy] = island.blobs[0];
			const [, , sw, sh] = art.sprites.float_root;
			drawAtlas(
				groundSurface,
				"float_root",
				Math.round(fcx - sw / 2),
				Math.round(fcy - 1 - sh * 0.2),
				sw,
				sh,
			);
			continue;
		}
		let startX = minX;
		while (startX <= maxX && topRim[startX - minX] < 0) startX++;
		let endX = maxX;
		while (endX >= minX && topRim[endX - minX] < 0) endX--;
		if (endX <= startX + 10) continue;

		// Stamp cliffs strictly at 1:1 native atlas resolution (zero fractional scaling, zero mixels!).
		const span = endX - startX;
		const step = 36;
		const count = Math.max(2, Math.ceil(span / step));
		const smoothRimAt = (cx: number) => {
			let sum = 0;
			let n = 0;
			for (let dx = -6; dx <= 6; dx += 2) {
				const idx = Math.max(0, Math.min(maxX - minX, cx + dx - minX));
				const r = topRim[idx];
				if (r >= 0) {
					sum += r;
					n++;
				}
			}
			return n ? Math.round(sum / n) : -1;
		};
		for (let k = 0; k <= count; k++) {
			const frac = k / count;
			const cx = Math.round(startX + 10 + frac * Math.max(1, span - 20));
			const rim = smoothRimAt(cx);
			if (rim < 0) continue;
			const sprite: SpriteName =
				k === 0
					? "cliff_l"
					: k === count
						? "cliff_r"
						: k % 2 === 0
							? "cliff_m1"
							: "cliff_m2";
			const [, , sw, sh] = art.sprites[sprite];
			const dy = Math.round(rim - sh * 0.27);
			drawAtlas(
				groundSurface,
				sprite,
				Math.round(cx - sw / 2),
				dy,
				sw,
				sh,
				sprite !== "cliff_l" && sprite !== "cliff_r" && k % 3 === 0,
			);
		}
	}
	await breathe();
	signal?.throwIfAborted();

	// ---- 5. Hand-painted shaded Bridges (baked back-rail+deck + Y-sorted front handrail Thing!)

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
			...(landmark && { landmark }),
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

	for (let bi = 0; bi < map.bridges.length; bi++) {
		const bridge: Bridge = map.bridges[bi];
		const [ax, ay] = bridge.from;
		const [bx, by] = bridge.to;
		const dx = bx - ax;
		const dy = by - ay;
		const span = Math.hypot(dx, dy);
		const angle = Math.atan2(dy, dx);
		const midX = (ax + bx) / 2;
		const midY = (ay + by) / 2;
		const spriteName: SpriteName =
			bridge.kind === "rope" ? "bridge_rope" : "bridge_wood";
		const [sx, sy, sw, sh] = art.sprites[spriteName];
		const level = Math.abs(dy) < 1;
		// When horizontal, use native 1:1 sprite size on the shared 2x2 pixel grid with zero rotation blur!
		const dw = level ? sw : Math.round(span + 44);
		const dh = level
			? sh
			: Math.round(
					bridge.kind === "rope"
						? Math.max(bridge.deckHalf * 3.2, (dw / sw) * sh * 0.8)
						: Math.max(bridge.deckHalf * 3.8, (dw / sw) * sh * 0.92),
				);
		const splitRatio = bridge.kind === "rope" ? 0.56 : 0.58;
		const splitSrcY = Math.round(sh * splitRatio);
		const splitDstY = Math.round(dh * splitRatio);

		for (const [ex, ey] of [bridge.from, bridge.to] as const) {
			groundSurface.save();
			groundSurface.fillStyle = "rgba(116, 86, 56, 0.55)";
			groundSurface.beginPath();
			groundSurface.ellipse(
				ex,
				ey + 1,
				12,
				bridge.deckHalf * 0.9,
				0,
				0,
				Math.PI * 2,
			);
			groundSurface.fill();
			groundSurface.restore();
		}
		groundSurface.save();
		groundSurface.translate(Math.round(midX), Math.round(midY));
		if (!level) groundSurface.rotate(angle);
		groundSurface.fillStyle = "rgba(18, 28, 56, 0.28)";
		groundSurface.fillRect(-dw / 2 + 6, -dh * 0.1, dw - 12, dh * 0.58);
		groundSurface.imageSmoothingEnabled = false;
		groundSurface.drawImage(
			art.atlas,
			sx,
			sy,
			sw,
			splitSrcY,
			Math.round(-dw / 2),
			Math.round(-dh / 2),
			dw,
			splitDstY,
		);
		groundSurface.restore();

		const deckSteps = Math.max(12, Math.round(span / 2));
		const padTop = Math.round(dh * 0.52);
		const padBot = Math.round(dh * 0.52);
		for (let i = 0; i <= deckSteps; i++) {
			const t = i / deckSteps;
			const px = Math.round(ax + dx * t);
			const py = Math.round(ay + dy * t);
			for (let ry = py - padTop; ry <= py + padBot; ry++) {
				if (ry < horizon || ry >= height) continue;
				for (let rx = px - 6; rx <= px + 6; rx++) {
					if (rx >= 0 && rx < width) material[ry * width + rx] = SOLID;
				}
			}
		}

		const pad = level ? 1 : Math.ceil(Math.hypot(dw, dh) / 2) + 4;
		const minX = Math.max(0, Math.floor(level ? midX - dw / 2 : midX - pad));
		const maxX = Math.min(
			width - 1,
			Math.ceil(level ? midX + dw / 2 : midX + pad),
		);
		const minY = Math.max(
			0,
			Math.floor(level ? midY - dh / 2 + splitDstY : midY - pad),
		);
		const maxY = Math.min(
			height - 1,
			Math.ceil(level ? midY + dh / 2 : midY + pad),
		);
		const fw = maxX - minX + 1;
		const fh = maxY - minY + 1;
		const frontFoot = (Math.max(ay, by) + bridge.deckHalf + 4) * 2;
		pushThing(`bridgeRail_${bi}`, minX, minY, fw, fh, frontFoot, (ctx) => {
			ctx.save();
			ctx.imageSmoothingEnabled = false;
			if (level) {
				ctx.drawImage(
					art.atlas,
					sx,
					sy + splitSrcY,
					sw,
					sh - splitSrcY,
					Math.round(midX - dw / 2 - minX),
					Math.round(midY - dh / 2 + splitDstY - minY),
					dw,
					dh - splitDstY,
				);
			} else {
				ctx.translate(midX - minX, midY - minY);
				ctx.rotate(angle);
				ctx.drawImage(
					art.atlas,
					sx,
					sy + splitSrcY,
					sw,
					sh - splitSrcY,
					-dw / 2,
					-dh / 2 + splitDstY,
					dw,
					dh - splitDstY,
				);
			}
			ctx.restore();
		});
	}

	// ---- 6. Paint soft contact shadows under modular props + build Y-sorted Thing list

	for (const prop of map.props) {
		const [sx, sy, sw, sh, sfoot] = art.sprites[prop.sprite];
		const scale = prop.scale ?? 1;
		const [cropX, cropW] = prop.crop ?? [0, sw];
		const dw = Math.max(1, Math.round(cropW * scale));
		const dfoot =
			prop.sprite === "post"
				? prop.y - postTop(layout)
				: Math.round(sfoot * scale);
		const dh =
			prop.sprite === "post"
				? dfoot + sh - sfoot
				: Math.max(1, Math.round(sh * scale));
		const left = Math.round(prop.x - dw / 2);
		const top = Math.round(prop.y - dfoot);

		if (
			prop.sprite !== "boat" &&
			prop.sprite !== "dock" &&
			prop.sprite !== "sea_rock_a" &&
			prop.sprite !== "sea_rock_b" &&
			prop.sprite !== "sea_rock_c" &&
			prop.sprite !== "flowers" &&
			prop.sprite !== "firepit"
		) {
			const isTree =
				prop.sprite === "palm" ||
				prop.sprite === "tree_oak" ||
				prop.sprite === "tree_pine";
			groundSurface.save();
			groundSurface.fillStyle = "rgba(20, 26, 56, 0.22)";
			groundSurface.beginPath();
			groundSurface.ellipse(
				prop.x,
				prop.y + 1.5,
				dw * (isTree ? 0.18 : 0.4),
				Math.max(2.5, Math.min(isTree ? 5 : 9, dh * 0.08)),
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
				if (prop.sprite === "post") {
					// Keep each painted arrow at 1:1. Only extend the bare pole
					// between boards, so the links and lettering share one pitch.
					const slices = [
						[0, 50, 29.5],
						[50, 87, 68.5],
						[87, 120, 105],
						[120, 160, 140.5],
						[160, 193, 176.5],
					] as const;
					const strip = (from: number, y: number, rows: number) => {
						ctx.drawImage(art.atlas, sx, sy + from, sw, rows, 0, y, dw, rows);
					};
					let end = 0;
					for (const [i, [start, stop, center]] of slices.entries()) {
						const y = Math.round(
							layout.planks[i][1] / 2 - top - center + start,
						);
						if (y > end) strip(193, end, y - end);
						strip(start, y, stop - start);
						end = y + stop - start;
					}
					strip(sh - (dh - end), end, dh - end);
					return;
				}
				ctx.drawImage(art.atlas, sx + cropX, sy, cropW, sh, 0, 0, dw, dh);
			},
			prop.landmark,
		);
	}

	// Sync groundBase & material with stamped cliffs, bridges, and shadows
	const bakedFinal = groundSurface.getImageData(0, 0, width, height);
	const bakedU32 = new Uint32Array(bakedFinal.data.buffer);
	// Any sea pixel painted over by cliff stamps or floating root becomes SOLID so water ripples stop cleanly at cliffs!
	for (let i = horizon * width; i < groundSize; i++) {
		if (material[i] === WATER && bakedU32[i] !== groundBase[i]) {
			const c = bakedU32[i];
			const r = c & 255;
			const b = (c >> 16) & 255;
			if (i > (horizon + 24) * width && r + 14 >= b) material[i] = SOLID;
		}
	}
	groundColors.set(bakedU32);
	groundBase.set(bakedU32);
	things.sort((a, b) => a.foot - b.foot);

	// Filter out any foam spots later covered by 3D cliff stamps, bridge abutments, or bridge decks!
	const liveFoam = foamSpots.filter(
		(f) =>
			f.y >= horizon &&
			f.y + 1 < height &&
			material[f.y * width + f.x] === WATER &&
			material[(f.y + 1) * width + f.x] === WATER &&
			material[f.y * width + Math.max(0, f.x - 2)] === WATER &&
			material[f.y * width + Math.min(width - 1, f.x + 2)] === WATER,
	);
	foamSpots.length = 0;
	foamSpots.push(...liveFoam);

	// Collect water & grass lists for fast random splash / firefly lookup
	const waterSample: number[] = [];
	const grassSample: number[] = [];
	for (let y = horizon + 2; y < height - 2; y += 2) {
		for (let x = 2; x < width - 2; x += 2) {
			const i = y * width + x;
			if (material[i] === WATER) waterSample.push(i);
			else if (material[i] === GRASS) grassSample.push(i);
		}
	}
	const grass = Int32Array.from(grassSample);

	// ---- 7. Live atmospheric water shimmer, sun/moon reflection column, ripples & digging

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

	function ripple(x: number, y: number, strength = 1, radius = 2) {
		if (!isWater(x, y)) return;
		if (ripples.length > 26) ripples.shift();
		ripples.push({
			x,
			y,
			radius: Math.max(2, radius),
			maxRadius: Math.min(42, 12 + strength * 7 + radius),
			strength: Math.min(6, strength),
		});
	}

	function flow(
		_time: number,
		_win: Window,
		pointer: { x: number; y: number; over: boolean },
		camera: number,
	) {
		if (pointer.over && pointer.y > horizon) {
			const px = pointer.x - depth.shift(pointer.y * 2, camera);
			if (isWater(px, pointer.y) && Math.random() < 0.08)
				ripple(px, pointer.y, 0.55, 1);
		}
		for (let i = ripples.length - 1; i >= 0; i--) {
			const rp = ripples[i];
			rp.radius += 0.75;
			rp.strength *= 0.945;
			if (rp.radius >= rp.maxRadius || rp.strength < 0.08) ripples.splice(i, 1);
		}
	}

	function drawWaterEffects(
		target: Surface,
		time: number,
		{ top, bottom, left, right }: Window,
		camera: number,
	) {
		const { night, sunset } = currentMix;
		const startRow = Math.max(horizon + 2, top);

		// 1. Shimmering Sun / Moon specular reflection column (native 1x)
		const sunColX = layout.sun.x / 2 + depth.shift(layout.horizon, camera);
		const reflColor =
			night > 0.5
				? "rgba(202, 224, 255, 0.44)"
				: sunset > 0.35
					? "rgba(255, 212, 136, 0.58)"
					: "rgba(255, 250, 216, 0.42)";
		target.fillStyle = reflColor;
		const reflMaxY = Math.min(bottom, horizon + (wideScene ? 120 : 140));
		for (let y = Math.ceil(startRow / 3) * 3; y < reflMaxY; y += 3) {
			const prog = (y - horizon) / Math.max(1, reflMaxY - horizon);
			const halfSpread = 11 + prog * (wideScene ? 60 : 44);
			const slide = depth.shift(y * 2, camera);
			for (let k = -2; k <= 2; k++) {
				const wave = Math.sin(time * 2.1 + y * 0.28 + k * 2.1);
				if (wave < -0.15) continue;
				const cx = Math.round(
					sunColX +
						k * (halfSpread * 0.38) +
						Math.sin(time * 1.5 + y * 0.16 + k) * 5,
				);
				const mapX = cx - slide;
				if (
					mapX < 2 ||
					mapX >= width - 10 ||
					material[y * width + mapX] !== WATER
				)
					continue;
				const len = Math.max(
					2,
					Math.round((1 - prog * 0.45) * (5 + (wave + 0.15) * 9)),
				);
				target.fillRect(cx - (len >> 1), y, len, 1);
			}
		}

		// 2. Soft horizontal pixel ocean wave glints modulated by the passing coastal wind gust
		target.fillStyle =
			night > 0.5
				? "rgba(164, 202, 248, 0.28)"
				: sunset > 0.4
					? "rgba(255, 206, 148, 0.34)"
					: "rgba(222, 248, 255, 0.34)";
		for (let y = Math.ceil((startRow + 2) / 14) * 14; y < bottom; y += 14) {
			const slide = depth.shift(y * 2, camera);
			for (let x = Math.floor(left / 34) * 34; x < right; x += 34) {
				const h = hash2(x, y);
				const breeze = windAt(x, time, width);
				const px = Math.round(
					x +
						h * 21 +
						Math.sin(time * 1.3 + y * 0.1 + h * 6) * (3 + breeze * 2),
				);
				if (px < 2 || px >= width - 8 || material[y * width + px] !== WATER)
					continue;
				const shimmer = Math.sin(time * 2.0 + h * 18) + (breeze - 0.35) * 0.45;
				if (shimmer < 0.25) continue;
				const len = Math.max(2, Math.round(3 + shimmer * 6));
				target.fillRect(px + slide, y, len, 1);
			}
		}

		// 2b. Warm Bruhs fruit-ramp emissive water reflections below lit coastal windows & firepit
		const emissive = Math.max(night, sunset * 0.45);
		if (emissive > 0.08) {
			const lamps: readonly (readonly [number, number, number])[] = [
				...layout.windows.map(([wx, wy]) => [wx / 2, wy / 2, 1] as const),
				[layout.fire.at[0] / 2, layout.fire.at[1] / 2, 1.5] as const,
			];
			for (const [lx, ly, power] of lamps) {
				if (lx < left - 30 || lx > right + 30) continue;
				const baseStart = Math.max(startRow, Math.round(ly + 18));
				const baseEnd = Math.min(bottom, Math.round(ly + 105));
				if (baseEnd <= baseStart) continue;
				for (let y = Math.ceil(baseStart / 3) * 3; y < baseEnd; y += 3) {
					const prog = (y - baseStart) / Math.max(1, baseEnd - baseStart);
					const wave = Math.sin(time * 2.8 + y * 0.44 + lx * 0.1);
					const wx = Math.round(lx + wave * (2.5 + prog * 3.5));
					if (wx < 2 || wx >= width - 6 || material[y * width + wx] !== WATER)
						continue;
					const slide = depth.shift(y * 2, camera);
					const len = Math.max(2, Math.round((1 - prog * 0.65) * 7 * power));
					const a = (1 - prog * 0.72) * emissive * (0.28 + 0.12 * wave);
					target.fillStyle =
						prog < 0.42
							? `rgba(252, 242, 187, ${a.toFixed(2)})`
							: `rgba(230, 151, 77, ${(a * 0.85).toFixed(2)})`;
					target.fillRect(wx + slide - (len >> 1), y, len, 1);
				}
			}
		}

		// 3. Bobbing white coastal shoreline seafoam arcs (strictly on open water pixels)
		target.fillStyle =
			night > 0.5 ? "rgba(176, 212, 255, 0.5)" : "rgba(242, 253, 255, 0.72)";
		for (let i = 0; i < foamSpots.length; i++) {
			const f = foamSpots[i];
			if (f.y < top || f.y >= bottom || f.x < left || f.x >= right) continue;
			const bob = Math.sin(time * 2.3 + f.phase);
			if (bob < 0) continue;
			const fy = Math.round(f.y + bob * 0.8);
			if (!isWater(f.x, fy)) continue;
			const slide = depth.shift(f.y * 2, camera);
			target.fillRect(f.x + slide - 1, fy, 3 + Math.round(bob * 2), 1);
		}

		// 4. Expanding crisp native 1x pixel water ripple rings
		for (const rp of ripples) {
			if (rp.y < top - 20 || rp.y > bottom + 20) continue;
			const slide = depth.shift(rp.y * 2, camera);
			const alpha = Math.min(0.8, rp.strength * 0.22);
			target.fillStyle = `rgba(232, 252, 255, ${alpha.toFixed(2)})`;
			const rx = rp.radius;
			const ry = rp.radius * 0.42;
			const dots = Math.max(10, Math.round(rx * 2.2));
			for (let d = 0; d < dots; d++) {
				const a = (d / dots) * Math.PI * 2;
				const px = Math.round(rp.x + Math.cos(a) * rx);
				const py = Math.round(rp.y + Math.sin(a) * ry);
				if (isWater(px, py)) target.fillRect(px + slide, py, 1, 1);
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
		for (const down of [0, 3, 6, 10]) {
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

	/** Knock out native 1x pixels around a spot on screen (ground or prop sprite). */
	function dig(x: number, y: number, radius: number, camera: number) {
		let loose = 0;
		for (let j = -radius; j <= radius; j++) {
			for (let i = -radius; i <= radius; i++) {
				const [column, row] = [Math.floor(x + i), Math.floor(y + j)];
				if (
					column < 1 ||
					column >= width - 1 ||
					row < 1 ||
					row >= height - 1 ||
					i * i + j * j > radius * radius * (0.72 + Math.random() * 0.48)
				)
					continue;
				const { index, thing } = under(column, row, camera);
				let col = 0;
				let homeX = column;
				let homeY = row;
				let foot = row * 2;
				if (thing) {
					if (thing.colors[index] >>> 24 === 0) continue;
					col = thing.original[index];
					thing.colors[index] = 0;
					thing.changed = true;
					homeX = thing.x + (index % thing.width);
					homeY = thing.y + Math.floor(index / thing.width);
					foot = thing.foot;
				} else {
					const m = material[index];
					if (m === AIR || m === WATER || missingGround[index]) continue;
					col = groundBase[index];
					missingGround[index] = 1;
					groundColors[index] = holeColor(col, m === GRASS);
					groundDirty = true;
					homeX = index % width;
					homeY = Math.floor(index / width);
				}
				loose++;
				if (crumbs.length >= MOST_CRUMBS) continue;
				crumbs.push({
					thing,
					pixelIndex: index,
					homeX,
					homeY,
					foot,
					x: column,
					y: row,
					speedX: i * 2.4 + random(-22, 22),
					speedY: random(-70, -22),
					floor: Math.min(height - 2, row + radius + random(3, 13)),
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
				crumb.speedY += 220 * seconds;
				crumb.speedX -= lean * 250 * seconds;
				crumb.x += crumb.speedX * seconds;
				crumb.y += crumb.speedY * seconds;
				if (crumb.speedY > 0 && crumb.y >= crumb.floor) {
					crumb.x = Math.max(1, Math.min(width - 2, crumb.x));
					crumb.y = crumb.floor;
					const inPainting = crumb.x - depth.shift(crumb.y * 2, camera);
					if (isWater(inPainting, crumb.y)) {
						ripple(inPainting, crumb.y, 0.7, 2);
						crumb.state = "sunk";
					} else if (crumb.speedY > 42) {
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
					arc * 8 * Math.sin(crumb.pixelIndex);
				crumb.y = crumb.fromY + (crumb.homeY - crumb.fromY) * part - arc * 14;
				if (crumb.progress === 1) {
					if (crumb.thing) {
						crumb.thing.colors[crumb.pixelIndex] =
							crumb.thing.original[crumb.pixelIndex];
						crumb.thing.changed = true;
					} else {
						missingGround[crumb.pixelIndex] = 0;
						groundColors[crumb.pixelIndex] = groundBase[crumb.pixelIndex];
						groundDirty = true;
					}
					crumbs.splice(n, 1);
					continue;
				}
			}
			if (crumb.state !== "sunk")
				brush.rect(crumb.x, crumb.y, 1, 1, crumb.color);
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
			missing:
				missingGround.reduce((s, v) => s + v, 0) +
				things.reduce((s, t) => {
					let lost = 0;
					for (let i = 0; i < t.original.length; i++)
						if (t.original[i] >>> 24 > 128 && t.colors[i] >>> 24 === 0) lost++;
					return s + lost;
				}, 0),
			wave: ripples.reduce((m, r) => Math.max(m, r.strength * 2), 0),
		}),
	};
}
