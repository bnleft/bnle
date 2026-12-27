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

const MOST_CRUMBS = 3500;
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
	const size = groundSize + width * sheetHeight;

	const read = (image: HTMLImageElement) => {
		const reader = surface(width, image.naturalHeight);
		reader.drawImage(image, 0, 0);
		return new Uint32Array(
			reader.getImageData(0, 0, width, image.naturalHeight).data.buffer,
		);
	};
	// Plain loops from here on: there are over a million pixels, and callbacks make visitors wait.
	const numbers = new Uint8Array(width * sheetHeight);
	const numberColors = read(art.objectNumbers);
	for (let i = 0; i < numbers.length; i++)
		numbers[i] = Math.round((numberColors[i] & 255) / 5);
	const material = new Uint8Array(size);
	const materialColors = read(art.materials);
	for (let i = 0; i < groundSize; i++)
		material[i] = Math.round((materialColors[i] & 255) / 30);
	for (let i = 0; i < numbers.length; i++)
		if (numbers[i]) material[groundSize + i] = SOLID;

	const painting = (light: Light, layers: { ground: Lit; objects: Lit }) => {
		const colors = new Uint32Array(size);
		colors.set(read(layers.ground[light]));
		colors.set(read(layers.objects[light]), groundSize);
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
						pixels.push(row * w + column, groundSize + place);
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
				return { index: groundSize + place, thing };
		}
		const left = Math.max(
			0,
			Math.min(width - 1, column - depth.shift(row * 2, camera)),
		);
		return { index: Math.max(0, Math.min(height - 1, row)) * width + left };
	}

	/** The foot line of whatever is painted at a spot, looking a few rows down too. */
	function footAt(x: number, y: number) {
		for (const down of [0, 3, 6, 10]) {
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

	// ---- water and grass

	const level = new Float32Array(groundSize);
	const speed = new Float32Array(groundSize);

	/** Push the water down or up around a spot. `x` is where it is in the painting, not on screen. */
	function ripple(x: number, y: number, push: number, radius = 2) {
		const [column, row] = [Math.floor(x), Math.floor(y)];
		for (let j = -radius; j <= radius; j++) {
			for (let i = -radius; i <= radius; i++) {
				if (i * i + j * j <= radius * radius && isWater(column + i, row + j))
					level[(row + j) * width + column + i] += push;
			}
		}
	}

	/** Sines along the columns, worked out once a step. Doing it for every pixel is slow. */
	const swellSin = new Float32Array(width);
	const swellCos = new Float32Array(width);

	function flow(
		time: number,
		{ top, bottom, left: from, right: to }: Window,
		pointer: { x: number; y: number; over: boolean },
		camera: number,
	) {
		for (let x = from; x < to; x++) {
			const bow = Math.sin(x * 0.045 + time * 0.5) * 1.6;
			swellSin[x] = Math.sin(bow);
			swellCos[x] = Math.cos(bow);
		}
		const first = rowStart(water, Math.max(0, top - 4));
		const last = rowStart(water, bottom + 4);
		for (let n = first; n < last; n++) {
			const i = water[n];
			const x = i % width;
			if (x < from || x >= to) continue;
			const own = level[i];
			const left = material[i - 1] === WATER ? level[i - 1] : own;
			const right = material[i + 1] === WATER ? level[i + 1] : own;
			const above = material[i - width] === WATER ? level[i - width] : own;
			const below = material[i + width] === WATER ? level[i + width] : own;
			speed[i] =
				(speed[i] + (left + right + above + below - 4 * own) * 0.24) * 0.982;
		}
		for (let n = first; n < last; n++) {
			const i = water[n];
			const x = i % width;
			if (x >= from && x < to) level[i] = (level[i] + speed[i]) * 0.996;
		}
		let [row, rowSin, rowCos] = [-1, 0, 0];
		for (let n = first; n < last; n++) {
			const i = water[n];
			const y = Math.floor(i / width);
			const x = i - y * width;
			if (x < from || x >= to) continue;
			if (y !== row) {
				row = y;
				rowSin = Math.sin(time * 1.5 + y * 0.42);
				rowCos = Math.cos(time * 1.5 + y * 0.42);
			}
			const slopeX = level[i - 1] - level[i + 1];
			const slopeY = level[i - width] - level[i + width];
			const swell = rowSin * swellCos[x] + rowCos * swellSin[x];
			const bendX = Math.max(
				-6,
				Math.min(6, Math.round(swell * 0.95 + slopeX * 2.2)),
			);
			const bendY = Math.max(-5, Math.min(5, Math.round(slopeY * 1.8)));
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
		for (let n = rowStart(grass, top); n < lastBlade; n++) {
			const i = grass[n];
			const y = Math.floor(i / width);
			const x = i - y * width;
			if (x < from || x >= to || missing[i]) continue;
			const wind =
				Math.sin(x * 0.052 - time * 1.5 + y * 0.03) +
				Math.sin(x * 0.017 - time * 0.55 + y * 0.011);
			let bend = wind > 1.05 ? 1 : wind < -1.45 ? -1 : 0;
			const awayX = x - pointerX;
			const awayY = y - pointer.y;
			if (pointer.over && awayX * awayX + awayY * awayY < 90)
				bend = awayX > 0 ? -2 : 2;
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
					speedX: i * 4 + random(-26, 26),
					speedY: -random(30, 95),
					floor: Math.min(
						height - 2,
						thing
							? Math.max(row + 2, foot / 2 + random(0, 9))
							: row + random(3, 20),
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
				crumb.speedY += 230 * seconds;
				crumb.speedX -= lean * 260 * seconds;
				crumb.x += crumb.speedX * seconds;
				crumb.y += crumb.speedY * seconds;
				if (crumb.speedY > 0 && crumb.y >= crumb.floor) {
					crumb.x = Math.max(1, Math.min(width - 2, crumb.x));
					crumb.y = crumb.floor;
					const inPainting = crumb.x - depth.shift(crumb.y * 2, camera);
					if (isWater(inPainting, crumb.y)) {
						ripple(inPainting, crumb.y, 0.7, 1);
						crumb.state = "sunk";
					} else if (crumb.speedY > 45) {
						crumb.speedY *= -0.32;
						crumb.speedX *= 0.5;
					} else crumb.state = "lying";
				}
			} else if (
				mending &&
				crumb.state !== "returning" &&
				sentHome < 9 &&
				Math.random() < 0.35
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
					arc * 8 * Math.sin(crumb.home);
				crumb.y = crumb.fromY + (crumb.homeY - crumb.fromY) * part - arc * 14;
				if (crumb.progress === 1) {
					missing[crumb.home] = 0;
					shown[crumb.home] = base[crumb.home];
					if (crumb.thing) crumb.thing.changed = true;
					crumbs.splice(n, 1);
					continue;
				}
			}
			if (crumb.state !== "sunk")
				brush.rect(crumb.x, crumb.y, 1, 1, crumb.color);
		}
		if (!crumbs.length) crater = null;
	}

	// ---- drawing

	/** Copy the living pixels onto the canvases they are drawn from. */
	function refresh({ top, bottom, left, right }: Window) {
		groundColors.set(shown.subarray(top * width, bottom * width), top * width);
		groundSurface.putImageData(
			groundImage,
			0,
			0,
			left,
			top,
			right - left,
			bottom - top,
		);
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
		camera: number,
	) {
		const { canvas } = groundSurface;
		for (let row = top; row < bottom; ) {
			const slide = depth.shift(row * 2, camera);
			let end = row + 1;
			while (end < bottom && depth.shift(end * 2, camera) === slide) end++;
			const rows = end - row;
			target.drawImage(canvas, 0, row, width, rows, slide, row, width, rows);
			if (slide) {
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

	const visible = (top: number, bottom: number) =>
		things.filter((thing) => thing.y < bottom && thing.y + thing.height > top);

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
			wave: water.reduce((most, i) => Math.max(most, Math.abs(level[i])), 0),
		}),
	};
}
