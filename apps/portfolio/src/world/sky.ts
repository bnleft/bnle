import type { Art, SpriteName } from "./art";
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
			[56, 146, 224],
			[116, 194, 242],
			[224, 246, 250],
		],
		sunset: [
			[52, 56, 128],
			[188, 98, 134],
			[255, 196, 126],
		],
		night: [
			[16, 22, 58],
			[28, 40, 88],
			[52, 70, 124],
		],
	};

const blend3 = (a: RGB, b: RGB, t: number): RGB => [
	Math.round(a[0] + (b[0] - a[0]) * t),
	Math.round(a[1] + (b[1] - a[1]) * t),
	Math.round(a[2] + (b[2] - a[2]) * t),
];
const toCss = ([r, g, b]: RGB) => `rgb(${r} ${g} ${b})`;

const CLOUD_SPRITES: readonly SpriteName[] = [
	"cloud_a",
	"cloud_b",
	"cloud_c",
	"cloud_d",
];
const FAR_ISLANDS: readonly SpriteName[] = ["far_a", "far_b", "far_c"];

type Cloud = {
	kind: number;
	x: number;
	y: number;
	w: number;
	h: number;
	speed: number;
	flip: boolean;
	far?: boolean;
};

/**
 * Hand-painted pixel-art cloud sky with distant horizon cumulus banks, twinkling stars,
 * stepped sun/moon rays, real-time sunset/night cloud palette grading, and interactive rain.
 */
export function createSky(scene: Scene, art: Art, omitSun = false) {
	const { layout, depth, width, horizon, brush, terrain } = scene;
	const radius = layout.sun.radius / 2;
	const wideScene = layout.kind === "wide";

	// Extract raw daytime cloud & distant horizon island sprites from the shared atlas and keep a fast tinted cache
	const rawClouds = CLOUD_SPRITES.map((name) => {
		const [sx, sy, sw, sh] = art.sprites[name];
		const cut = surface(sw, sh);
		cut.imageSmoothingEnabled = false;
		cut.drawImage(art.atlas, sx, sy, sw, sh, 0, 0, sw, sh);
		const tinted = surface(sw, sh);
		tinted.drawImage(cut.canvas, 0, 0);
		return { raw: cut.canvas, tinted, w: sw, h: sh };
	});
	const rawFarIslands = FAR_ISLANDS.map((name) => {
		const [sx, sy, sw, sh] = art.sprites[name];
		const cut = surface(sw, sh);
		cut.imageSmoothingEnabled = false;
		cut.drawImage(art.atlas, sx, sy, sw, sh, 0, 0, sw, sh);
		const tinted = surface(sw, sh);
		tinted.drawImage(cut.canvas, 0, 0);
		return { raw: cut.canvas, tinted, w: sw, h: sh };
	});
	const farSpecs: readonly (readonly [number, number, number, boolean])[] =
		wideScene
			? [
					[0, 120, 0.92, false],
					[1, 1020, 0.92, false],
					[2, 1860, 0.85, false],
					[1, 2440, 0.82, true],
				]
			: [
					[0, 26, 0.72, false],
					[2, 540, 0.68, false],
				];

	let lastTintKey = "";
	function refreshCloudTint() {
		const { sunset, night } = scene.sky.mix;
		const key = `${Math.round(sunset * 32)}:${Math.round(night * 32)}`;
		if (key === lastTintKey) return;
		lastTintKey = key;
		for (const item of rawClouds) {
			const ctx = item.tinted;
			ctx.globalCompositeOperation = "source-over";
			ctx.globalAlpha = 1;
			ctx.clearRect(0, 0, item.w, item.h);
			ctx.drawImage(item.raw, 0, 0);
			if (sunset > 0.02) {
				ctx.globalCompositeOperation = "source-atop";
				const grad = ctx.createLinearGradient(0, 0, 0, item.h);
				grad.addColorStop(
					0,
					`rgba(255, 204, 134, ${(sunset * 0.56).toFixed(2)})`,
				);
				grad.addColorStop(
					0.55,
					`rgba(232, 136, 132, ${(sunset * 0.52).toFixed(2)})`,
				);
				grad.addColorStop(
					1,
					`rgba(118, 68, 128, ${(sunset * 0.68).toFixed(2)})`,
				);
				ctx.fillStyle = grad;
				ctx.fillRect(0, 0, item.w, item.h);
			}
			if (night > 0.02) {
				ctx.globalCompositeOperation = "multiply";
				ctx.globalAlpha = Math.min(1, night * 0.92);
				const grad = ctx.createLinearGradient(0, 0, 0, item.h);
				grad.addColorStop(0, "#6c80ba");
				grad.addColorStop(1, "#2a386e");
				ctx.fillStyle = grad;
				ctx.fillRect(0, 0, item.w, item.h);
				ctx.globalCompositeOperation = "destination-in";
				ctx.globalAlpha = 1;
				ctx.drawImage(item.raw, 0, 0);
			}
			ctx.globalCompositeOperation = "source-over";
			ctx.globalAlpha = 1;
		}
		for (const item of rawFarIslands) {
			const ctx = item.tinted;
			ctx.globalCompositeOperation = "source-over";
			ctx.globalAlpha = 1;
			ctx.clearRect(0, 0, item.w, item.h);
			ctx.drawImage(item.raw, 0, 0);
			if (sunset > 0.02) {
				ctx.globalCompositeOperation = "source-atop";
				ctx.fillStyle = `rgba(176, 98, 124, ${(sunset * 0.55).toFixed(2)})`;
				ctx.fillRect(0, 0, item.w, item.h);
			}
			if (night > 0.02) {
				ctx.globalCompositeOperation = "source-atop";
				ctx.fillStyle = `rgba(20, 32, 82, ${(night * 0.72).toFixed(2)})`;
				ctx.fillRect(0, 0, item.w, item.h);
			}
			ctx.globalCompositeOperation = "source-over";
			ctx.globalAlpha = 1;
		}
	}

	const rng = seeded(wideScene ? 101 : 202);
	const stars = Array.from({ length: wideScene ? 72 : 44 }, () => ({
		x: rng() * width,
		y: rng() * horizon * 0.72,
		beat: rng() * 6,
	}));

	// Distant low cumulus cloud banks resting softly along the sea horizon (drawn behind the sun)
	const farCloudCount = wideScene ? 7 : 3;
	const farClouds: Cloud[] = Array.from({ length: farCloudCount }, (_, i) => {
		const kind = i % 2 === 0 ? 3 : 0; // cloud_d / cloud_a
		const scale = wideScene ? 1.15 + (i % 3) * 0.18 : 0.78 + (i % 2) * 0.16;
		const w = Math.round(rawClouds[kind].w * scale);
		const h = Math.round(rawClouds[kind].h * scale);
		return {
			kind,
			x: ((i + 0.35) / farCloudCount) * width + (rng() - 0.5) * 90,
			y: horizon - h * 0.88 + (i % 2) * 8,
			w,
			h,
			speed: 1.2 + (i % 2) * 0.4,
			flip: i % 2 === 1,
			far: true,
		};
	});

	// Drifting mid-sky painted cumulus clouds (interactive: tap to rain, 3x to rain bruhs!)
	const cloudCount = wideScene ? 11 : 5;
	const clouds: Cloud[] = Array.from({ length: cloudCount }, (_, i) => {
		const kind = i % 4;
		const scale = wideScene ? 0.72 + rng() * 0.44 : 0.58 + rng() * 0.32;
		const w = Math.round(rawClouds[kind].w * scale);
		const h = Math.round(rawClouds[kind].h * scale);
		return {
			kind,
			x:
				(((i + 0.4) / cloudCount) * width + (rng() - 0.5) * 140 + width) %
				width,
			y: horizon * (0.12 + rng() * 0.52),
			w,
			h,
			speed: 2.8 + (i % 3) * 1.1,
			flip: rng() > 0.5,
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
	const wrap = (x: number) => ((x % width) + width) % width;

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

	/** Stepped pixel-art sky gradient bands. */
	function drawBackdrop() {
		const { target } = brush;
		const [topC, midC, horC] = mixPalette(SKY_PALETTE);
		const bands = 28;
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

	function drawCloudSet(list: readonly Cloud[], alpha: number) {
		const { target } = brush;
		const slide = skySlide();
		target.save();
		target.beginPath();
		target.rect(scene.left, 0, scene.right - scene.left, horizon);
		target.clip();
		target.imageSmoothingEnabled = false;
		target.globalAlpha = alpha;
		for (const cloud of list) {
			const sprite = rawClouds[cloud.kind].tinted.canvas;
			const cx = wrap(cloud.x + scene.time * cloud.speed) + slide;
			for (const ox of [cx, cx - width, cx + width]) {
				const dx = Math.round(ox - cloud.w / 2);
				if (dx + cloud.w < scene.left || dx > scene.right) continue;
				const dy = Math.round(cloud.y);
				if (cloud.flip) {
					target.save();
					target.translate(dx + cloud.w, dy);
					target.scale(-1, 1);
					target.drawImage(sprite, 0, 0, cloud.w, cloud.h);
					target.restore();
				} else {
					target.drawImage(sprite, dx, dy, cloud.w, cloud.h);
				}
			}
		}
		target.restore();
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

	/** Pre-rendered 32-bit Bayer-dithered pixel-art sun & moon discs so the hero orb matches our painted clouds. */
	const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
	const bayer2 = (px: number, py: number) =>
		BAYER[(((py >> 1) & 3) << 2) | ((px >> 1) & 3)] / 16;
	const orbPad = 4;
	const orbSize = (Math.ceil(radius) + orbPad) * 2;
	const orbCenter = orbSize >> 1;

	function bakeOrbDisc(isMoon: boolean) {
		const layer = surface(orbSize, orbSize);
		const img = layer.createImageData(orbSize, orbSize);
		const d = img.data;
		const craters = [
			[-0.54, 0.4, 0.14],
			[0.58, 0.04, 0.11],
			[0.28, -0.6, 0.13],
			[-0.22, -0.68, 0.08],
			[0.48, 0.58, 0.09],
			[-0.64, -0.2, 0.07],
		] as const;
		const pxStep = 2;
		for (let py = 0; py < orbSize; py += pxStep) {
			for (let px = 0; px < orbSize; px += pxStep) {
				const dx = (px + 0.5 - orbCenter) / radius;
				const dy = (py + 0.5 - orbCenter) / radius;
				const dist = Math.hypot(dx, dy);
				if (dist > 1.015) continue;
				const dit = (bayer2(px, py) - 0.5) * 0.16;
				const shade = dx * 0.42 + dy * 0.82 + dit;
				let rgb: RGB;
				if (!isMoon) {
					if (dist > 0.965) {
						rgb = shade > 0.15 ? [204, 126, 36] : [242, 196, 74];
					} else if (shade < -0.52 && dist < 0.84) {
						rgb = [255, 249, 206];
					} else if (shade < -0.15) {
						rgb = [255, 232, 124];
					} else if (shade < 0.38) {
						rgb = [250, 214, 86];
					} else if (shade < 0.72) {
						rgb = [238, 178, 52];
					} else {
						rgb = [218, 140, 38];
					}
				} else {
					if (dist > 0.965) {
						rgb = shade > 0.15 ? [116, 126, 172] : [206, 214, 242];
					} else {
						// Base multi-tone pearl moon surface
						if (shade < -0.45 && dist < 0.85) rgb = [248, 250, 255];
						else if (shade < 0.18) rgb = [232, 236, 248];
						else if (shade < 0.6) rgb = [206, 212, 234];
						else rgb = [174, 184, 214];
						// Subtle sculpted pixel craters (shaded upper-left bowl, softly lit lower-right rim)
						for (const [cx, cy, cr] of craters) {
							const cdx = (dx - cx) / cr;
							const cdy = (dy - cy) / cr;
							const cd = Math.hypot(cdx, cdy);
							if (cd < 1) {
								const cShade = cdx * 0.5 + cdy * 0.7;
								rgb =
									cShade < -0.25
										? [176, 184, 214]
										: cShade > 0.48
											? [240, 244, 255]
											: [200, 208, 232];
								break;
							}
						}
					}
				}
				for (let oy = 0; oy < pxStep && py + oy < orbSize; oy++) {
					for (let ox = 0; ox < pxStep && px + ox < orbSize; ox++) {
						const idx = ((py + oy) * orbSize + (px + ox)) * 4;
						d[idx] = rgb[0];
						d[idx + 1] = rgb[1];
						d[idx + 2] = rgb[2];
						d[idx + 3] = 255;
					}
				}
			}
		}
		layer.putImageData(img, 0, 0);
		return layer.canvas;
	}
	const sunDisc = bakeOrbDisc(false);
	const moonDisc = bakeOrbDisc(true);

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
		const disc = moon ? moonDisc : sunDisc;
		const left = Math.round(x) - orbCenter;
		const top = Math.round(y) - orbCenter;
		const rows = Math.min(orbSize, horizon - top);
		if (rows > 0) {
			target.imageSmoothingEnabled = false;
			target.drawImage(disc, 0, 0, orbSize, rows, left, top, orbSize, rows);
		}
		if (moon) drawMoonShadow(x, y);
		const eyeHeight = Math.max(0.6, radius * 0.067 * open);
		for (const eye of [-0.34, 0.337]) {
			const ex = x + radius * eye + lookX;
			const ey = y - radius * 0.257 + lookY;
			brush.ellipse(
				ex,
				ey + 1.5,
				radius * 0.152,
				eyeHeight + 0.8,
				moon ? "#8d96be" : "#cf8e2c",
				horizon,
			);
			brush.ellipse(ex, ey, radius * 0.147, eyeHeight, "#141218", horizon);
		}
		const mx = x + radius * 0.02 + lookX * 0.5;
		const my = y + radius * 0.26 + lookY * 0.5;
		const mh = Math.max(1.2, radius * 0.064);
		brush.ellipse(
			mx,
			my + 1.4,
			radius * 0.4,
			mh,
			moon ? "#8e506a" : "#c7443a",
			horizon,
		);
		brush.ellipse(
			mx,
			my,
			radius * 0.4,
			mh * 0.82,
			moon ? "#b86a80" : "#ee6256",
			horizon,
		);
		if (asleep)
			drawSnore(brush, scene.time, x + radius * 0.8, y - radius * 0.7, 1.8);
	}

	function drawFarIslands() {
		const { target } = brush;
		const slide = depth.shift(layout.horizon, scene.camera);
		target.save();
		target.beginPath();
		target.rect(scene.left, 0, scene.right - scene.left, horizon);
		target.clip();
		target.imageSmoothingEnabled = false;
		target.globalAlpha = 0.88;
		for (const [idx, fx, scale, flip] of farSpecs) {
			const item = rawFarIslands[idx];
			const dw = Math.round(item.w * scale);
			const dh = Math.round(item.h * scale);
			const dx = Math.round(fx + slide);
			if (dx + dw < scene.left || dx > scene.right) continue;
			const dy = horizon - dh + 3;
			if (flip) {
				target.save();
				target.translate(dx + dw, dy);
				target.scale(-1, 1);
				target.drawImage(item.tinted.canvas, 0, 0, dw, dh);
				target.restore();
			} else {
				target.drawImage(item.tinted.canvas, dx, dy, dw, dh);
			}
		}
		target.restore();
	}

	return {
		sunSlide,

		draw(seconds: number, idle: number, hurrying: boolean) {
			refreshCloudTint();
			drawBackdrop();
			drawStars();
			// Distant horizon cumulus bank sits softly behind the sun/moon for atmospheric depth
			drawCloudSet(farClouds, 0.58);
			if (!omitSun) drawSun(seconds, idle, hurrying);
			drawCloudSet(clouds, 0.96);
			// Distant misty archipelago silhouettes sit cleanly right on the sea horizon!
			drawFarIslands();
		},

		/** Poke the sky at a spot. A cloud rains, and enough poking makes it `"pour"`. */
		poke(x: number, y: number): "cloud" | "pour" | "sky" {
			const slide = skySlide();
			let hit = false;
			for (const cloud of [...clouds, ...farClouds]) {
				const cx = wrap(cloud.x + scene.time * cloud.speed) + slide;
				for (const ox of [cx, cx - width, cx + width]) {
					const dx = (x - ox) / (cloud.w * 0.48 + 8);
					const dy = (y - (cloud.y + cloud.h * 0.55)) / (cloud.h * 0.48 + 8);
					if (dx * dx + dy * dy <= 1) hit = true;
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
