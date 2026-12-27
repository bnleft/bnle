import type { Art, SpriteName } from "./art";
import { type Surface, createBrush, surface } from "./brush";
import { drawBruh } from "./residents";
import { type Scene, pick, random, windAt } from "./scene";

const PEEK_SECONDS = 5.5;
/** How far a plant at the right edge may slide in. Any further and it covers the last sign. */
const FRAME_SLIDE = 9;
const FG_SPRITES: readonly SpriteName[] = ["fg_1", "fg_2", "fg_3", "fg_4"];

/** What is right in front of us: four distinct hand-painted botanical clusters, and now and then a peeking face. */
export function createForeground(scene: Scene, art: Art) {
	const { layout, width, height } = scene;
	const wideScene = layout.kind === "wide";
	/** Rows at the bottom of the picture that the close-up plants reach. */
	const ROWS = wideScene ? 140 : 110;
	const layer = surface(width, ROWS);
	const brush = createBrush(layer);
	const plants = layout.plants.map(([variant, x, sink]) => {
		const name = FG_SPRITES[variant % FG_SPRITES.length];
		const [psx, psy, psw, psh] = art.sprites[name];
		const pw = psw;
		const ph = psh;
		const cut = surface(pw, ph);
		cut.imageSmoothingEnabled = false;
		if (variant >= FG_SPRITES.length) {
			cut.translate(pw, 0);
			cut.scale(-1, 1);
		}
		cut.drawImage(art.atlas, psx, psy, psw, psh, 0, 0, pw, ph);
		return {
			variant,
			x,
			width: pw,
			height: ph,
			sink: Math.round(ph * sink),
			picture: cut.canvas,
		};
	});
	/** Counts down to the next peek, then below zero while it lasts. Always starts below the frame so it rises smoothly. */
	let untilPeek = scene.time > 0 ? 3 + ((19 - (scene.time % 19)) % 12) : 6;
	let peekX = 0;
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
				if (plant.x < 0) left = Math.min(-5, left);
				else if (plant.x + plant.width > width)
					left = Math.max(width - plant.width + 5, plant.x - FRAME_SLIDE, left);
				const slices = 8;
				const breeze = windAt(plant.x + plant.width * 0.5, scene.time, width);
				for (let i = 0; i < slices; i++) {
					const from = Math.round((i * plant.height) / slices);
					const rows = Math.round(((i + 1) * plant.height) / slices) - from;
					const flex = (slices - i) / slices;
					const sway = Math.round(
						breeze * 2.6 * flex +
							Math.sin(scene.time * 1.4 + plant.x * 0.04 + i * 0.38) *
								(0.7 + breeze * 1.1) *
								flex,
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
			if (sunset > 0.01) {
				layer.globalAlpha = sunset * 0.34;
				layer.fillStyle = "#6c2a54";
				layer.fillRect(0, 0, width, ROWS);
			}
			if (night > 0.01) {
				layer.globalAlpha = night * 0.64;
				layer.fillStyle = "#101b4a";
				layer.fillRect(0, 0, width, ROWS);
			}
			layer.globalAlpha = 1;
			layer.globalCompositeOperation = "source-over";
			target.drawImage(layer.canvas, 0, height - ROWS);
		},
	};
}
