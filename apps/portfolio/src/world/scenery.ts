import { type ProjectId, profiles, projects } from "@/data/links";
import type { Art } from "./art";
import { surface } from "./brush";
import { BOARD_HEIGHT, type Point, signSize } from "./layout";
import { drawWord, wordWidth } from "./letters";
import { studioLogo } from "./logo";
import { along, drawBruh, drawShadow } from "./residents";
import type { Robots } from "./robots";
import {
	type Scene,
	pick,
	random,
	seeded,
	thereAndBack,
	windAt,
} from "./scene";

const FIRE = [
	"",
	"#5b2333",
	"#a8323a",
	"#e0532f",
	"#f5862e",
	"#fbb740",
	"#fde58a",
	"#fff6d0",
];
const ARCADE = ["#ec5a4e", "#fada5e", "#5ad1c5", "#c8f23c", "#fff1d6"];
const WARM = "#fcf2bb";
const WARM_SPILL = "#e6974d";

export type Sign = {
	id: ProjectId;
	x: number;
	y: number;
	width: number;
	height: number;
	board: HTMLCanvasElement;
	/** Belongs to Left Automated, and has a black board. */
	studio: boolean;
};

/** Hand-crafted 2x HD pixel-art icons for the wooden navigation signpost. */
const PROFILE_GLYPHS: Record<string, string[]> = {
	github: [
		"....###......###....",
		"...#####....#####...",
		"...##############...",
		"..################..",
		".##################.",
		".##################.",
		"####################",
		"####################",
		"####################",
		"####################",
		".##################.",
		".##################.",
		"..################..",
		"...##############...",
		"#....##########.....",
		"###..##########.....",
		".##############.....",
		"...############.....",
		".....####..####.....",
		".....####..####.....",
	],
	linkedin: [
		"..################..",
		".##################.",
		"####################",
		"###...##############",
		"###...##############",
		"####################",
		"###...##...####...##",
		"###...##..######..##",
		"###...##..##..##..##",
		"###...##..##..##..##",
		"###...##..##..##..##",
		"###...##..##..##..##",
		"###...##..##..##..##",
		"###...##..##..##..##",
		"####################",
		".##################.",
		"..################..",
	],
	x: [
		"#######.........###.",
		".##..###.......###..",
		"..##..###.....###...",
		"...##..###...###....",
		"....##..###.###.....",
		".....##..#####......",
		"......##..###.......",
		"......######........",
		".....###..###.......",
		"....###....###......",
		"...###..##..###.....",
		"..###....##..###....",
		".###......##..###...",
		"###........##..###..",
		"##..........#######.",
	],
	kaggle: [
		"####............",
		"####............",
		"####............",
		"####............",
		"####.......#####",
		"####......#####.",
		"####.....#####..",
		"####....#####...",
		"####...#####....",
		"###########.....",
		"##########......",
		"####..#####.....",
		"####...#####....",
		"####....#####...",
		"####.....#####..",
		"####......#####.",
		"####.......#####",
	],
	huggingface: [
		"......##########......",
		"....##############....",
		"...################...",
		"..##################..",
		".####################.",
		".####...######...####.",
		".###.###.####.###.###.",
		".####################.",
		".###.############.###.",
		".#####..........#####.",
		".######.######.######.",
		"..###..########..###..",
		".#.#.#..######..#.#.#.",
		"##.#.##.######.##.#.##",
		"##.#.##..####..##.#.##",
		"#######........#######",
		".######........######.",
		"..####..........####..",
	],
};

/** Snap semi-transparent SVG edge pixels so downsampled logos stay crisp pixel art. */
function crispIcon(icon: HTMLImageElement, size = 28) {
	const tile = surface(size, size);
	tile.imageSmoothingQuality = "high";
	tile.drawImage(icon, 0, 0, size, size);
	const image = tile.getImageData(0, 0, size, size);
	const { data } = image;
	for (let i = 0; i < data.length; i += 4)
		data[i + 3] = (data[i + 3] ?? 0) >= 115 ? 255 : 0;
	tile.putImageData(image, 0, 0);
	return tile.canvas;
}

/** Paint each sign board once at 2x HD with tactile wood-grain or riveted-steel textures that match the world. */
function paintSigns(scene: Scene, art: Art): Sign[] {
	return projects.map(({ id, name, studio }) => {
		const { width, height } = signSize(name);
		const board = surface(width, BOARD_HEIGHT);
		const fill = (
			x: number,
			y: number,
			w: number,
			h: number,
			color: string,
		) => {
			board.fillStyle = color;
			board.fillRect(x, y, w, h);
		};
		const rim = studio ? "#141724" : "#2b1a16";
		// Rounded outer ink silhouette
		fill(3, 0, width - 6, BOARD_HEIGHT, rim);
		fill(1, 1, width - 2, BOARD_HEIGHT - 2, rim);
		fill(0, 3, width, BOARD_HEIGHT - 6, rim);

		if (studio) {
			// Industrial beveled dark-steel frame echoing the Left Automated factory & bots
			fill(3, 2, width - 6, BOARD_HEIGHT - 4, "#4b5466");
			fill(2, 3, width - 4, BOARD_HEIGHT - 6, "#4b5466");
			fill(4, 2, width - 8, 2, "#78849b");
			fill(3, BOARD_HEIGHT - 4, width - 6, 2, "#2b3142");
			fill(width - 4, 4, 2, BOARD_HEIGHT - 8, "#2b3142");
			// Brushed obsidian face plate
			fill(5, 5, width - 10, BOARD_HEIGHT - 10, "#161922");
			fill(5, 5, width - 10, 2, "#0e1017");
			fill(6, 9, width - 12, 2, "#1e2230");
			fill(6, BOARD_HEIGHT - 8, width - 12, 2, "#242938");
			// Four brass corner rivets matching the studio robots
			for (const [rx, ry] of [
				[4, 4],
				[width - 7, 4],
				[4, BOARD_HEIGHT - 7],
				[width - 7, BOARD_HEIGHT - 7],
			] as const) {
				fill(rx, ry, 3, 3, "#7d4d22");
				fill(rx, ry, 2, 2, "#c78a47");
				fill(rx, ry, 1, 1, "#edc182");
			}
		} else {
			// Hand-crafted warm oak timber frame matching the wooden signpost & fences
			fill(3, 2, width - 6, BOARD_HEIGHT - 4, "#9c6338");
			fill(2, 3, width - 4, BOARD_HEIGHT - 6, "#9c6338");
			fill(4, 2, width - 8, 2, "#c78d56");
			fill(3, BOARD_HEIGHT - 4, width - 6, 2, "#5c351f");
			fill(width - 4, 4, 2, BOARD_HEIGHT - 8, "#724528");
			// Subtle wood grain notches on the outer frame
			for (let gx = 16; gx < width - 18; gx += 22) {
				fill(gx, 3, 8, 1, "#824e2b");
				fill(gx + 6, BOARD_HEIGHT - 5, 9, 1, "#4a2918");
			}
			// Warm weathered birch/parchment plank inset with horizontal grain bands
			fill(5, 5, width - 10, BOARD_HEIGHT - 10, "#eed6a6");
			fill(5, 5, width - 10, 2, "#c9a570");
			fill(5, 11, width - 10, 3, "#f4e1b8");
			fill(5, 22, width - 10, 2, "#e3c58e");
			fill(5, 31, width - 10, 2, "#e5c894");
			fill(5, BOARD_HEIGHT - 7, width - 10, 2, "#d4b27c");
			// Four tiny hammered iron corner nails
			for (const [nx, ny] of [
				[5, 5],
				[width - 8, 5],
				[5, BOARD_HEIGHT - 8],
				[width - 8, BOARD_HEIGHT - 8],
			] as const) {
				fill(nx, ny, 3, 3, "#4a332a");
				fill(nx, ny, 2, 2, "#755748");
				fill(nx, ny, 1, 1, "#a68976");
			}
		}

		if (id === "left") {
			// 2x HD studio face icon
			fill(11, 7, 22, 28, studioLogo.black);
			fill(8, 10, 28, 22, studioLogo.black);
			fill(9, 8, 26, 26, studioLogo.black);
			fill(13, 14, 6, 6, studioLogo.cream);
			fill(25, 14, 6, 6, studioLogo.red);
			fill(15, 25, 14, 3, studioLogo.cream);
		} else if (id === "bruhs") {
			// Crisp 2x HD pixel-art bruh face matching the residents.
			const [cx, cy, r] = [22, 21, 13];
			for (let row = -r; row <= r; row++) {
				for (let col = -r; col <= r; col++) {
					const dist = Math.hypot(col, row);
					if (dist > r + 0.2) continue;
					let color = "#fada5e";
					if (dist > r - 1.5) color = row < 2 ? "#8a5a22" : "#5a361a";
					else if (col * 0.4 + row > 6) color = "#d49931";
					else if (col * 0.4 + row < -7) color = "#fff6be";
					fill(cx + col, cy + row, 1, 1, color);
				}
			}
			fill(15, 18, 5, 2, "#141210");
			fill(24, 18, 5, 2, "#141210");
			fill(17, 25, 10, 2, "#ec5a4e");
		} else {
			board.drawImage(crispIcon(art.icons[id], 28), 8, 7);
		}
		if (!studio) {
			board.fillStyle = "#f9edd0";
			drawWord((x, y) => board.fillRect(x, y, 1, 1), name, 42, 14);
		}
		board.fillStyle = studio ? "#fffaea" : "#2b2038";
		drawWord((x, y) => board.fillRect(x, y, 1, 1), name, 42, 13);
		const [x, y] = scene.layout.signs[id];
		return {
			id,
			x,
			y,
			width,
			height,
			board: board.canvas,
			studio: Boolean(studio),
		};
	});
}

type PaintedPlank = {
	x: number;
	y: number;
	normal: HTMLCanvasElement;
	lit: HTMLCanvasElement;
};

/** Tilt a pixel sprite along a plank angle by shifting each column vertically — keeps every stem crisp. */
function shear(source: HTMLCanvasElement, angle: number) {
	const [w, h] = [source.width, source.height];
	const slope = Math.tan(angle);
	const drop = Math.ceil((w / 2) * Math.abs(slope));
	const out = surface(w, h + drop * 2);
	for (let x = 0; x < w; x++) {
		const dy = Math.round((x - w / 2) * slope);
		out.drawImage(source, x, 0, 1, h, x, drop + dy, 1, h);
	}
	return out.canvas;
}

/** Paint each navigation signpost label in 2x HD crisp pixel art, sheared to match its wooden plank angle. */
function paintPlanks(scene: Scene): PaintedPlank[] {
	return profiles.map((profile, i) => {
		const [x, y, tilt] = scene.layout.planks[i] ?? [0, 0, 0, 0];
		const label = profile.name === "X" ? "" : profile.name;
		const glyph = PROFILE_GLYPHS[profile.icon] ?? [];
		const glyphW = glyph[0]?.length ?? 0;
		const glyphH = glyph.length;
		const gap = label && glyphW ? 6 : 0;
		const textW = label ? wordWidth(label) : 0;
		const pad = 4;
		const w = glyphW + gap + textW + pad * 2;
		const h = 30;
		const angle = (tilt * Math.PI) / 180;

		const make = (fg: string, shadow: string) => {
			const flat = surface(w, h);
			const drawGlyph = (color: string, dy: number) => {
				flat.fillStyle = color;
				const gy = Math.floor((h - glyphH) / 2) + dy;
				glyph.forEach((row, r) => {
					for (let c = 0; c < row.length; c++) {
						if (row[c] === "#") flat.fillRect(pad + c, gy + r, 1, 1);
					}
				});
			};
			drawGlyph(shadow, 2);
			drawGlyph(fg, 0);
			if (label) {
				const tx = pad + glyphW + gap;
				const ty = Math.floor((h - 16) / 2);
				flat.fillStyle = shadow;
				drawWord((px, py) => flat.fillRect(px, py, 1, 1), label, tx, ty + 2);
				flat.fillStyle = fg;
				drawWord((px, py) => flat.fillRect(px, py, 1, 1), label, tx, ty);
			}
			return shear(flat.canvas, angle);
		};

		return {
			x: x / 2,
			y: y / 2,
			normal: make("#f5e5c4", "#3b1e12"),
			lit: make("#fada5e", "#261208"),
		};
	});
}

export function createScenery(
	scene: Scene,
	art: Art,
	robots: Robots,
	omitRoaming = false,
) {
	const { layout, depth, terrain, brush } = scene;
	const wideScene = layout.kind === "wide";
	/** Both worlds run at 2x HD pixel density, with wide at 1.5x over tall. */
	const grand = wideScene ? 3 : 2;
	const signs = paintSigns(scene, art);
	const planks = paintPlanks(scene);
	const lit = (...ids: ProjectId[]) =>
		scene.lit !== null && ids.includes(scene.lit);
	const chance = (perSecond: number, seconds: number) =>
		Math.random() < perSecond * seconds;

	// ---- the billboard is the logo, alive

	const face = surface(layout.billboard.width, layout.billboard.height);
	let faceX = 0;
	let faceY = 0;
	let glitch = 0;

	function drawBillboard(seconds: number) {
		const { x, y, width, height, lean } = layout.billboard;
		const { size, black, cream, red, creamEye, redEye, mouth } = studioLogo;
		const scale = width / size;
		const down = (height - width) / 2;
		const { pointer } = scene;
		const [toX, toY] =
			pointer.x > 0
				? [pointer.x - x - width / 2, pointer.y - y - height / 2]
				: [0, 0];
		const distance = Math.hypot(toX, toY) || 1;
		const pull = Math.min(1, distance / 220);
		const follow = Math.min(1, seconds * 8);
		faceX += ((toX / distance) * pull * 3.6 - faceX) * follow;
		faceY += ((toY / distance) * pull * 2.8 - faceY) * follow;
		glitch = Math.max(0, glitch - seconds);
		const broken = glitch > 0;
		const blinking = scene.time % 4.6 < 0.16;
		const redBlinking = blinking && Math.floor(scene.time / 4.6) % 4 === 3;

		const [target, offset] = [brush.target, brush.offset];
		brush.target = face;
		brush.offset = 0;
		brush.rect(0, 0, width, height, black);
		const eye = (
			at: typeof creamEye,
			color: string,
			shut: boolean,
			push: number,
			grow: number,
		) => {
			const [left, top] = [
				(at.x + faceX + push) * scale,
				(at.y + faceY) * scale + down,
			];
			const radius = at.radius * scale * grow;
			if (shut)
				brush.rect(left - radius, top, Math.round(radius * 2), 1, color);
			else brush.ellipse(left, top - 0.5, radius, radius, color);
		};
		eye(creamEye, cream, blinking, broken ? -3 : 0, 1);
		eye(redEye, red, redBlinking, broken ? 3 : 0, broken ? 1.18 : 1);
		const lip = Math.round(mouth.width * scale * (broken ? 0.72 : 1));
		const thick = Math.max(2, Math.round(mouth.height * scale));
		const left =
			(mouth.x + mouth.width / 2 + faceX * 0.4 + (broken ? 2 : 0)) * scale -
			lip / 2;
		const top = (mouth.y + faceY * 0.4) * scale + down;
		brush.rect(left + 1, top, lip - 2, thick, cream);
		brush.rect(left, top + 1, lip, Math.max(1, thick - 2), cream);
		brush.target = target;
		brush.offset = offset;

		for (let column = 0; column < width; column++) {
			target.drawImage(
				face.canvas,
				column,
				0,
				1,
				height,
				x + column + offset,
				y - Math.round((column + 3) * lean) + (lean ? 1 : 0),
				1,
				height,
			);
		}
		if (!redBlinking) {
			const redX = (redEye.x + faceX) * scale;
			robots.redLights.push({
				x: x + redX + offset,
				y: y + (redEye.y + faceY) * scale + down - redX * lean,
				big: true,
			});
		}
	}

	// ---- machines

	let millAngle = 0;
	function drawMill() {
		const [x, y] = [
			Math.round(layout.windmill.at[0] / 2),
			Math.round(layout.windmill.at[1] / 2),
		];
		const radius = layout.windmill.radius * 0.86;
		const reach = Math.ceil(radius);
		// Subtle drop shadow cast by the spinning wheel onto the stone tower behind it
		brush.faded(0.28, () =>
			brush.ellipse(x + 4, y + 6, radius * 0.96, radius * 0.96, "#142038"),
		);
		const colorAt = (column: number, row: number) => {
			const distance = Math.hypot(column, row);
			if (column > reach || distance > radius) return "";
			// Dark pixel outline + subtle top-left sunlit bevel vs bottom-right shade
			if (distance > radius - 2.4) return "#163834";
			if (distance < 6.5) return distance < 3.5 ? "#e9c48c" : "#6c4832";
			const shade = (column * 0.5 + row * 0.85) / radius;
			const turn =
				(Math.atan2(row, column) - millAngle + (distance / radius) * 0.95) /
				((Math.PI * 2) / 5);
			const part = ((turn % 1) + 1) % 1;
			if (part < 0.52) {
				if (shade > 0.42) return "#1b8a62";
				return part < 0.12 ? "#21a473" : shade < -0.35 ? "#54e0a8" : "#2ecf91";
			}
			if (shade > 0.42) return "#b7d3c6";
			return part > 0.88 ? "#cfe6d8" : shade < -0.38 ? "#ffffff" : "#f0f9f3";
		};
		for (let row = -reach; row <= reach; row++) {
			let start = -reach;
			let color = "";
			for (let column = -reach; column <= reach + 1; column++) {
				const next = colorAt(column, row);
				if (next === color) continue;
				if (color) brush.rect(x + start, y + row, column - start, 1, color);
				color = next;
				start = column;
			}
		}
	}

	function drawBookEyes() {
		const { pointer, time } = scene;
		for (const [worldX, worldY, radius] of layout.bookEyes) {
			const [x, y] = [worldX / 2, worldY / 2];
			const [toX, toY] =
				pointer.x > 0 ? [pointer.x - x - brush.offset, pointer.y - y] : [0, 20];
			const distance = Math.hypot(toX, toY) || 1;
			const pull = Math.min(1, distance / 120) * radius * 0.42;
			const blink = (time + 1.3) % 4.7;
			const open =
				scene.sky.mix.night > 0.75
					? 0.14
					: blink < 0.3
						? Math.max(0.14, Math.abs(blink - 0.15) / 0.15)
						: 1;
			// Soft warm parchment shadow grounding each eye onto the curved open book page
			brush.faded(0.24, () =>
				brush.ellipse(x + 2, y + 3, radius + 1, radius * open + 1, "#5c4328"),
			);
			if (open < 0.2) {
				brush.rect(x - radius + 2, y, radius * 2 - 4, 3, "#1b2868");
				brush.rect(x - radius + 3, y + 1, radius * 2 - 6, 1, "#3354dc");
			} else {
				// Crisp pixel outline + shaded cerulean iris + sunlit upper sheen
				brush.ellipse(x, y, radius + 1.5, radius * open + 1.5, "#182458");
				brush.ellipse(x, y, radius, radius * open, "#2c4cd4");
				brush.ellipse(
					x - radius * 0.12,
					y - radius * 0.18 * open,
					radius * 0.78,
					radius * 0.62 * open,
					"#3d64eb",
				);
			}
			if (open <= 0.6) continue;
			const [pupilX, pupilY] = [
				x + (toX / distance) * pull,
				y + (toY / distance) * pull,
			];
			brush.ellipse(pupilX, pupilY, radius * 0.42, radius * 0.42, "#0d154a");
			brush.rect(
				pupilX - radius * 0.34,
				pupilY - radius * 0.38,
				5,
				4,
				"#fffdf5",
			);
			brush.rect(
				pupilX + radius * 0.16,
				pupilY + radius * 0.18,
				2,
				2,
				"#a8c8ff",
			);
		}
	}

	function drawConveyor() {
		const [from, to] = layout.conveyor;
		for (let i = 0; i < 3; i++) {
			const part = (scene.time * (lit("left") ? 0.48 : 0.16) + i / 3) % 1;
			robots.cube(
				(from[0] + (to[0] - from[0]) * part) / 2,
				(from[1] + (to[1] - from[1]) * part) / 2 - 5 * grand,
				wideScene ? 10 : 6,
			);
		}
	}

	function drawLadder(seconds: number) {
		const { x, bottom, top, foot } = layout.ladder;
		for (let y = top / 2; y < bottom / 2; y++) {
			brush.rect(x / 2 - 12, y, 2, 1, "#7a4a30");
			brush.rect(x / 2 + 11, y, 2, 1, "#7a4a30");
			if (Math.round(y) % 8 === 0) brush.rect(x / 2 - 10, y, 21, 2, "#b57a4a");
		}
		const y = bottom - 12 + Math.sin(scene.time * 0.5) * 12;
		robots.lab(x, y, 0, {
			blink: scene.beat % 29 === 0,
			still: true,
			near: foot,
		});
		brush.rect(
			x / 2 + 18 + Math.sin(scene.time * 9) * 6,
			y / 2 - 24,
			10,
			6,
			"#fff6d8",
		);
		if (chance(2, seconds))
			scene.sparkle(x / 2 + 24, y / 2 - 26, "#fff", 1, 0.3);
	}

	function drawArcade() {
		if (!layout.arcadePlayer) return;
		const { screen, lights } = layout.arcadePlayer;
		brush.scaled(lights[0] / 2, lights[1] / 2, grand, () => {
			for (let i = 0; i < 5; i++) {
				const on = (Math.floor(scene.time * 4) + i) % 5 < 2;
				brush.rect(
					lights[0] / 2 + i * 3,
					lights[1] / 2 - Math.round(i * 0.6),
					2,
					2,
					on ? ARCADE[i] : "#3a3d4c",
				);
			}
		});
		const [x, y] = [Math.round(screen[0] / 2), Math.round(screen[1] / 2)];
		brush.scaled(x, y, grand, () => {
			brush.rect(x - 6, y - 5, 13, 10, "#101630");
			const paddle = (scene.time * 9) % 20;
			brush.rect(
				x - 5 + Math.floor(paddle < 10 ? paddle : 20 - paddle),
				y + 3,
				3,
				1,
				"#5ad1c5",
			);
			for (let i = 0; i < 4; i++)
				if ((Math.floor(scene.time / 1.3) + i) % 5)
					brush.rect(x - 5 + i * 3, y - 4, 2, 1, ARCADE[i === 3 ? 4 : i]);
			brush.rect(
				x - 4 + Math.round(Math.abs(Math.sin(scene.time * 1.9)) * 9),
				y + 2 - Math.round(Math.abs(Math.sin(scene.time * 2.7)) * 5),
				1,
				1,
				"#fff",
			);
		});
	}

	function drawSleepingRobot([x, y]: Point) {
		drawShadow(scene, x, y);
		robots.studio(x, y, 0, { idle: true, asleep: true });
		brush.rect(x / 2 - 10, y / 2 - 68, 20, 10, "#1c2032");
		brush.rect(x / 2 - 8, y / 2 - 66, 16, 6, "#2a314a");
		brush.rect(x / 2 + 10, y / 2 - 66, 2, 6, "#1c2032");
		for (let bar = 0; bar < Math.floor(scene.time * 1.5) % 4; bar++) {
			brush.rect(x / 2 - 7 + bar * 5, y / 2 - 65, 4, 4, "#8df07a");
			brush.rect(x / 2 - 7 + bar * 5, y / 2 - 65, 4, 1, "#d2ffca");
		}
	}

	function drawDish() {
		const [x, y] = [layout.dish[0] / 2, layout.dish[1] / 2];
		for (let wave = 0; wave < 2; wave++) {
			const part = (scene.time * 0.6 + wave * 0.5) % 1;
			const radius = (4 + part * 14) * grand;
			brush.faded((1 - part) * (lit("shapens") ? 1 : 0.65), () => {
				for (let angle = -1.32; angle <= -0.12; angle += 0.12)
					brush.rect(
						Math.round((x + Math.cos(angle) * radius) / 2) * 2,
						Math.round((y + Math.sin(angle) * radius) / 2) * 2,
						2,
						2,
						"#7ff0ee",
					);
			});
		}
	}

	// ---- campfire: heat rises cell by cell

	const { columns, rows } = layout.fire;
	const heat = new Uint8Array(columns * rows);
	let fireBeat = -1;
	function drawFire(seconds: number) {
		const [x, y] = [layout.fire.at[0] / 2, layout.fire.at[1] / 2];
		if (y <= scene.top || y - rows >= scene.bottom) return;
		if (fireBeat !== scene.beat) {
			fireBeat = scene.beat;
			const { night, day } = scene.sky.mix;
			const hottest = night > 0.3 ? 7 : day > 0.6 ? 3 : 5;
			for (let column = 0; column < columns; column++) {
				const burning =
					column > 0 && column < columns - 1 && Math.random() < 0.8;
				heat[(rows - 1) * columns + column] = burning
					? hottest + (Math.random() < 0.4 ? 0 : -1)
					: 0;
			}
			for (let row = 0; row < rows - 1; row++) {
				for (let column = 0; column < columns; column++) {
					const below = heat[(row + 1) * columns + column];
					const drift = Math.floor(Math.random() * 3) - 1;
					heat[
						row * columns + Math.max(0, Math.min(columns - 1, column + drift))
					] = Math.max(0, below - (Math.random() < 0.5 ? 1 : 0));
				}
			}
		}
		if (layout.fire.logs) {
			brush.rect(x - 18, y - 2, 36, 6, "#5b3524");
			brush.rect(x - 12, y - 6, 24, 4, "#7d4a30");
		}
		heat.forEach((level, i) => {
			if (level)
				brush.rect(
					x - (columns >> 1) + (i % columns),
					y - rows + Math.floor(i / columns) - 1,
					1,
					1,
					FIRE[level],
				);
		});
		if (chance(3, seconds)) scene.sparkle(x, y - rows, "#fbb740", 1, 0.8);
	}

	// ---- the jetpack robot, who flies about and repairs what visitors break

	const jetStartTrip = (scene.time * 0.09) % 2;
	const jetStartAt = thereAndBack(jetStartTrip).at;
	const jetStartPart = jetStartAt * jetStartAt * (3 - 2 * jetStartAt);
	const jet = {
		x:
			layout.jetpack[0][0] +
			(layout.jetpack[1][0] - layout.jetpack[0][0]) * jetStartPart,
		y:
			layout.jetpack[0][1] +
			(layout.jetpack[1][1] - layout.jetpack[0][1]) * jetStartPart -
			Math.sin(jetStartPart * Math.PI) * 72,
		trip: jetStartTrip,
		repairing: false,
	};
	function flyJetpack(seconds: number) {
		if (omitRoaming) return;
		const crater = terrain.crater();
		let target: { x: number; y: number };
		if (crater && terrain.quiet() > 1.2)
			target = { x: crater.x * 2 + 52, y: crater.y * 2 - 12 };
		else {
			jet.trip += seconds * (lit("bloxed") ? 0.3 : 0.09);
			const { at } = thereAndBack(jet.trip);
			const part = at * at * (3 - 2 * at);
			const [from, to] = layout.jetpack;
			target = {
				x: from[0] + (to[0] - from[0]) * part,
				y: from[1] + (to[1] - from[1]) * part - Math.sin(part * Math.PI) * 72,
			};
		}
		const [toX, toY] = [target.x - jet.x, target.y - jet.y];
		const distance = Math.hypot(toX, toY);
		const step = Math.min(distance, seconds * (crater ? 1120 : 480));
		if (distance > 0.1) {
			jet.x += (toX / distance) * step;
			jet.y += (toY / distance) * step;
		}
		jet.repairing = crater !== null && distance < 16;
		robots.lab(jet.x, jet.y + Math.sin(scene.time * 3) * 6, scene.beat, {
			flying: true,
			near: Math.max(jet.y, layout.horizon + 240),
		});
		if (jet.repairing && terrain.quiet() > 3.2) {
			brush.faded(0.4 + 0.2 * Math.sin(scene.time * 20), () => {
				for (let i = 0; i < 9; i++)
					brush.rect(
						jet.x / 2 - 18 - i * 2.4,
						jet.y / 2 - 16 + i * 1.2,
						4,
						2,
						"#7ff0ee",
					);
			});
		}
	}

	// ---- small things that come and go

	const puffs: { x: number; y: number; age: number }[] = [];
	const chimneyFeet = layout.chimneys.map(([x, y]) =>
		terrain.footAt(x / 2, y / 2),
	);
	const moteRandom = seeded(wideScene ? 707 : 808);
	const motes = Array.from({ length: wideScene ? 22 : 14 }, () => {
		const index =
			terrain.grass[Math.floor(moteRandom() * terrain.grass.length)] ?? 0;
		return {
			x: index % scene.width,
			y: Math.floor(index / scene.width) - moteRandom() * 34,
			phase: moteRandom() * 6.28,
			speed: 10 + moteRandom() * 14,
		};
	});
	function smoke(seconds: number) {
		if (chance(lit("left") ? 14 : 7, seconds)) {
			const i = Math.floor(Math.random() * layout.chimneys.length);
			const [x, y] = layout.chimneys[i];
			puffs.push({
				x: x / 2 + depth.shift(chimneyFeet[i], scene.camera),
				y: y / 2,
				age: 0,
			});
		}
		for (let i = puffs.length - 1; i >= 0; i--) {
			const puff = puffs[i];
			puff.age += seconds;
			const gust = windAt(puff.x, scene.time, scene.width);
			puff.y -= seconds * (13 - gust * 2.5);
			puff.x +=
				seconds *
				(5 + gust * 18 + Math.sin(scene.time * 1.4 + puff.y * 0.05) * 4);
			if (puff.age > 3.4) {
				puffs.splice(i, 1);
				continue;
			}
			const radius = (1 + puff.age * 1.5) * grand;
			brush.faded(0.42 * (1 - puff.age / 3.4), () =>
				brush.ellipse(puff.x, puff.y, radius, radius, "#e9dcec"),
			);
		}
		// Sunlit meadow pollen motes drifting eastward along the same shared wind gust front
		const { day, sunset } = scene.sky.mix;
		const visibleMotes = day * 0.55 + sunset * 0.65;
		if (visibleMotes > 0.08) {
			const moteColor = sunset > 0.4 ? "#fcf2bb" : "#fefad9";
			for (const mote of motes) {
				const gust = windAt(mote.x, scene.time, scene.width);
				mote.x =
					(mote.x + seconds * mote.speed * (0.55 + gust * 1.6)) % scene.width;
				const my = mote.y + Math.sin(scene.time * 1.6 + mote.phase) * 7;
				if (my < scene.top || my > scene.bottom) continue;
				const mx = mote.x + depth.shift(my * 2, scene.camera);
				if (mx < scene.left || mx > scene.right) continue;
				brush.faded(
					visibleMotes *
						(0.45 + 0.45 * Math.sin(scene.time * 2.2 + mote.phase)),
					() => brush.rect(mx, my, 2, 2, moteColor),
				);
			}
		}
	}

	/** Macroni's cursor, moving and clicking by itself. */
	function drawCursor() {
		brush.offset = depth.shift(layout.arch.foot, scene.camera);
		const speed = lit("macroni") ? 3 : 1;
		const time = scene.time * speed;
		const click = time % 3.2;
		const x = Math.round(
			(layout.cursor[0] +
				Math.sin(time * 0.7) * 68 +
				Math.sin(time * 1.7) * 18) /
				2,
		);
		const y =
			Math.round((layout.cursor[1] - 48 + Math.cos(time * 0.9) * 24) / 2) +
			(click < 0.15 ? 4 : 0);
		const length = wideScene ? 42 : 36;
		// Soft pixel drop-shadow + shaded ivory arrow so the cursor feels grounded in the scene
		brush.faded(0.24, () => {
			for (let i = 0; i < length; i++) {
				const across = Math.round(i * 0.68) + 2;
				brush.rect(x + 2, y + i + 4, across + 3, 1, "#18203a");
			}
		});
		for (let i = 0; i < length; i++) {
			const across = Math.round(i * 0.68) + 2;
			brush.rect(x - 2, y + i, across + 4, 1, "#1b1d33");
			if (i > 1 && i < length - 2) {
				brush.rect(x, y + i, across, 1, "#fffdf5");
				if (across > 5) brush.rect(x + across - 3, y + i, 3, 1, "#d8dfee");
			}
		}
		for (let i = 0; i < 12; i++) {
			brush.rect(x + 6 + (i >> 1), y + length - 4 + i, 10, 1, "#1b1d33");
			if (i < 10) {
				brush.rect(x + 8 + (i >> 1), y + length - 4 + i, 6, 1, "#fffdf5");
				brush.rect(x + 12 + (i >> 1), y + length - 4 + i, 2, 1, "#d8dfee");
			}
		}
		if (click < 0.5) {
			const radius = 6 + click * 40;
			for (let i = 0; i < 8; i++)
				brush.rect(
					x + Math.cos((i * Math.PI) / 4) * radius,
					y + Math.sin((i * Math.PI) / 4) * radius,
					2,
					2,
					"#fff",
				);
		}
		brush.offset = 0;
	}

	let fish: { x: number; y: number; direction: 1 | -1; part: number } | null =
		null;
	let nextFish = scene.time + 3;
	function jumpFish(seconds: number) {
		if (!fish && scene.time > nextFish) {
			nextFish = scene.time + random(5, 11);
			const spot = terrain.someWater(scene.top + 16, scene.bottom - 16);
			const direction = Math.random() < 0.5 ? -1 : 1;
			if (
				spot &&
				terrain.isWater(spot.x + direction * 36, spot.y) &&
				terrain.isWater(spot.x + direction * 18, spot.y)
			) {
				fish = { ...spot, direction, part: 0 };
				terrain.ripple(spot.x, spot.y, 2.2, 4);
			}
		}
		if (!fish) return;
		brush.offset = depth.shift(fish.y * 2, scene.camera);
		fish.part += seconds * 1.25;
		const { direction, part } = fish;
		const x = fish.x + direction * 36 * part;
		const y = fish.y - Math.sin(part * Math.PI) * 30;
		const tilt = Math.round(-Math.cos(part * Math.PI) * 4);
		brush.rect(x - 6, y, 14, 6, "#ff9d6b");
		brush.rect(x - 4, y - 2, 10, 2, "#ffc08f");
		brush.rect(x - direction * 10, y - tilt - 2, 4, 8, "#e2724f");
		brush.rect(x + direction * 5, y + 1, 2, 2, "#1b1d33");
		if (part >= 1) {
			terrain.ripple(x, fish.y, 2.6, 4);
			scene.sparkle(x, fish.y, "#d8f4ec", 7);
			fish = null;
		}
		brush.offset = 0;
	}

	/** Japanese letters float out of the Ogling book and turn into English ones. */
	const letters: {
		x: number;
		y: number;
		from: string;
		to: string;
		part: number;
		sway: number;
	}[] = [];
	let nextLetter = scene.time;
	function floatLetters(seconds: number) {
		if (scene.time > nextLetter) {
			nextLetter = scene.time + (lit("ogling") ? 0.16 : 1.5);
			letters.push({
				x:
					layout.bookPages[0] +
					depth.shift(layout.reader.foot, scene.camera) * 2 +
					random(-60, 68),
				y: layout.bookPages[1],
				from: pick([..."あ読まんが絵ねこ"]),
				to: pick([..."AREADMNGC"]),
				part: 0,
				sway: random(-28, 28),
			});
		}
		const { target } = brush;
		target.textAlign = "center";
		target.font = `bold ${wideScene ? 26 : 18}px sans-serif`;
		for (let i = letters.length - 1; i >= 0; i--) {
			const letter = letters[i];
			letter.part += seconds * 0.42;
			if (letter.part > 1) {
				letters.splice(i, 1);
				continue;
			}
			const translated = letter.part >= 0.45;
			const text = translated ? letter.to : letter.from;
			const [x, y] = [
				(letter.x + letter.sway * Math.sin(letter.part * 5)) / 2,
				(letter.y - letter.part * 220) / 2,
			];
			target.globalAlpha = letter.part > 0.7 ? (1 - letter.part) / 0.3 : 1;
			target.fillStyle = "#1b2550";
			target.fillText(text, x + 2, y + 2);
			target.fillStyle = translated ? "#fada5e" : "#fff";
			target.fillText(text, x, y);
		}
		target.globalAlpha = 1;
	}

	let cardLeft = 0;
	let cardTaps = 0;
	function drawCard(seconds: number) {
		if (cardLeft <= 0) return;
		brush.offset = depth.shift(layout.buried[1], scene.camera);
		cardLeft -= seconds;
		const x = layout.buried[0] / 2;
		const y = layout.buried[1] / 2 - 44 - Math.min(1, (5 - cardLeft) * 2) * 28;
		const turn = Math.cos(scene.time * 4);
		const half = Math.max(2, Math.abs(turn) * 26);
		for (let row = -36; row < 36; row++) {
			const hue = (scene.time * 160 + row * 4.5 + (turn > 0 ? 0 : 120)) % 360;
			brush.rect(
				x - half,
				y + row,
				Math.round(half * 2),
				1,
				`hsl(${hue} 75% ${row < -32 || row > 30 ? 30 : 74}%)`,
			);
		}
		if (turn > 0.25) drawBruh(brush, x * 2, (y + 20) * 2, 20, 0, turn, 1);
		if (chance(14, seconds))
			scene.sparkle(x + random(-24, 24), y + random(-32, 32), "#fff", 1, 0.4);
		brush.offset = 0;
	}

	// ---- signs

	function drawSign({ id, x, y, width, height, board, studio }: Sign) {
		const left = Math.round(x / 2 - width / 2);
		const ground = Math.round(y / 2);
		const posts = height - BOARD_HEIGHT;
		const lift = lit(id) ? 3 : 0;
		const inset = Math.max(18, Math.round(width * 0.18));
		// Soft cast ground shadow matching the world's lighting direction
		brush.faded(0.24, () =>
			brush.ellipse(left + width / 2, ground + 2, width * 0.42, 4, "#141a3c"),
		);
		const [rim, body, shine, shade, overhang] = studio
			? ["#141724", "#3d4457", "#6b758c", "#262b38", "#0c0e16"]
			: ["#2b1a16", "#875231", "#b57948", "#5e3620", "#3a2117"];
		// Sturdy inset posts stay planted on flat terrain while hovering nudges only the board up slightly.
		for (const post of [left + inset, left + width - inset - 8]) {
			brush.faded(0.32, () =>
				brush.ellipse(post + 4, ground + 1, 8, 3, "#141a3c"),
			);
			brush.rect(post - 1, ground - posts - 4, 10, posts + 4, rim);
			brush.rect(post, ground - posts - 4, 8, posts + 2, body);
			brush.rect(post, ground - posts - 4, 2, posts + 2, shine);
			brush.rect(post + 6, ground - posts - 4, 2, posts + 2, shade);
			// Board overhang cast shadow across top of post
			brush.rect(post, ground - posts - 2 - lift, 8, 5, overhang);
			if (studio) {
				// Tiny brass collar rivets on steel posts
				brush.rect(post + 2, ground - 6, 4, 2, "#262b38");
				brush.rect(post + 3, ground - 6, 2, 1, "#c78a47");
			} else {
				// Subtle wood grain notch on timber posts
				brush.rect(post + 2, ground - 9, 4, 1, shade);
				brush.rect(post + 3, ground - 5, 3, 1, shade);
			}
			const footing =
				id === "bruhs" ? "sand" : terrain.groundAt(post + 4, ground);
			if (footing === "grass") {
				// Organic varied-height grass tuft cluster matching the painted terrain
				const tufts = [
					[-6, 4, "#36682c"],
					[-4, 7, "#518c3b"],
					[-2, 5, "#73ae4d"],
					[1, 8, "#36682c"],
					[3, 6, "#518c3b"],
					[6, 7, "#73ae4d"],
					[9, 5, "#36682c"],
					[11, 4, "#518c3b"],
				] as const;
				for (const [dx, h, color] of tufts)
					brush.rect(post + dx, ground + 1 - h, 2, h, color);
			} else if (footing === "sand") {
				brush.rect(post - 5, ground - 1, 18, 4, "#a87b46");
				brush.rect(post - 3, ground - 2, 14, 3, "#cfa468");
				brush.rect(post - 1, ground - 2, 10, 2, "#e6c68e");
			} else {
				brush.rect(post - 4, ground - 1, 16, 4, "#252028");
				brush.rect(post - 2, ground - 2, 12, 2, "#463e4a");
				brush.rect(post, ground - 2, 4, 1, "#6b6270");
			}
		}
		brush.target.drawImage(board, left + brush.offset, ground - height - lift);
	}

	function drawPlanks() {
		planks.forEach((plank, i) => {
			const sprite = scene.litPlank === i ? plank.lit : plank.normal;
			brush.target.drawImage(
				sprite,
				Math.round(plank.x - sprite.width / 2) + brush.offset,
				Math.round(plank.y - sprite.height / 2),
			);
		});
	}

	// ---- light at night

	const windowFeet = layout.windows.map(([x, y]) =>
		terrain.footAt(x / 2, y / 2),
	);
	const flyRandom = seeded(wideScene ? 303 : 404);
	const fireflies = Array.from({ length: wideScene ? 26 : 44 }, () => {
		const index =
			terrain.grass[Math.floor(flyRandom() * terrain.grass.length)] ?? 0;
		return {
			x: index % scene.width,
			y: Math.floor(index / scene.width),
			beat: flyRandom() * 6,
		};
	});

	/** Rich palette-graded sunset & moonlight lighting pass on the world, then warm lamps go on. */
	function drawLight() {
		const { night, sunset } = scene.sky.mix;
		const { target } = brush;
		const w = scene.right - scene.left;
		const h = scene.bottom - scene.top;
		if (sunset > 0.01) {
			// Split-tone golden hour: warm peach-amber horizon gradient + soft twilight plum shadows!
			target.globalCompositeOperation = "source-atop";
			const grad = target.createLinearGradient(
				0,
				scene.horizon,
				0,
				scene.height,
			);
			grad.addColorStop(0, `rgba(255, 166, 98, ${(sunset * 0.28).toFixed(2)})`);
			grad.addColorStop(
				0.5,
				`rgba(176, 86, 108, ${(sunset * 0.3).toFixed(2)})`,
			);
			grad.addColorStop(1, `rgba(92, 42, 98, ${(sunset * 0.38).toFixed(2)})`);
			target.fillStyle = grad;
			target.fillRect(scene.left, scene.top, w, h);
		}
		if (night > 0.01) {
			// Deep sapphire-indigo moonlight gradient: preserves crisp contrast & cool silver stone tops
			target.globalCompositeOperation = "source-atop";
			const grad = target.createLinearGradient(
				0,
				scene.horizon,
				0,
				scene.height,
			);
			grad.addColorStop(0, `rgba(28, 44, 108, ${(night * 0.56).toFixed(2)})`);
			grad.addColorStop(0.55, `rgba(16, 28, 78, ${(night * 0.62).toFixed(2)})`);
			grad.addColorStop(1, `rgba(10, 18, 56, ${(night * 0.68).toFixed(2)})`);
			target.fillStyle = grad;
			target.fillRect(scene.left, scene.top, w, h);
		}
		target.globalAlpha = 1;
		target.globalCompositeOperation = "source-over";
		if (night <= 0.02) return;
		const glow = (
			x: number,
			y: number,
			radiusX: number,
			radiusY: number,
			strength: number,
			color: string,
		) => {
			target.globalAlpha = night * strength;
			brush.ellipse(x, y, radiusX * grand, radiusY * grand, color);
		};
		const { camera, time } = scene;
		if (layout.chargingDock) {
			const slide = depth.shift(terrain.footOf("cap_1"), camera);
			for (const [x, y] of layout.chargingDock.lamps)
				for (const [radius, strength] of [
					[12, 0.14],
					[6, 0.26],
				])
					glow(x / 2 + slide, y / 2, radius, radius, strength, "#5af0e0");
		}
		for (const { x, y, width, height, studio } of signs) {
			// Lamplight would turn the black boards grey, and their names hard to read.
			if (studio) continue;
			for (const size of [1, 0.7])
				glow(
					x / 2 + depth.shift(y, camera),
					y / 2 - height + 20,
					(width * 0.62 * size) / grand,
					(40 * size) / grand,
					0.05,
					WARM,
				);
		}
		const flicker = (x: number) => 1 + Math.sin(time * 6 + x) * 0.14;
		layout.windows.forEach(([x, y], i) => {
			const sx = x / 2 + depth.shift(windowFeet[i], camera);
			// Outer persimmon-400 spill + warm durian-300 core + ground bounce pool below each lit window
			glow(sx, y / 2, 14, 12, 0.11 * flicker(x), WARM_SPILL);
			glow(sx, y / 2, 8, 7, 0.18 * flicker(x), WARM);
			glow(sx, y / 2, 4, 3.6, 0.42 * flicker(x), WARM);
			glow(sx, y / 2 + 24, 15, 5, 0.09 * flicker(x), WARM_SPILL);
		});
		const [fireX, fireY] = layout.fire.at;
		const fsx = fireX / 2 + depth.shift(fireY, camera);
		glow(fsx, fireY / 2 - 4, 38, 28, 0.11 * flicker(fireX), WARM_SPILL);
		glow(fsx, fireY / 2 - 5, 22, 18, 0.16 * flicker(fireX), WARM);
		glow(fsx, fireY / 2 - 5, 11, 10, 0.24 * flicker(fireX), WARM);
		for (const { x, y, big } of robots.redLights)
			for (const [radius, strength] of big
				? [
						[9, 0.12],
						[5, 0.22],
					]
				: [
						[5, 0.1],
						[3, 0.2],
					])
				glow(x, y, radius, radius, strength, "#ff2a2e");
		for (const { x, y, beat } of fireflies) {
			const shine = Math.sin(time * 1.7 + beat);
			if (shine <= 0.1) continue;
			target.globalAlpha = shine * night;
			brush.rect(
				x + depth.shift(y * 2, camera) + Math.sin(time * 0.6 + beat) * 12,
				y - 6 + Math.cos(time * 0.8 + beat) * 8,
				2,
				2,
				"#eaff8a",
			);
		}
		target.globalAlpha = 1;
	}

	// ---- everyone at work

	let courierTrip = (0.3 + scene.time * 0.06) % 2;
	let patrolTrip = (0.3 + scene.time * 0.035) % 2;

	return {
		signs,

		/** Line up everything that stands in the world, each at its own foot line. */
		stand(seconds: number) {
			const { beat, time } = scene;
			millAngle += seconds * (lit("mints") ? 7 : 1.1);
			scene.at(terrain.footOf("mill") + 0.1, drawMill);
			scene.at(terrain.footOf("shop") + 0.1, () => drawBillboard(seconds));
			scene.at(terrain.footOf("shop") + 0.2, drawConveyor);
			scene.at(terrain.footOf("book") + 0.1, drawBookEyes);
			scene.at(terrain.footOf("dome") + 0.1, drawDish);
			scene.at(layout.ladder.foot, () => drawLadder(seconds));
			scene.at(layout.fire.at[1] + 2, () => drawFire(seconds));

			const busy = lit("shapens");
			layout.benches.forEach(([x, y], i) =>
				scene.at(y, () => {
					drawShadow(scene, x, y);
					const jump = busy ? Math.abs(Math.sin(time * 9 + i)) * 24 : 0;
					robots.lab(x, y - jump, busy ? beat + i : 0, {
						tinker: true,
						blink: beat % 23 === i * 5,
						near: y,
					});
					if (chance(busy ? 9 : 1.2, seconds))
						scene.sparkle(x / 2 + 16, y / 2 - 16, "#7ff0ee", 2, 0.8);
				}),
			);
			if (layout.campRobots) {
				const { studio, lab } = layout.campRobots;
				scene.at(studio[1], () => {
					drawShadow(scene, ...studio);
					robots.studio(...studio, 0, { blink: beat % 19 === 0, idle: true });
				});
				scene.at(lab[1], () => {
					drawShadow(scene, ...lab);
					robots.lab(...lab, 0, { blink: beat % 19 === 4 });
				});
			}

			if (!omitRoaming) {
				courierTrip += seconds * (lit("bloxed", "left") ? 0.17 : 0.06);
				layout.couriers.forEach((path, i) => {
					const { at, going } = thereAndBack(
						courierTrip * (i ? 0.7 : 1) + i * 0.8,
					);
					const { x, y } = along(path, at);
					scene.at(y, () => {
						drawShadow(scene, x, y);
						robots.studio(x, y, beat + i, {
							carrying: going,
							blink: beat % 27 === i,
						});
					});
				});
			}
			if (layout.arcadePlayer) {
				const [x, y] = layout.arcadePlayer.at;
				scene.at(y, () => {
					drawShadow(scene, x, y);
					robots.studio(x, y, 0, {
						fromBehind: true,
						pressing: true,
						idle: true,
					});
				});
				scene.at(terrain.footOf("arcade") + 0.2, drawArcade);
			}
			if (layout.chargingDock) {
				const { at } = layout.chargingDock;
				scene.at(at[1], () => drawSleepingRobot(at));
			}

			if (!omitRoaming) {
				patrolTrip += seconds * 0.035;
				const leftward =
					layout.patrol[0][0] > layout.patrol[layout.patrol.length - 1][0];
				// Two robots with their dog in between, keeping their distance.
				const { at: lead, going } = thereAndBack(patrolTrip);
				const gap = Math.min(0.32, 168 / along(layout.patrol, 0).length);
				for (let i = 0; i < 3; i++) {
					const at = lead * (1 - gap * 2) + i * gap;
					const { x, y } = along(layout.patrol, at);
					scene.at(y, () => {
						drawShadow(scene, x, y);
						if (i === 1) robots.dog(x, y, beat, leftward === going ? -1 : 1);
						else robots.lab(x, y, beat + i, { blink: beat % 31 === i });
					});
				}
			}

			scene.at(layout.buried[1] - 80, () => {
				if (cardLeft > 0) return;
				const [x, y] = [layout.buried[0] / 2, layout.buried[1] / 2];
				for (let i = -6; i <= 6; i++) {
					brush.rect(x + i, y + i * 0.6, 2, 2, "#c0604a");
					brush.rect(x + i, y - i * 0.6, 2, 2, "#c0604a");
				}
			});
			for (const sign of signs) {
				// The floating cubes hang over the edge of their island, so the bloxed sign always stands in front of them.
				const foot =
					sign.id === "bloxed"
						? Math.max(sign.y, terrain.footOf("cubes") + 10)
						: sign.y;
				scene.at(foot, () => {
					brush.offset = depth.shift(sign.y, scene.camera);
					drawSign(sign);
				});
			}
			const postFoot = terrain.footOf("post");
			scene.at(postFoot + 0.1, () => {
				brush.offset = depth.shift(postFoot, scene.camera);
				drawPlanks();
			});
		},

		/** Things in the air, in front of everything that stands. */
		float(seconds: number) {
			flyJetpack(seconds);
			smoke(seconds);
			drawCursor();
		},
		repairing: () => jet.repairing,
		jumpFish,
		floatLetters,
		drawCard,
		drawLight,

		glitch() {
			glitch = 0.5;
		},
		/** Two taps near the buried spot bring the card up. */
		digAt(x: number, y: number) {
			const [left, top] = [
				layout.buried[0] + depth.shift(layout.buried[1], scene.camera) * 2,
				layout.buried[1],
			];
			if (cardLeft > 0 || Math.hypot(left - x, top - y) >= 68) return;
			cardTaps++;
			if (cardTaps < 2) return;
			cardLeft = 5;
			cardTaps = 0;
		},
		cardShowing: () => cardLeft > 0,
	};
}
