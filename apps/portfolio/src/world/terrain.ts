import type { Art, Lit } from "./art";
import { type Brush, type Surface, surface } from "./brush";
import type { Light } from "./clock";
import type { Depth } from "./depth";
import type { Layout } from "./layout";
import { random } from "./scene";

/** What a pixel is made of, as painted in `materials.png`. */
const AIR = 0;
const WATER = 2;
const GRASS = 3;
const SOLID = 4;
const SAND = 5;

export type Thing = {
	name: string;
	foot: number;
	x: number;
	y: number;
	width: number;
	height: number;
	number: number;
	surface: Surface;
	image: ImageData;
	colors: Uint32Array;
	/** Pairs: place in the cut-out, place on the sheet. */
	pixels: Int32Array;
	sheetX: number;
	sheetY: number;
	changed: boolean;
};

/** A pixel that was knocked out of the ground or an object, on its way out or back home. */
type Crumb = {
	home: number;
	thing: Thing | undefined;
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

/** The part of the painting that is on screen, with some to spare. */
type Window = { top: number; bottom: number; left: number; right: number };

const MOST_CRUMBS = 4500;
const css = (color: number) =>
	`rgb(${color & 255} ${(color >> 8) & 255} ${(color >> 16) & 255})`;
const smooth = (part: number) => part * part * (3 - 2 * part);

/** Every colour channel lighter or darker by `amount`. */
function shade(color: number, amount: number) {
	const red = Math.max(0, Math.min(255, (color & 255) + amount));
	const green = Math.max(0, Math.min(255, ((color >> 8) & 255) + amount));
	const blue = Math.max(0, Math.min(255, ((color >> 16) & 255) + amount));
	return (0xff000000 | (blue << 16) | (green << 8) | red) >>> 0;
}

export type Terrain = ReturnType<typeof createTerrain>;

/**
 * The painted world as living pixels. Ground and objects share one long list of pixels: first the
 * ground, row by row, then the sheet of cut-out objects.
 */
export function createTerrain(art: Art, layout: Layout, depth: Depth) {
	const width = layout.width / 2;
	const height = layout.height / 2;
	const groundSize = width * height;
	const sheetHeight = art.objectNumbers.naturalHeight;

	const read = (image: HTMLImageElement) => {
		const reader = surface(width, image.naturalHeight);
		reader.drawImage(image, 0, 0);
		return new Uint32Array(
			reader.getImageData(0, 0, width, image.naturalHeight).data.buffer,
		);
	};
	// Plain loops from here on: there are millions of pixels, and callbacks make visitors wait.
	const numbers = new Uint8Array(width * sheetHeight);
	const numberColors = read(art.objectNumbers);
	const sheetToIndex = new Int32Array(width * sheetHeight);
	let objectPixels = 0;
	for (let i = 0; i < numbers.length; i++) {
		const id = Math.round((numberColors[i] & 255) / 5);
		numbers[i] = id;
		sheetToIndex[i] = id ? groundSize + objectPixels++ : -1;
	}
	const size = groundSize + objectPixels;
	const material = new Uint8Array(size);
	const materialColors = read(art.materials);
	for (let i = 0; i < groundSize; i++)
		material[i] = Math.round((materialColors[i] & 255) / 30);
	material.fill(SOLID, groundSize);

	const painting = (light: Light, layers: { ground: Lit; objects: Lit }) => {
		const colors = new Uint32Array(size);
		colors.set(read(layers.ground[light]));
		const objColors = read(layers.objects[light]);
		for (let i = 0; i < numbers.length; i++) {
			const idx = sheetToIndex[i];
			if (idx >= 0) colors[idx] = objColors[i];
		}
		return colors;
	};
	const paintings: Record<Light, Uint32Array> = {
		day: painting("day", art),
		sunset: painting("sunset", art),
		night: painting("night", art),
	};

	/** The painting in the current light, and what it looks like after wind, waves and holes. */
	const base = new Uint32Array(size);
	const shown = new Uint32Array(size);
	const missing = new Uint8Array(size);

	const indexesOf = (wanted: (index: number) => boolean, length = size) => {
		const found = new Int32Array(length);
		let count = 0;
		for (let i = 0; i < length; i++) if (wanted(i)) found[count++] = i;
		return found.slice(0, count);
	};
	const inside = (i: number) =>
		i > width &&
		i < groundSize - width &&
		i % width > 0 &&
		i % width < width - 1;
	const painted = indexesOf((i) => material[i] !== AIR);
	const water = indexesOf(
		(i) => material[i] === WATER && inside(i),
		groundSize,
	);
	const grass = indexesOf(
		(i) => material[i] === GRASS && inside(i),
		groundSize,
	);

	const things: Thing[] = art.objectTable.map(
		([name, foot, x, y, w, h, sheetX, sheetY], i) => {
			const own = surface(w, h);
			const image = own.createImageData(w, h);
			const pixels: number[] = [];
			for (let row = 0; row < h; row++) {
				for (let column = 0; column < w; column++) {
					const place = (sheetY + row) * width + sheetX + column;
					if (numbers[place] === i + 1)
						pixels.push(row * w + column, sheetToIndex[place]);
				}
			}
			return {
				name,
				foot,
				x,
				y,
				width: w,
				height: h,
				sheetX,
				sheetY,
				number: i + 1,
				surface: own,
				image,
				colors: new Uint32Array(image.data.buffer),
				pixels: Int32Array.from(pixels),
				changed: true,
			};
		},
	);

	const groundSurface = surface(width, height);
	const groundImage = groundSurface.createImageData(width, height);
	const groundColors = new Uint32Array(groundImage.data.buffer);
	let groundDirty = true;
	let lastWin = { top: -1, bottom: -1, left: -1, right: -1 };

	// ---- light

	/** Blend the paintings. Day and night are never mixed directly, so two at a time is enough. */
	function relight(mix: Record<Light, number>) {
		const other = mix.night > 0 ? paintings.night : paintings.day;
		const b = Math.round((mix.night > 0 ? mix.night : mix.day) * 256);
		const a = 256 - b;
		const { sunset } = paintings;
		if (b === 0 || b === 256) {
			const only = b ? other : sunset;
			for (let n = 0; n < painted.length; n++) {
				const i = painted[n];
				base[i] = only[i];
				shown[i] = only[i];
			}
		} else {
			for (let n = 0; n < painted.length; n++) {
				const i = painted[n];
				const p = sunset[i];
				const q = other[i];
				// Red and blue in one go, then green. They never run into each other.
				const redBlue =
					(((p & 0xff00ff) * a + (q & 0xff00ff) * b) >>> 8) & 0xff00ff;
				const green =
					(((p >>> 8) & 0xff) * a + ((q >>> 8) & 0xff) * b) & 0xff00;
				base[i] = 0xff000000 | redBlue | green;
				shown[i] = base[i];
			}
		}
		for (const { home } of crumbs) if (missing[home]) shown[home] = hole(home);
		for (const thing of things) thing.changed = true;
		groundDirty = true;
	}

	// ---- places

	const objectAt = (name: string) =>
		things.find((thing) => thing.name === name);
	const footOf = (name: string) => objectAt(name)?.foot ?? 0;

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
			const place = (thing.sheetY + top) * width + thing.sheetX + left;
			if (numbers[place] === thing.number)
				return { index: sheetToIndex[place], thing };
		}
		const left = Math.max(
			0,
			Math.min(width - 1, column - depth.shift(row * 2, camera)),
		);
		return { index: Math.max(0, Math.min(height - 1, row)) * width + left };
	}

	/** The foot line of whatever is painted at a spot, looking a few rows down too. */
	function footAt(x: number, y: number) {
		for (const down of [0, 6, 12, 20]) {
			const thing = under(x, y + down, 0).thing;
			if (thing) return thing.foot;
		}
		return y * 2;
	}

	const isWater = (x: number, y: number) =>
		x >= 0 &&
		x < width &&
		y >= 0 &&
		y < height &&
		material[Math.floor(y) * width + Math.floor(x)] === WATER;

	/** Where in a list of pixels a row begins. */
	function rowStart(list: Int32Array, row: number) {
		let [low, high] = [0, list.length];
		while (low < high) {
			const middle = (low + high) >> 1;
			if (list[middle] < row * width) low = middle + 1;
			else high = middle;
		}
		return low;
	}

	/** A random water pixel between two rows. */
	function someWater(top: number, bottom: number) {
		const [first, last] = [rowStart(water, top), rowStart(water, bottom)];
		if (last <= first) return undefined;
		const index = water[Math.floor(random(first, last))];
		return { x: index % width, y: Math.floor(index / width) };
	}

	// ---- water and grass (wave PDE runs at half resolution so 2x HD stays 60fps)

	const waveW = (width + 1) >> 1;
	const waveH = (height + 1) >> 1;
	const waveSize = waveW * waveH;
	const waveWater = new Uint8Array(waveSize);
	for (let n = 0; n < water.length; n++) {
		const i = water[n];
		const y = Math.floor(i / width);
		const x = i - y * width;
		waveWater[(y >> 1) * waveW + (x >> 1)] = 1;
	}
	const waterCells = (() => {
		const found = new Int32Array(waveSize);
		let count = 0;
		for (let hy = 1; hy < waveH - 1; hy++) {
			const row = hy * waveW;
			for (let hx = 1; hx < waveW - 1; hx++) {
				if (waveWater[row + hx]) found[count++] = row + hx;
			}
		}
		return found.slice(0, count);
	})();
	const level = new Float32Array(waveSize);
	const speed = new Float32Array(waveSize);

	function waveRowStart(row: number) {
		let [low, high] = [0, waterCells.length];
		const target = row * waveW;
		while (low < high) {
			const middle = (low + high) >> 1;
			if (waterCells[middle] < target) low = middle + 1;
			else high = middle;
		}
		return low;
	}

	/** Push the water down or up around a spot. `x` is where it is in the painting, not on screen. */
	function ripple(x: number, y: number, push: number, radius = 4) {
		const [cx, cy] = [Math.floor(x) >> 1, Math.floor(y) >> 1];
		const r = Math.max(1, Math.round(radius / 2));
		for (let j = -r; j <= r; j++) {
			const hy = cy + j;
			if (hy <= 0 || hy >= waveH - 1) continue;
			for (let i = -r; i <= r; i++) {
				const hx = cx + i;
				if (
					hx > 0 &&
					hx < waveW - 1 &&
					i * i + j * j <= r * r &&
					waveWater[hy * waveW + hx]
				)
					level[hy * waveW + hx] += push;
			}
		}
	}

	/** Sines along the columns, worked out once a step. Doing it for every pixel is slow. */
	const swellSin = new Float32Array(width);
	const swellCos = new Float32Array(width);
	const windSin1 = new Float32Array(width);
	const windCos1 = new Float32Array(width);
	const windSin2 = new Float32Array(width);
	const windCos2 = new Float32Array(width);
	let flowParity = 0;

	function flow(
		time: number,
		{ top, bottom, left: from, right: to }: Window,
		pointer: { x: number; y: number; over: boolean },
		camera: number,
	) {
		groundDirty = true;
		flowParity ^= 1;
		const t1 = time * 1.5;
		const t2 = time * 0.55;
		for (let x = from; x < to; x++) {
			const bow = Math.sin(x * 0.0225 + time * 0.5) * 1.6;
			swellSin[x] = Math.sin(bow);
			swellCos[x] = Math.cos(bow);
			const a1 = x * 0.026 - t1;
			windSin1[x] = Math.sin(a1);
			windCos1[x] = Math.cos(a1);
			const a2 = x * 0.0085 - t2;
			windSin2[x] = Math.sin(a2);
			windCos2[x] = Math.cos(a2);
		}
		const hFrom = from >> 1;
		const hTo = (to + 1) >> 1;
		const wFirst = waveRowStart(Math.max(1, (top - 8) >> 1));
		const wLast = waveRowStart(Math.min(waveH - 1, ((bottom + 8) >> 1) + 1));
		for (let n = wFirst; n < wLast; n++) {
			const i = waterCells[n];
			const hx = i % waveW;
			if (hx < hFrom || hx >= hTo) continue;
			const own = level[i];
			const left = waveWater[i - 1] ? level[i - 1] : own;
			const right = waveWater[i + 1] ? level[i + 1] : own;
			const above = waveWater[i - waveW] ? level[i - waveW] : own;
			const below = waveWater[i + waveW] ? level[i + waveW] : own;
			speed[i] =
				(speed[i] + (left + right + above + below - 4 * own) * 0.24) * 0.982;
		}
		for (let n = wFirst; n < wLast; n++) {
			const i = waterCells[n];
			const hx = i % waveW;
			if (hx >= hFrom && hx < hTo) level[i] = (level[i] + speed[i]) * 0.996;
		}

		const first = rowStart(water, Math.max(0, top - 4));
		const last = rowStart(water, bottom + 4);
		let [row, rowSin, rowCos] = [-1, 0, 0];
		for (let n = first; n < last; n++) {
			const i = water[n];
			const y = (i / width) | 0;
			if ((y & 1) !== flowParity) continue;
			const x = i - y * width;
			if (x < from || x >= to) continue;
			if (y !== row) {
				row = y;
				rowSin = Math.sin(t1 + y * 0.21);
				rowCos = Math.cos(t1 + y * 0.21);
			}
			const hi = (y >> 1) * waveW + (x >> 1);
			const slopeX =
				hi > waveW && hi < waveSize - waveW ? level[hi - 1] - level[hi + 1] : 0;
			const slopeY =
				hi > waveW && hi < waveSize - waveW
					? level[hi - waveW] - level[hi + waveW]
					: 0;
			const swell = rowSin * swellCos[x] + rowCos * swellSin[x];
			const bendX = Math.max(
				-10,
				Math.min(10, Math.round((swell * 0.95 + slopeX * 2.2) * 2)),
			);
			const bendY = Math.max(-8, Math.min(8, Math.round(slopeY * 3.6)));
			let source = i + bendX + bendY * width;
			if (
				source < 0 ||
				source >= groundSize ||
				material[source] !== WATER ||
				x + bendX < 0 ||
				x + bendX >= width
			)
				source = i;
			const shine = (slopeX + slopeY) * 26;
			shown[i] =
				shine > 5 || shine < -5
					? shade(
							base[source],
							shine > 46 ? 46 : shine < -38 ? -38 : shine & ~3,
						)
					: base[source];
		}

		const pointerX = pointer.x - depth.shift(pointer.y * 2, camera);
		const lastBlade = rowStart(grass, bottom);
		let [gRow, gs1, gc1, gs2, gc2] = [-1, 0, 0, 0, 0];
		for (let n = rowStart(grass, top); n < lastBlade; n++) {
			const i = grass[n];
			const y = (i / width) | 0;
			if ((y & 1) !== flowParity) continue;
			const x = i - y * width;
			if (x < from || x >= to || missing[i]) continue;
			if (y !== gRow) {
				gRow = y;
				gs1 = Math.sin(y * 0.015);
				gc1 = Math.cos(y * 0.015);
				gs2 = Math.sin(y * 0.0055);
				gc2 = Math.cos(y * 0.0055);
			}
			const wind =
				windSin1[x] * gc1 +
				windCos1[x] * gs1 +
				windSin2[x] * gc2 +
				windCos2[x] * gs2;
			let bend = wind > 1.05 ? 2 : wind < -1.45 ? -2 : 0;
			const awayX = x - pointerX;
			const awayY = y - pointer.y;
			if (pointer.over && awayX * awayX + awayY * awayY < 360)
				bend = awayX > 0 ? -4 : 4;
			const source = i + bend;
			shown[i] =
				material[source] === GRASS && !missing[source]
					? wind > 1.35
						? shade(base[source], 14)
						: base[source]
					: base[i];
		}
	}

	// ---- digging and repair

	const crumbs: Crumb[] = [];
	/** Where the last hole was made, and for how long nobody has dug since. */
	let crater: { x: number; y: number } | null = null;
	let quiet = 0;

	function hole(index: number) {
		const color = base[index];
		const grassy = material[index] === GRASS;
		const keep = grassy ? 0.55 : 0.42;
		const red = (color & 255) * keep + (grassy ? 34 : 0);
		return (
			(0xff000000 |
				((((color >> 16) & 255) * keep) << 16) |
				((((color >> 8) & 255) * keep) << 8) |
				red) >>>
			0
		);
	}

	/** Knock out everything solid around a spot on screen. Returns how many pixels came loose. */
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
					crumbs.length > MOST_CRUMBS
				)
					continue;
				if (i * i + j * j > radius * radius * random(0.55, 1.05)) continue;
				const { index, thing } = under(column, row, camera);
				if (
					missing[index] ||
					material[index] === AIR ||
					material[index] === WATER
				)
					continue;
				missing[index] = 1;
				shown[index] = hole(index);
				if (thing) thing.changed = true;
				else groundDirty = true;
				loose++;
				const foot = thing ? thing.foot : row * 2;
				crumbs.push({
					home: index,
					thing,
					homeX: column - depth.shift(foot, camera),
					homeY: row,
					foot,
					x: column,
					y: row,
					speedX: i * 4 + random(-46, 46),
					speedY: -random(55, 170),
					floor: Math.min(
						height - 2,
						thing
							? Math.max(row + 4, foot / 2 + random(0, 18))
							: row + random(6, 36),
					),
					state: "flying",
					progress: 0,
					fromX: 0,
					fromY: 0,
					color: css(base[index]),
				});
			}
		}
		if (loose) {
			quiet = 0;
			crater = { x, y };
		}
		return loose;
	}

	/** Move loose pixels. `repairing` is whether the robot has arrived at the hole. */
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
						ripple(inPainting, crumb.y, 0.7, 2);
						crumb.state = "sunk";
					} else if (crumb.speedY > 85) {
						crumb.speedY *= -0.32;
						crumb.speedX *= 0.5;
					} else crumb.state = "lying";
				}
			} else if (
				mending &&
				crumb.state !== "returning" &&
				sentHome < 24 &&
				Math.random() < 0.45
			) {
				crumb.state = "returning";
				crumb.fromX = crumb.x;
				crumb.fromY = crumb.y;
				sentHome++;
			}
			if (crumb.state === "returning") {
				crumb.progress = Math.min(1, crumb.progress + seconds * 1.7);
				const part = smooth(crumb.progress);
				const arc = Math.sin(part * Math.PI);
				crumb.x =
					crumb.fromX +
					(crumb.homeX + depth.shift(crumb.foot, camera) - crumb.fromX) * part +
					arc * 16 * Math.sin(crumb.home);
				crumb.y = crumb.fromY + (crumb.homeY - crumb.fromY) * part - arc * 28;
				if (crumb.progress === 1) {
					missing[crumb.home] = 0;
					shown[crumb.home] = base[crumb.home];
					if (crumb.thing) crumb.thing.changed = true;
					else groundDirty = true;
					crumbs.splice(n, 1);
					continue;
				}
			}
			if (crumb.state !== "sunk")
				brush.rect(crumb.x, crumb.y, 2, 2, crumb.color);
		}
		if (!crumbs.length) crater = null;
	}

	// ---- drawing

	/** Copy the living pixels onto the canvases they are drawn from. */
	function refresh({ top, bottom, left, right }: Window) {
		const moved =
			top < lastWin.top ||
			bottom > lastWin.bottom ||
			left < lastWin.left ||
			right > lastWin.right;
		if (groundDirty || moved) {
			groundColors.set(
				shown.subarray(top * width, bottom * width),
				top * width,
			);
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
			lastWin = { top, bottom, left, right };
		}
		for (const thing of things) {
			if (!thing.changed || thing.y >= bottom || thing.y + thing.height <= top)
				continue;
			thing.changed = false;
			const { colors, pixels } = thing;
			for (let i = 0; i < pixels.length; i += 2)
				colors[pixels[i]] = shown[pixels[i + 1]];
			thing.surface.putImageData(thing.image, 0, 0);
		}
	}

	/** The ground, in strips: each row slides a little less than the one above it. */
	function drawGround(
		target: Surface,
		top: number,
		bottom: number,
		left: number,
		right: number,
		camera: number,
	) {
		const { canvas } = groundSurface;
		for (let row = top; row < bottom; ) {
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
				// Past the edge of the painting the ground carries on as a mirror image.
				const gap = Math.abs(slide);
				target.save();
				target.transform(-1, 0, 0, 1, slide > 0 ? slide : width * 2 + slide, 0);
				const from = slide > 0 ? 0 : width - gap;
				target.drawImage(canvas, from, row, gap, rows, from, row, gap, rows);
				target.restore();
			}
			row = end;
		}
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
		isAir: (index: number) => material[index] === AIR,
		isWaterIndex: (index: number) => material[index] === WATER,
		groundAt(column: number, row: number): "grass" | "sand" | "solid" {
			const x = Math.max(0, Math.min(width - 1, Math.round(column)));
			const y = Math.max(0, Math.min(height - 1, Math.round(row)));
			const m = material[y * width + x];
			return m === GRASS ? "grass" : m === SAND ? "sand" : "solid";
		},
		crater: () => crater,
		quiet: () => quiet,
		/** For checks. */
		count: () => ({
			missing: missing.reduce((sum, one) => sum + one, 0),
			wave: waterCells.reduce(
				(most, i) => Math.max(most, Math.abs(level[i])),
				0,
			),
		}),
	};
}
