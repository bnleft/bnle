import type { Art } from "./art";
import { type Surface, createBrush, surface } from "./brush";
import { drawBruh } from "./residents";
import { type Scene, pick, random } from "./scene";

const PEEK_SECONDS = 5.5;
/** How far a plant at the right edge may slide in. Any further and it covers the last sign. */
const FRAME_SLIDE = 9;

/** What is right in front of us: plants that slide past faster than the world, and now and then a face. */
export function createForeground(scene: Scene, art: Art) {
	const { layout, width, height } = scene;
	const wideScene = layout.kind === "wide";
	/** Rows at the bottom of the picture that the close-up plants reach. */
	const ROWS = wideScene ? 180 : 120;
	const layer = surface(width, ROWS);
	const brush = createBrush(layer);
	const plants = layout.plants.map(([plant, x, sink]) => {
		const [from, size] = art.plants.cuts[plant];
		const cut = surface(size, art.plants.height);
		cut.drawImage(art.plants.sheet, -from, 0);
		return {
			plant,
			x,
			width: size,
			height: art.plants.height,
			sink: Math.round(art.plants.height * sink),
			picture: cut.canvas,
		};
	});
	/** Counts down to the next peek, then below zero while it lasts. */
	const peekCycle = 19;
	let untilPeek =
		scene.time > 0 ? peekCycle - PEEK_SECONDS - (scene.time % peekCycle) : 6;
	let peekX =
		untilPeek < 0
			? layout.peeks[Math.floor(scene.time / peekCycle) % layout.peeks.length]
			: 0;
	let raised = 0;

	return {
		peekNow() {
			untilPeek = 0;
		},
		raised: () => raised,

		draw(target: Surface, seconds: number) {
			if (scene.bottom <= height - ROWS) return;
			const slide = -Math.round(scene.camera * (wideScene ? 0.3 : 0.5));
			layer.setTransform(1, 0, 0, 1, 0, 0);
			layer.clearRect(0, 0, width, ROWS);
			layer.setTransform(1, 0, 0, 1, 0, ROWS - height);

			untilPeek -= seconds;
			if (untilPeek < -PEEK_SECONDS) untilPeek = random(9, 18);
			if (untilPeek < 0) {
				if (!peekX) peekX = pick(layout.peeks);
				raised = Math.min(
					1,
					-untilPeek * 1.6,
					(PEEK_SECONDS + untilPeek) * 1.6,
				);
				const radius = wideScene ? 46 : 30;
				brush.offset = slide;
				drawBruh(
					brush,
					peekX * 2,
					(height + radius * 2 - raised * radius * 1.45) * 2,
					radius,
					Math.sin(scene.time * 0.8) * 0.07,
				);
			} else {
				peekX = 0;
				raised = 0;
			}

			for (const plant of plants) {
				const top = height - plant.height + plant.sink;
				let left = plant.x + slide;
				// Plants that frame the picture never slide away from its edge.
				if (plant.x < 0) left = Math.min(-5, left);
				else if (plant.x + plant.width > width)
					left = Math.max(width - plant.width + 5, plant.x - FRAME_SLIDE, left);
				const slices = 8;
				const stiff = plant.plant === 2;
				for (let i = 0; i < slices; i++) {
					const from = Math.round((i * plant.height) / slices);
					const rows = Math.round(((i + 1) * plant.height) / slices) - from;
					const bend = stiff
						? 0
						: ((slices - i) / slices) * (plant.plant === 1 ? 2.4 : 1.3);
					const sway = Math.round(
						Math.sin(scene.time * 1.1 + plant.x + i * 0.35) * bend,
					);
					layer.drawImage(
						plant.picture,
						0,
						from,
						plant.width,
						rows,
						left + sway,
						top + from,
						plant.width,
						rows,
					);
				}
			}

			layer.setTransform(1, 0, 0, 1, 0, 0);
			layer.globalCompositeOperation = "source-atop";
			const { night, sunset } = scene.sky.mix;
			for (const [color, strength] of [
				["#141c4a", night * 0.62],
				["#7a2f5a", sunset * 0.3],
			] as const) {
				if (strength <= 0.01) continue;
				layer.globalAlpha = strength;
				layer.fillStyle = color;
				layer.fillRect(0, 0, width, ROWS);
			}
			layer.globalAlpha = 1;
			layer.globalCompositeOperation = "source-over";
			target.drawImage(layer.canvas, 0, height - ROWS);
		},
	};
}
