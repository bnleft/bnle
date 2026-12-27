import type { Art } from "./art";
import { surface } from "./brush";
import type { Light } from "./clock";
import { isMoonUp, sunHeight } from "./depth";
import { drawSnore } from "./residents";
import { type Scene, random, seeded } from "./scene";

const LIGHTS: readonly Light[] = ["sunset", "day", "night"];
/** Extra sky past each edge of the painting, for when the view slides. */
const MARGIN = 192;
/** Seconds of nobody doing anything before the sun nods off. */
const BORED = 16;

export function createSky(scene: Scene, art: Art, omitSun = false) {
	const { layout, depth, width, horizon, brush, terrain } = scene;
	const radius = layout.sun.radius / 2;
	const wideScene = layout.kind === "wide";

	const skies = {} as Record<Light, HTMLCanvasElement>;
	for (const light of LIGHTS) {
		const painting = art.sky[light];
		const rows = painting.naturalHeight;
		const target = surface(width + MARGIN * 2, rows);
		target.drawImage(painting, MARGIN, 0);
		target.scale(-1, 1);
		target.drawImage(painting, 0, 0, MARGIN, rows, -MARGIN, 0, MARGIN, rows);
		target.drawImage(
			painting,
			width - MARGIN,
			0,
			MARGIN,
			rows,
			-(width + MARGIN * 2),
			0,
			MARGIN,
			rows,
		);
		skies[light] = target.canvas;
	}
	const cloudReader = surface(width, art.cloud.sunset.naturalHeight);
	cloudReader.drawImage(art.cloud.sunset, 0, 0);
	const cloudPixels = cloudReader.getImageData(
		0,
		0,
		width,
		art.cloud.sunset.naturalHeight,
	);

	const starRandom = seeded(wideScene ? 101 : 202);
	const stars = Array.from({ length: wideScene ? 46 : 34 }, () => ({
		x: starRandom() * width,
		y: starRandom() * horizon * 0.6,
		beat: starRandom() * 6,
	}));
	const rain: { x: number; y: number; floor: number; speed: number }[] = [];
	const drift = () => (scene.time * 3.2) % width;
	let lookX = 0;
	let lookY = 0;
	let raining = 0;
	let rainX = 0;
	let pokes: number[] = [];

	const skySlide = () => Math.round(scene.camera * layout.depth.slide * 1.25);
	const sunSlide = () => Math.round(scene.camera * layout.depth.slide * 1.7);
	/** Draw all three paintings on top of each other, as strong as the light asks for. */
	function blend(pictures: Record<Light, CanvasImageSource>, x: number) {
		const { target } = brush;
		for (const light of LIGHTS) {
			const strength = light === "sunset" ? 1 : scene.sky.mix[light];
			if (!strength) continue;
			target.globalAlpha = strength;
			target.drawImage(pictures[light], x, 0);
		}
		target.globalAlpha = 1;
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

	/** The unlit part of the moon, as it really is tonight. */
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

	/** Soft beams around the sun or moon: two sets that take turns, so the light seems to breathe. */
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
				// In steps, so the beams have edges like everything else here.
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

	const wrap = (x: number) => ((x % width) + width) % width;

	return {
		sunSlide,

		draw(seconds: number, idle: number, hurrying: boolean) {
			blend(skies, skySlide() - MARGIN);
			drawStars();
			if (!omitSun) drawSun(seconds, idle, hurrying);
			const x = wrap(Math.round(drift()) + skySlide());
			blend(art.cloud, x);
			blend(art.cloud, x - width);
		},

		/** Poke the sky at a spot. A cloud rains, and enough poking makes it `"pour"`. */
		poke(x: number, y: number): "cloud" | "pour" | "sky" {
			const column = wrap(Math.floor(x) - Math.round(drift()) - skySlide());
			let cloud = false;
			for (let j = -12; j <= 12; j += 6) {
				for (let i = -12; i <= 12; i += 6) {
					if (
						cloudPixels.data[
							((Math.floor(y) + j) * width + column + i) * 4 + 3
						] > 0
					)
						cloud = true;
				}
			}
			if (!cloud) return "sky";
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
					terrain.ripple(x, drop.floor, 1.1, 2);
				else brush.rect(drop.x - 2, drop.floor, 6, 2, "#dff0ff");
				rain.splice(i, 1);
			}
		},
	};
}
