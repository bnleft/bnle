import { surface } from "./brush";
import type { Light } from "./clock";
import { isMoonUp, sunHeight } from "./depth";
import { drawSnore } from "./residents";
import { type Scene, random, seeded } from "./scene";

/** Seconds of nobody doing anything before the sun nods off. */
const BORED = 16;

type RGB = readonly [number, number, number];
const SKY_PALETTE: Record<Light, readonly [top: RGB, mid: RGB, horizon: RGB]> =
	{
		day: [
			[66, 152, 224],
			[118, 194, 240],
			[218, 242, 248],
		],
		sunset: [
			[62, 68, 138],
			[192, 108, 138],
			[255, 194, 128],
		],
		night: [
			[20, 26, 66],
			[34, 46, 98],
			[58, 76, 132],
		],
	};

const CLOUD_PALETTE: Record<Light, readonly [hi: RGB, body: RGB, shade: RGB]> =
	{
		day: [
			[255, 252, 240],
			[242, 236, 222],
			[194, 212, 232],
		],
		sunset: [
			[255, 226, 178],
			[244, 170, 146],
			[152, 100, 138],
		],
		night: [
			[128, 148, 196],
			[84, 102, 154],
			[48, 60, 104],
		],
	};

const blend3 = (a: RGB, b: RGB, t: number): RGB => [
	Math.round(a[0] + (b[0] - a[0]) * t),
	Math.round(a[1] + (b[1] - a[1]) * t),
	Math.round(a[2] + (b[2] - a[2]) * t),
];
const toCss = ([r, g, b]: RGB) => `rgb(${r} ${g} ${b})`;

type Cloud = {
	x: number;
	y: number;
	puffs: readonly (readonly [dx: number, dy: number, rx: number, ry: number])[];
	w: number;
	h: number;
	speed: number;
};

/** Procedural HD pixel-art sky, layered drifting clouds, stars, sun/moon beams, and interactive rain. */
export function createSky(scene: Scene, omitSun = false) {
	const { layout, depth, width, horizon, brush, terrain } = scene;
	const radius = layout.sun.radius / 2;
	const wideScene = layout.kind === "wide";

	const rng = seeded(wideScene ? 101 : 202);
	const stars = Array.from({ length: wideScene ? 64 : 42 }, () => ({
		x: rng() * width,
		y: rng() * horizon * 0.68,
		beat: rng() * 6,
	}));

	// Generate fluffy layered pixel-art clouds evenly across the sky
	const cloudCount = wideScene ? 14 : 6;
	const clouds: Cloud[] = Array.from({ length: cloudCount }, (_, i) => {
		const baseX = ((i + 0.5) / cloudCount) * width + (rng() - 0.5) * 140;
		const baseY = horizon * (0.18 + rng() * 0.56);
		const big = 0.8 + rng() * 0.65;
		const puffs: [number, number, number, number][] = [
			[-52 * big, 10 * big, 34 * big, 18 * big],
			[-18 * big, -6 * big, 44 * big, 26 * big],
			[22 * big, -2 * big, 38 * big, 22 * big],
			[56 * big, 12 * big, 30 * big, 16 * big],
		];
		return {
			x: ((baseX % width) + width) % width,
			y: baseY,
			puffs,
			w: Math.round(170 * big),
			h: Math.round(70 * big),
			speed: 3.2 + (i % 3) * 1.1,
		};
	});

	const rain: { x: number; y: number; floor: number; speed: number }[] = [];
	let lookX = 0;
	let lookY = 0;
	let raining = 0;
	let rainX = 0;
	let pokes: number[] = [];

	const skySlide = () => Math.round(scene.camera * layout.depth.slide * 1.25);
	const sunSlide = () => Math.round(scene.camera * layout.depth.slide * 1.7);

	function mixPalette(
		table: Record<Light, readonly [RGB, RGB, RGB]>,
	): [RGB, RGB, RGB] {
		const { day, sunset, night } = scene.sky.mix;
		const mixColor = (idx: 0 | 1 | 2): RGB => [
			Math.round(
				table.day[idx][0] * day +
					table.sunset[idx][0] * sunset +
					table.night[idx][0] * night,
			),
			Math.round(
				table.day[idx][1] * day +
					table.sunset[idx][1] * sunset +
					table.night[idx][1] * night,
			),
			Math.round(
				table.day[idx][2] * day +
					table.sunset[idx][2] * sunset +
					table.night[idx][2] * night,
			),
		];
		return [mixColor(0), mixColor(1), mixColor(2)];
	}

	/** Stepped pixel-art sky gradient bands (matches crisp pixel art better than smooth canvas gradients). */
	function drawBackdrop() {
		const { target } = brush;
		const [topC, midC, horC] = mixPalette(SKY_PALETTE);
		const bands = 24;
		const bandH = Math.ceil(horizon / bands);
		for (let i = 0; i < bands; i++) {
			const t = i / (bands - 1);
			const col =
				t < 0.55
					? blend3(topC, midC, t / 0.55)
					: blend3(midC, horC, (t - 0.55) / 0.45);
			target.fillStyle = toCss(col);
			target.fillRect(
				scene.left,
				i * bandH,
				scene.right - scene.left,
				Math.min(bandH + 1, horizon - i * bandH),
			);
		}
	}

	function drawStars() {
		const { target } = brush;
		const { day, night } = scene.sky.mix;
		const strength = Math.max(0, 0.3 * (1 - day * 3.3) + night * 0.7);
		if (!strength) return;
		brush.offset = skySlide();
		for (const { x, y, beat } of stars) {
			const twinkle = Math.sin(scene.time * 1.5 + beat) * 0.5 + 0.5;
			target.globalAlpha = twinkle * strength;
			brush.rect(x, y, 2, 2, "#fff");
			if (twinkle > 0.94) {
				brush.rect(x - 2, y, 6, 2, "#fff");
				brush.rect(x, y - 2, 2, 6, "#fff");
			}
		}
		target.globalAlpha = 1;
		brush.offset = 0;
	}

	const wrap = (x: number) => ((x % width) + width) % width;

	function drawClouds() {
		const [hi, body, shade] = mixPalette(CLOUD_PALETTE);
		const [hiCss, bodyCss, shadeCss] = [toCss(hi), toCss(body), toCss(shade)];
		const slide = skySlide();
		brush.offset = 0;
		for (const cloud of clouds) {
			const cx = wrap(cloud.x + scene.time * cloud.speed) + slide;
			for (const ox of [cx, cx - width, cx + width]) {
				if (ox + cloud.w < scene.left || ox - cloud.w > scene.right) continue;
				// Flat-bottom cozy cumulus silhouette: shade belly, main body, bright sunlit crown
				for (const [dx, dy, rx, ry] of cloud.puffs)
					brush.ellipse(
						ox + dx,
						cloud.y + dy + 5,
						rx,
						ry * 0.85,
						shadeCss,
						horizon,
					);
				for (const [dx, dy, rx, ry] of cloud.puffs)
					brush.ellipse(ox + dx, cloud.y + dy, rx, ry, bodyCss, horizon);
				for (const [dx, dy, rx, ry] of cloud.puffs)
					brush.ellipse(
						ox + dx - 3,
						cloud.y + dy - 4,
						rx * 0.78,
						ry * 0.65,
						hiCss,
						horizon,
					);
			}
		}
	}

	function drawMoonShadow(x: number, y: number) {
		const { target } = brush;
		const curve = Math.cos(scene.sky.phase * Math.PI * 2);
		const waxing = scene.sky.phase < 0.5;
		target.fillStyle = "#7f88b4";
		target.globalAlpha = 0.82;
		for (
			let row = Math.ceil(y - radius);
			row <= y + radius && row < horizon;
			row++
		) {
			const part = 1 - ((row - y) / radius) ** 2;
			if (part <= 0) continue;
			const half = radius * Math.sqrt(part);
			const left = Math.round(waxing ? x - half : x - half * curve);
			const right = Math.round(waxing ? x + half * curve : x + half);
			if (right > left) target.fillRect(left, row, right - left, 1);
		}
		target.globalAlpha = 1;
	}

	/** Soft stepped pixel beams around the sun or moon. */
	const reach = Math.round(radius * 3.1);
	const beams = [0, 1].map((set) => {
		const layer = surface(reach * 2, reach * 2);
		const image = layer.createImageData(reach * 2, reach * 2);
		for (let row = 0; row < reach * 2; row++) {
			for (let column = 0; column < reach * 2; column++) {
				const [across, down] = [column - reach, row - reach];
				const distance = Math.hypot(across, down);
				if (distance >= reach || distance < radius) continue;
				const angle = Math.atan2(down, across) + set * 0.24;
				const beam = Math.sin(angle * 13) + 0.6 * Math.sin(angle * 5 + 1);
				if (beam < 0.55) continue;
				const fade = 1 - (distance - radius) / (reach - radius);
				image.data[(row * reach * 2 + column) * 4 + 3] =
					Math.ceil(fade * 6) * 9;
			}
		}
		layer.putImageData(image, 0, 0);
		layer.globalCompositeOperation = "source-in";
		return layer;
	});
	let beamColor = "";
	function drawBeams(x: number, y: number, color: string, strength: number) {
		if (color !== beamColor) {
			beamColor = color;
			for (const layer of beams) {
				layer.fillStyle = color;
				layer.fillRect(0, 0, reach * 2, reach * 2);
			}
		}
		const size = reach * 2;
		const [left, top] = [Math.round(x) - reach, Math.round(y) - reach];
		const rows = Math.min(size, horizon - top);
		if (rows <= 0) return;
		beams.forEach(({ canvas }, set) => {
			const turn = 0.5 + 0.5 * Math.sin(scene.time * 0.5 + set * Math.PI);
			brush.target.globalAlpha = strength * (0.35 + 0.65 * turn);
			brush.target.drawImage(canvas, 0, 0, size, rows, left, top, size, rows);
		});
		brush.target.globalAlpha = 1;
	}

	function drawSun(seconds: number, idle: number, hurrying: boolean) {
		const { target } = brush;
		const { day } = scene.sky.mix;
		const moon = isMoonUp(scene.sky.altitude);
		const asleep = idle > BORED && !hurrying;
		const x = layout.sun.x / 2 + sunSlide();
		const y =
			sunHeight(layout, scene.sky.altitude) + Math.sin(scene.time * 0.6) * 2;

		const { pointer } = scene;
		const [towardX, towardY] =
			pointer.x > 0 ? [pointer.x - x, pointer.y - horizon] : [0, 0];
		const distance = Math.hypot(towardX, towardY) || 1;
		const pull = asleep ? 0 : Math.min(1, distance / 260);
		const follow = Math.min(1, seconds * 4);
		lookX += ((towardX / distance) * pull * radius * 0.13 - lookX) * follow;
		lookY += ((towardY / distance) * pull * radius * 0.09 - lookY) * follow;

		const blink = scene.time % 5.5;
		const open = asleep
			? 0.12
			: hurrying
				? 0.35
				: blink < 0.45
					? Math.max(0.15, Math.abs(blink - 0.225) / 0.225)
					: 1;

		const glow = moon ? "#aab6ff" : day > 0.5 ? "#fff3b0" : "#ffbf5a";
		drawBeams(x, y, glow, moon ? 0.45 : 1);
		for (const [size, strength] of [
			[1.42, 0.12],
			[1.24, 0.18],
			[1.1, 0.3],
		]) {
			target.globalAlpha = strength * (1 - day * 0.35);
			brush.ellipse(x, y, radius * size, radius * size, glow, horizon);
		}
		target.globalAlpha = 1;
		brush.ellipse(x, y, radius, radius, moon ? "#e9ebf6" : "#fada5e", horizon);
		if (moon) {
			for (const [across, down, size] of [
				[-0.55, 0.42, 0.13],
				[0.6, 0.05, 0.1],
				[0.3, -0.62, 0.12],
				[-0.2, -0.7, 0.07],
				[0.5, 0.6, 0.08],
			]) {
				brush.ellipse(
					x + radius * across,
					y + radius * down,
					radius * size,
					radius * size,
					"#d3d7ea",
					horizon,
				);
			}
			drawMoonShadow(x, y);
		}
		const eyeHeight = Math.max(0.6, radius * 0.067 * open);
		for (const eye of [-0.34, 0.337])
			brush.ellipse(
				x + radius * eye + lookX,
				y - radius * 0.257 + lookY,
				radius * 0.147,
				eyeHeight,
				"#0a0a0a",
				horizon,
			);
		brush.ellipse(
			x + radius * 0.02 + lookX * 0.5,
			y + radius * 0.26 + lookY * 0.5,
			radius * 0.4,
			Math.max(1, radius * 0.062),
			moon ? "#b86a80" : "#ec6055",
			horizon,
		);
		if (asleep)
			drawSnore(brush, scene.time, x + radius * 0.8, y - radius * 0.7, 1.8);
	}

	return {
		sunSlide,

		draw(seconds: number, idle: number, hurrying: boolean) {
			drawBackdrop();
			drawStars();
			if (!omitSun) drawSun(seconds, idle, hurrying);
			drawClouds();
		},

		/** Poke the sky at a spot. A cloud rains, and enough poking makes it `"pour"`. */
		poke(x: number, y: number): "cloud" | "pour" | "sky" {
			const slide = skySlide();
			let hit = false;
			for (const cloud of clouds) {
				const cx = wrap(cloud.x + scene.time * cloud.speed) + slide;
				for (const ox of [cx, cx - width, cx + width]) {
					for (const [dx, dy, rx, ry] of cloud.puffs) {
						const nx = (x - (ox + dx)) / (rx + 8);
						const ny = (y - (cloud.y + dy)) / (ry + 8);
						if (nx * nx + ny * ny <= 1) hit = true;
					}
				}
			}
			if (!hit) return "sky";
			raining = 5;
			rainX = x;
			pokes = [...pokes.filter((time) => scene.time - time < 7), scene.time];
			if (pokes.length < 3) return "cloud";
			pokes = [];
			return "pour";
		},
		raining: () => raining > 0,

		rain(seconds: number) {
			if (raining > 0) {
				raining -= seconds;
				for (let i = 0; i < 5; i++) {
					rain.push({
						x: rainX + random(-68, 68),
						y: horizon * 0.35 + random(0, 16),
						floor: random(
							horizon + 8,
							Math.min(scene.height - 8, horizon + 350),
						),
						speed: random(300, 420),
					});
				}
			}
			for (let i = rain.length - 1; i >= 0; i--) {
				const drop = rain[i];
				drop.y += drop.speed * seconds;
				brush.rect(drop.x, drop.y, 2, 6, "#b9dcff");
				if (drop.y < drop.floor) continue;
				const x = drop.x - depth.shift(drop.floor * 2, scene.camera);
				if (terrain.isWater(x, drop.floor))
					terrain.ripple(x, drop.floor, 1.1, 3);
				else brush.rect(drop.x - 2, drop.floor, 6, 2, "#dff0ff");
				rain.splice(i, 1);
			}
		},
	};
}
