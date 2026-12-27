import type { Brush } from "./brush";
import type { Path, Point } from "./layout";
import { type Scene, pick, random, seeded, thereAndBack } from "./scene";

const TURN = Math.PI * 2;
/** The nearest angle at which a face is the right way up. */
const upright = (angle: number) => Math.round(angle / TURN) * TURN;
const ease = (seconds: number, speed: number) => Math.min(1, seconds * speed);

/** Where you are after walking `part` of a path, and how long the whole path is. */
export function along(path: Path, part: number) {
	const lengths = path
		.slice(1)
		.map(([x, y], i) => Math.hypot(x - path[i][0], y - path[i][1]));
	const total = lengths.reduce((sum, length) => sum + length, 0);
	let left = part * total;
	for (let i = 0; i < lengths.length; i++) {
		if (left <= lengths[i] || i === lengths.length - 1) {
			const step = left / lengths[i];
			const [from, to] = [path[i], path[i + 1]];
			return {
				x: from[0] + (to[0] - from[0]) * step,
				y: from[1] + (to[1] - from[1]) * step,
				length: total,
			};
		}
		left -= lengths[i];
	}
	return { x: path[0][0], y: path[0][1], length: total };
}

const inEllipse = (x: number, y: number, radiusX: number, radiusY: number) =>
	(x / radiusX) ** 2 + (y / radiusY) ** 2 < 1;

/** One round high-res deadpan face. `x` and `y` are world units where it touches the ground, `radius` is in picture pixels. */
export function drawBruh(
	brush: Brush,
	x: number,
	y: number,
	radius: number,
	angle = 0,
	stretchX = 1,
	stretchY = 1,
	asleep = false,
) {
	const middleX = Math.round(x / 2);
	const middleY = Math.round(y / 2 - radius * stretchY);
	const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
	const reachX = Math.ceil(radius * stretchX) + 2;
	const reachY = Math.ceil(radius * stretchY) + 2;
	const outline = 1 - Math.max(1.3, radius * 0.09) / radius;
	const edge = outline - Math.max(1.8, radius * 0.12) / radius;
	const eyeHeight = asleep ? 0.055 : 0.115;

	const colorAt = (column: number, row: number) => {
		const across = column / (radius * stretchX);
		const down = row / (radius * stretchY);
		const distance = Math.hypot(across, down);
		if (distance > 1.04) return "";
		if (distance > outline) return down < 0.15 ? "#8a5a22" : "#5a361a";
		if (distance < 0.92) {
			const faceX = across * cos + down * sin;
			const faceY = down * cos - across * sin;
			if (inEllipse(Math.abs(faceX) - 0.35, faceY + 0.22, 0.2, eyeHeight))
				return "#141210";
			if (inEllipse(faceX, faceY - 0.3, 0.42, 0.088))
				return faceY > 0.33 ? "#c94238" : "#ec5a4e";
		}
		if (distance > edge && down < -0.25) return brush.rim;
		const shade = across * 0.45 + down;
		if (shade > 0.92) return "#b87924";
		if (shade > 0.72) return "#d49931";
		if (shade > 0.48) return "#ecc045";
		if (shade < -0.58 && distance < 0.82) return "#fff6be";
		return "#fada5e";
	};

	for (let row = -reachY; row <= reachY; row++) {
		let start = -reachX;
		let color = "";
		for (let column = -reachX; column <= reachX + 1; column++) {
			const next = column > reachX ? "" : colorAt(column, row);
			if (next === color) continue;
			if (color)
				brush.rect(middleX + start, middleY + row, column - start, 1, color);
			color = next;
			start = column;
		}
	}
}

/** Three letters z drifting up from someone asleep. */
export function drawSnore(
	brush: Brush,
	time: number,
	x: number,
	y: number,
	scale = 1,
) {
	for (let i = 0; i < 3; i++) {
		const part = (time * 0.35 + i / 3) % 1;
		const left = x + part * 18 * scale;
		const top = y - part * 38 * scale;
		const size = Math.round((4 + part * 4) * scale);
		brush.faded(1 - part, () => {
			brush.rect(left, top, size + 2, 2, "#fff");
			for (let j = 2; j < size; j++)
				brush.rect(left + size - j, top + j, 2, 1, "#fff");
			brush.rect(left, top + size, size + 2, 2, "#fff");
		});
	}
}

type Role =
	| "walker"
	| "archRoller"
	| "letterHopper"
	| "napper"
	| "reader"
	| "lounger"
	| "camper"
	| "sailor";

export type Bruh = {
	role: Role;
	x: number;
	y: number;
	angle: number;
	stretchX: number;
	stretchY: number;
	/** How high it is off the ground, in world units. */
	hop: number;
	asleep: boolean;
	/** Seconds left of staring at whoever poked it. */
	stare: number;
	wait: number;
	/** 0 to 1, different for everyone: rhythm, and who sleeps at night. */
	nature: number;
	number: number;
	/** How far along its path or trip it is. */
	progress: number;
	direction: 1 | -1;
	path: Path;
	hops: boolean;
	from: number;
	to: number;
};

/** A bruh dropped from the sky. */
type Falling = {
	x: number;
	y: number;
	speedX: number;
	speedY: number;
	floor: number;
	angle: number;
	left: number;
};

export type ResidentState = {
	x: number;
	y: number;
	angle: number;
	progress: number;
	direction: 1 | -1;
	wait: number;
	from: number;
	to: number;
};

export function createResidents(scene: Scene) {
	const { layout, depth, terrain } = scene;
	const rand = seeded(layout.kind === "wide" ? 505 : 606);
	const bruhs: Bruh[] = [];
	const falling: Falling[] = [];
	const add = (role: Role, [x, y]: Point = [0, 0], more: Partial<Bruh> = {}) =>
		bruhs.push({
			role,
			x,
			y,
			angle: 0,
			stretchX: 1,
			stretchY: 1,
			hop: 0,
			asleep: false,
			stare: 0,
			wait: 0,
			nature: 0.4 + rand() * 0.6,
			number: 0,
			progress: 0,
			direction: 1,
			path: [],
			hops: false,
			from: 0,
			to: 1,
			...more,
		});

	layout.walks.forEach((path, i) => {
		const { length } = along(path, 0);
		const room = length > depth.radius(path[0][1]) * 16;
		for (const second of room ? [0, 1] : [0]) {
			const hops = (i + second) % 2 === 1;
			const speed = hops ? 60 : 76;
			const offset = second ? 0.65 + rand() * 0.35 : rand() * 0.35;
			const phase = thereAndBack((scene.time * speed) / length + offset);
			const progress = phase.at;
			const { x, y } = along(path, progress);
			add("walker", [x, y], {
				path,
				progress,
				direction: phase.going ? 1 : -1,
				hops,
			});
		}
	});
	layout.loungers.forEach((at, number) => add("lounger", at, { number }));
	const archPhase = thereAndBack(scene.time * 0.14);
	const archAround = Math.PI * (1.02 - archPhase.at * 1.04);
	add(
		"archRoller",
		[
			layout.arch.x + Math.cos(archAround) * layout.arch.width,
			Math.min(
				layout.arch.y + 40,
				layout.arch.y - Math.sin(archAround) * layout.arch.height + 4,
			),
		],
		{
			progress: archPhase.at,
			direction: archPhase.going ? 1 : -1,
		},
	);
	const stops = layout.letterTops.points.length;
	const hopSpan = Math.max(1, (stops - 1) * 2);
	const hopStep = Math.floor(scene.time / 2.2) % hopSpan;
	const hopGoing = hopStep < stops - 1;
	const hopFrom = hopGoing ? hopStep : hopSpan - hopStep;
	add("letterHopper", layout.letterTops.points[hopFrom], {
		from: hopFrom,
		to: hopGoing ? hopFrom + 1 : hopFrom - 1,
		direction: hopGoing ? 1 : -1,
		wait: 2.2 - (scene.time % 2.2),
	});
	add("napper", layout.nap.at);
	add("reader", layout.reader.at);
	layout.campers.forEach((at, number) => add("camper", at, { number }));
	const sailPhase = thereAndBack(0.2 + scene.time * 0.018);
	add("sailor", [0, 0], {
		progress: sailPhase.at,
		direction: sailPhase.going ? 1 : -1,
	});

	const breathe = (bruh: Bruh, swell: number) => {
		bruh.stretchY = 1 + swell;
		bruh.stretchX = 1 - swell;
	};

	/** Whether taking a step to `x`, `y` would bump into someone else who is out walking. */
	const bumps = (bruh: Bruh, x: number, y: number) =>
		bruhs.some((other) => {
			if (other === bruh || other.role !== "walker") return false;
			const apart = Math.hypot(other.x - x, (other.y - y) * 2);
			const before = Math.hypot(other.x - bruh.x, (other.y - bruh.y) * 2);
			return apart < before && apart < depth.radius(y) * 5.5;
		});

	function walk(bruh: Bruh, seconds: number) {
		bruh.asleep = false;
		if (scene.sky.mix.night > 0.6 && bruh.nature > 0.68) {
			const lying = Math.PI / 2 + Math.floor(bruh.angle / TURN) * TURN;
			bruh.angle += (lying - bruh.angle) * ease(seconds, 3);
			bruh.hop = 0;
			bruh.asleep = true;
			breathe(bruh, Math.sin(scene.time * 1.6 + bruh.nature * 20) * 0.05);
			return;
		}
		if (bruh.wait > 0) {
			bruh.wait -= seconds;
			bruh.angle += (upright(bruh.angle) - bruh.angle) * ease(seconds, 6);
			bruh.hop = 0;
			breathe(bruh, -Math.sin(scene.time * 3 + bruh.nature * 9) * 0.04);
			return;
		}
		const speed = bruh.hops ? 60 : 76;
		const step =
			(bruh.direction * speed * seconds) /
			along(bruh.path, bruh.progress).length;
		const ahead = along(
			bruh.path,
			Math.min(1, Math.max(0, bruh.progress + step)),
		);
		if (bumps(bruh, ahead.x, ahead.y)) {
			bruh.direction = bruh.direction === 1 ? -1 : 1;
			bruh.wait = random(0.6, 1.6);
			return;
		}
		bruh.progress += step;
		if (bruh.progress > 1 || bruh.progress < 0) {
			bruh.progress = Math.min(1, Math.max(0, bruh.progress));
			bruh.direction = bruh.direction === 1 ? -1 : 1;
			bruh.wait = random(1, 4);
		} else if (Math.random() < seconds * 0.12) bruh.wait = random(0.8, 3);
		const next = along(bruh.path, bruh.progress);
		const forward = Math.sign(next.x - bruh.x || 1);
		bruh.x = next.x;
		bruh.y = next.y;
		if (bruh.hops) {
			const height = Math.abs(Math.sin(scene.time * 5 + bruh.nature * 9));
			bruh.hop = height * 32;
			breathe(bruh, -0.2 + 0.28 * height);
			bruh.angle *= 0.9;
		} else {
			bruh.angle += (forward * speed * seconds) / (depth.radius(bruh.y) * 2);
			bruh.hop = 0;
			breathe(bruh, 0);
		}
	}

	function rollOverArch(bruh: Bruh, seconds: number) {
		const { arch } = layout;
		if (bruh.wait > 0) {
			bruh.wait -= seconds;
			bruh.angle += (upright(bruh.angle) - bruh.angle) * ease(seconds, 6);
			breathe(bruh, -Math.sin(scene.time * 3 + bruh.nature * 9) * 0.04);
		} else {
			const speed = 0.12 + 0.5 * Math.abs(bruh.progress - 0.5);
			bruh.progress += bruh.direction * seconds * speed;
			if (bruh.progress >= 1 || bruh.progress <= 0) {
				bruh.progress = Math.min(1, Math.max(0, bruh.progress));
				bruh.direction = bruh.direction === 1 ? -1 : 1;
				bruh.wait = random(1.2, 2.6);
			}
			bruh.angle += bruh.direction * seconds * speed * 22;
			breathe(bruh, 0);
		}
		const around = Math.PI * (1.02 - bruh.progress * 1.04);
		bruh.x = arch.x + Math.cos(around) * arch.width;
		bruh.y = Math.min(arch.y + 40, arch.y - Math.sin(around) * arch.height + 4);
	}

	function hopLetters(bruh: Bruh, seconds: number) {
		const { points } = layout.letterTops;
		const [from, to] = [points[bruh.from], points[bruh.to]];
		if (bruh.wait > 0) {
			bruh.wait -= seconds;
			[bruh.x, bruh.y] = from;
			breathe(bruh, bruh.wait < 0.25 ? -0.25 : 0);
			bruh.hop = 0;
			bruh.angle = 0;
			return;
		}
		bruh.progress = Math.min(1, bruh.progress + seconds * 1.5);
		bruh.x = from[0] + (to[0] - from[0]) * bruh.progress;
		bruh.y = from[1] + (to[1] - from[1]) * bruh.progress;
		bruh.hop = Math.sin(bruh.progress * Math.PI) * 88;
		breathe(bruh, 0.1);
		bruh.angle = (to[0] > from[0] ? 1 : -1) * bruh.progress * TURN;
		if (bruh.progress < 1) return;
		bruh.from = bruh.to;
		if (bruh.from === 0) bruh.direction = 1;
		if (bruh.from === points.length - 1) bruh.direction = -1;
		bruh.to = bruh.from + bruh.direction;
		bruh.progress = 0;
		bruh.angle = 0;
		bruh.wait = random(0.7, 2.6);
	}

	function sail(bruh: Bruh, seconds: number) {
		const [from, to, y] = layout.boat;
		bruh.progress += bruh.direction * seconds * 0.018;
		if (bruh.progress >= 1 || bruh.progress <= 0) {
			bruh.progress = Math.min(1, Math.max(0, bruh.progress));
			bruh.direction = bruh.direction === 1 ? -1 : 1;
		}
		bruh.x = from + (to - from) * bruh.progress;
		bruh.y = y - 16 + Math.sin(scene.time * 2) * 3.2;
		bruh.angle = Math.sin(scene.time * 2) * 0.12;
		if (Math.random() < seconds * 5)
			terrain.ripple(
				bruh.x / 2 - bruh.direction * depth.radius(y),
				bruh.y / 2 + 4,
				0.35,
				2,
			);
	}

	function live(bruh: Bruh, seconds: number) {
		const { time } = scene;
		if (bruh.stare > 0) {
			bruh.stare -= seconds;
			bruh.angle += (upright(bruh.angle) - bruh.angle) * ease(seconds, 10);
			breathe(bruh, 0);
			return;
		}
		switch (bruh.role) {
			case "walker":
				return walk(bruh, seconds);
			case "archRoller":
				return rollOverArch(bruh, seconds);
			case "letterHopper":
				return hopLetters(bruh, seconds);
			case "sailor":
				return sail(bruh, seconds);
			case "napper":
				bruh.angle = Math.PI / 2;
				bruh.asleep = true;
				return breathe(bruh, Math.sin(time * 1.6) * 0.05);
			case "reader":
				bruh.angle = -0.18 + Math.sin(time * 0.7) * 0.12;
				return;
			case "lounger": {
				const sideways = bruh.number === 2;
				bruh.angle = sideways
					? Math.PI / 2
					: -0.3 + Math.sin(time * 0.5 + bruh.number) * 0.05;
				bruh.asleep = sideways || scene.sky.mix.night > 0.5;
				return breathe(bruh, Math.sin(time * 1.3 + bruh.number) * 0.04);
			}
			case "camper":
				bruh.angle = Math.sin(time * 0.9 + bruh.number * 2) * 0.16;
				bruh.stretchY = 1 + Math.sin(time * 2 + bruh.number) * 0.03;
		}
	}

	/** Someone up on the letters or the arch is as near to us as what they stand on. */
	function footOf(bruh: Bruh) {
		if (bruh.role === "letterHopper") return layout.letterTops.foot;
		if (bruh.role === "napper") return layout.nap.foot;
		if (bruh.role === "archRoller") return layout.arch.foot;
		if (bruh.role === "reader") return layout.reader.foot;
		return bruh.y;
	}

	const hidden = (_bruh: Bruh) => false;

	function draw(bruh: Bruh) {
		const { brush } = scene;
		const radius = depth.radius(footOf(bruh));
		const slide = scene.lean * (120 + bruh.nature * 180);
		const x = bruh.x - slide;
		const [middle, ground] = [x / 2, bruh.y / 2];

		if (bruh.role === "sailor") {
			drawBruh(brush, bruh.x, bruh.y, radius, bruh.angle);
			const [left, top, half] = [
				Math.round(bruh.x / 2),
				Math.round(ground) - 4,
				Math.round(radius) + 6,
			];
			brush.rect(left - half - 1, top - 1, half * 2 + 2, 1, "#3b1f1a");
			brush.rect(left - half, top, half * 2, 2, "#e0a25f");
			brush.rect(left - half + 2, top + 2, half * 2 - 4, 4, "#8a4f35");
			brush.rect(left - half + 5, top + 6, half * 2 - 10, 2, "#5b3030");
			const oarBase = bruh.direction === 1 ? left - half - 4 : left + half - 4;
			brush.rect(
				oarBase + Math.sin(scene.time * 2.4) * 6,
				top + 4,
				8,
				2,
				"#f1d9a8",
			);
			return;
		}

		if (bruh.role !== "archRoller")
			drawShadow(scene, x, bruh.y, radius * Math.max(0.3, 1 - bruh.hop / 120));
		drawBruh(
			brush,
			x,
			bruh.y - bruh.hop,
			radius,
			bruh.angle - slide / (radius * 2),
			bruh.stretchX,
			bruh.stretchY,
			bruh.asleep,
		);

		if (bruh.role === "lounger" && bruh.number < 2 && scene.sky.mix.day > 0.4) {
			const [left, top] = [Math.round(middle), Math.round(ground - radius) - 6];
			brush.rect(left - 16, top, 32, 2, "#141210");
			for (const lens of [-14, 2])
				brush.rect(left + lens, top + 2, 12, 4, "#141210");
			for (const glint of [-12, 4]) {
				brush.rect(left + glint, top + 2, 3, 2, "#8fb7ff");
				brush.rect(left + glint + 1, top + 4, 2, 1, "#d8e8ff");
			}
		}
		if (bruh.asleep && bruh.stare <= 0)
			drawSnore(brush, scene.time, middle + radius, ground - radius);
		if (bruh.role === "reader") {
			const [left, top] = [middle - radius - 6, ground - 14];
			brush.rect(left - 7, top - 1, 18, 14, "#141e66");
			brush.rect(left - 6, top, 16, 12, "#2c47d7");
			brush.rect(left - 4, top + 2, 12, 6, "#faf6ee");
			brush.rect(left + 1, top, 2, 12, "#1b2c86");
		}
	}

	return {
		bruhs,

		save(): ResidentState[] {
			return bruhs.map(
				({ x, y, angle, progress, direction, wait, from, to }) => ({
					x,
					y,
					angle,
					progress,
					direction,
					wait,
					from,
					to,
				}),
			);
		},

		restore(saved: ResidentState[], elapsed: number) {
			if (saved.length !== bruhs.length) return;
			const maxStop = layout.letterTops.points.length - 1;
			saved.forEach((state, i) => {
				const bruh = bruhs[i];
				if (!bruh) return;
				const stationary =
					bruh.role === "napper" ||
					bruh.role === "reader" ||
					bruh.role === "lounger" ||
					bruh.role === "camper";
				if (!stationary) {
					bruh.x = Number.isFinite(state.x) ? state.x : bruh.x;
					bruh.y = Number.isFinite(state.y) ? state.y : bruh.y;
				}
				bruh.angle = Number.isFinite(state.angle) ? state.angle : bruh.angle;
				bruh.progress = Number.isFinite(state.progress)
					? Math.max(0, Math.min(1, state.progress))
					: bruh.progress;
				bruh.direction = state.direction === -1 ? -1 : 1;
				bruh.wait = Number.isFinite(state.wait) ? Math.max(0, state.wait) : 0;
				bruh.from = Math.max(0, Math.min(maxStop, Math.round(state.from || 0)));
				bruh.to = Math.max(0, Math.min(maxStop, Math.round(state.to || 0)));
			});
			const steps = Math.min(120, Math.max(0, Math.round(elapsed * 20)));
			for (let i = 0; i < steps; i++)
				for (const bruh of bruhs) live(bruh, 1 / 20);
		},

		live(seconds: number) {
			for (const bruh of bruhs) {
				live(bruh, seconds);
				if (bruh.y / 2 > scene.top - 40 && bruh.y / 2 < scene.bottom + 80)
					scene.at(footOf(bruh), () => draw(bruh));
			}
		},

		/** Where a bruh's middle is on screen, in world units. */
		middleOf(bruh: Bruh) {
			const radius = depth.radius(footOf(bruh));
			return {
				x: bruh.x + depth.shift(footOf(bruh), scene.camera) * 2,
				y: bruh.y - bruh.hop - radius * 2,
				radius,
			};
		},
		hidden,

		/** It rains bruhs. */
		storm() {
			for (let i = layout.kind === "wide" ? 46 : 34; i > 0; i--) {
				const [top, bottom] = [scene.top * 2, scene.bottom * 2];
				falling.push({
					x: random(40, layout.width - 40),
					y: top - random(40, 1400),
					speedX: random(-60, 60),
					speedY: 0,
					floor: Math.min(
						layout.height - 16,
						Math.max(
							layout.horizon + 80,
							random(top + (bottom - top) * 0.45, bottom - 20),
						),
					),
					angle: random(0, 6),
					left: random(5, 8),
				});
			}
		},

		fall(seconds: number) {
			const { brush } = scene;
			for (let i = falling.length - 1; i >= 0; i--) {
				const bruh = falling[i];
				bruh.speedY += 1280 * seconds;
				bruh.speedX -= scene.lean * 600 * seconds;
				bruh.y += bruh.speedY * seconds;
				bruh.x += bruh.speedX * seconds;
				const radius = depth.radius(bruh.floor);
				bruh.angle += (bruh.speedX * seconds) / (radius * 2);
				if (bruh.y >= bruh.floor) {
					bruh.y = bruh.floor;
					if (Math.abs(bruh.speedY) > 120) {
						const [x, y] = [
							bruh.x / 2 - depth.shift(bruh.floor, scene.camera),
							bruh.floor / 2,
						];
						if (terrain.isWater(x, y)) {
							terrain.ripple(x, y, 4, 6);
							scene.sparkle(bruh.x / 2, y, "#d8f4ec", 7);
						}
						bruh.speedY *= -0.5;
						bruh.speedX += random(-100, 100);
					} else bruh.speedY = 0;
				}
				bruh.left -= seconds;
				if (bruh.left < 0) {
					falling.splice(i, 1);
					continue;
				}
				const squeeze = Math.min(1, Math.abs(bruh.speedY) / 1000) * 0.12;
				brush.faded(Math.min(1, bruh.left * 2), () =>
					drawBruh(
						brush,
						bruh.x,
						bruh.y,
						radius,
						bruh.angle,
						1 - squeeze,
						1 + squeeze,
					),
				);
			}
		},
		falling: () => falling.length,

		/** What a poked bruh has to say. */
		reply: () => pick(["bruh.", "bruh?", "...", "k.", "bruh"]),
	};
}

export function drawShadow(
	scene: Scene,
	x: number,
	y: number,
	width = scene.depth.radius(y),
) {
	const { brush } = scene;
	const [middle, ground] = [x / 2, y / 2];
	const tall = Math.max(2, width * 0.3);
	// The sun and moon stand behind everybody, so shadows fall toward us.
	brush.faded(0.2, () =>
		brush.ellipse(middle, ground + tall * 0.5, width * 1.12, tall, "#141a3c"),
	);
	brush.faded(0.34, () =>
		brush.ellipse(middle, ground, width * 0.72, tall * 0.55, "#141a3c"),
	);
}
