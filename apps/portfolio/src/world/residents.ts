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

/** One round native 1x deadpan face. `x` and `y` are world units where it touches the ground, `radius` is native 1x pixels. */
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
	const reachX = Math.ceil(radius * stretchX) + 1;
	const reachY = Math.ceil(radius * stretchY) + 1;
	const outline = 1 - Math.max(1.0, radius * 0.12) / radius;
	const edge = outline - Math.max(1.0, radius * 0.14) / radius;
	const eyeHeight = asleep ? 0.08 : 0.135;

	const colorAt = (column: number, row: number) => {
		const across = column / (radius * stretchX);
		const down = row / (radius * stretchY);
		const distance = Math.hypot(across, down);
		if (distance > 1.04) return "";
		if (distance > outline) return down < 0.15 ? "#8a5a22" : "#5a361a";
		if (distance < 0.9) {
			const faceX = across * cos + down * sin;
			const faceY = down * cos - across * sin;
			if (inEllipse(Math.abs(faceX) - 0.35, faceY + 0.22, 0.21, eyeHeight))
				return "#141210";
			if (inEllipse(faceX, faceY - 0.3, 0.43, 0.105))
				return faceY > 0.33 ? "#c94238" : "#ec5a4e";
		}
		if (distance > edge && down < -0.25) return brush.rim;
		const shade = across * 0.45 + down;
		if (shade > 0.9) return "#b87924";
		if (shade > 0.7) return "#d49931";
		if (shade > 0.46) return "#ecc045";
		if (shade < -0.56 && distance < 0.82) return "#fff6be";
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

/** Three letters z drifting up from someone asleep, at native 1x pixels. */
export function drawSnore(
	brush: Brush,
	time: number,
	x: number,
	y: number,
	scale = 1,
) {
	for (let i = 0; i < 3; i++) {
		const part = (time * 0.35 + i / 3) % 1;
		const left = Math.round(x + part * 9 * scale);
		const top = Math.round(y - part * 19 * scale);
		const size = Math.max(2, Math.round((2 + part * 2) * scale));
		brush.faded(1 - part, () => {
			brush.rect(left, top, size + 1, 1, "#fff");
			for (let j = 1; j < size; j++)
				brush.rect(left + size - j, top + j, 1, 1, "#fff");
			brush.rect(left, top + size, size + 1, 1, "#fff");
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
			const speed = hops ? 30 : 38;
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
				layout.arch.y + 20,
				layout.arch.y - Math.sin(archAround) * layout.arch.height + 2,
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
		const speed = bruh.hops ? 30 : 38;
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
			bruh.hop = height * 16;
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
		bruh.y = Math.min(arch.y + 20, arch.y - Math.sin(around) * arch.height + 2);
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
		bruh.hop = Math.sin(bruh.progress * Math.PI) * 44;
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
		bruh.y = y - 8 + Math.sin(scene.time * 2) * 1.6;
		bruh.angle = Math.sin(scene.time * 2) * 0.12;
		if (Math.random() < seconds * 5)
			terrain.ripple(
				bruh.x / 2 - bruh.direction * depth.radius(y),
				bruh.y / 2 + 2,
				0.35,
				1,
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
		const slide = scene.lean * (60 + bruh.nature * 90);
		const x = bruh.x - slide;
		const [middle, ground] = [x / 2, bruh.y / 2];

		if (bruh.role === "sailor") {
			drawBruh(brush, bruh.x, bruh.y, radius, bruh.angle);
			const [left, top, half] = [
				Math.round(bruh.x / 2),
				Math.round(ground) - 2,
				Math.round(radius) + 3,
			];
			brush.rect(left - half - 1, top - 1, half * 2 + 2, 1, "#3b1f1a");
			brush.rect(left - half, top, half * 2, 1, "#e0a25f");
			brush.rect(left - half + 1, top + 1, half * 2 - 2, 2, "#8a4f35");
			brush.rect(left - half + 2, top + 3, half * 2 - 4, 1, "#5b3030");
			const oarBase = bruh.direction === 1 ? left - half - 2 : left + half - 2;
			brush.rect(
				oarBase + Math.sin(scene.time * 2.4) * 3,
				top + 2,
				4,
				1,
				"#f1d9a8",
			);
			return;
		}

		if (bruh.role !== "archRoller")
			drawShadow(scene, x, bruh.y, radius * Math.max(0.3, 1 - bruh.hop / 60));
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
			const [left, top] = [Math.round(middle), Math.round(ground - radius) - 3];
			brush.rect(left - 8, top, 16, 1, "#141210");
			for (const lens of [-7, 1])
				brush.rect(left + lens, top + 1, 6, 2, "#141210");
			for (const glint of [-6, 2])
				brush.rect(left + glint, top + 1, 2, 1, "#8fb7ff");
		}
		if (bruh.asleep && bruh.stare <= 0)
			drawSnore(brush, scene.time, middle + radius, ground - radius);
		if (bruh.role === "reader") {
			const [left, top] = [
				Math.round(middle - radius - 3),
				Math.round(ground - 7),
			];
			brush.rect(left - 4, top - 1, 10, 8, "#141e66");
			brush.rect(left - 3, top, 8, 6, "#2c47d7");
			brush.rect(left - 2, top + 1, 6, 3, "#faf6ee");
			brush.rect(left + 1, top, 1, 6, "#1b2c86");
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
				if (bruh.y / 2 > scene.top - 24 && bruh.y / 2 < scene.bottom + 44)
					scene.at(footOf(bruh), () => draw(bruh));
			}
		},

		middleOf(bruh: Bruh) {
			const radius = depth.radius(footOf(bruh));
			return {
				x: bruh.x + depth.shift(footOf(bruh), scene.camera) * 2,
				y: bruh.y - bruh.hop - radius * 2,
				radius,
			};
		},
		hidden,

		storm() {
			for (let i = layout.kind === "wide" ? 46 : 34; i > 0; i--) {
				const [top, bottom] = [scene.top * 2, scene.bottom * 2];
				falling.push({
					x: random(20, layout.width - 20),
					y: top - random(20, 700),
					speedX: random(-30, 30),
					speedY: 0,
					floor: Math.min(
						layout.height - 8,
						Math.max(
							layout.horizon + 40,
							random(top + (bottom - top) * 0.45, bottom - 10),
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
				bruh.speedY += 640 * seconds;
				bruh.speedX -= scene.lean * 300 * seconds;
				bruh.y += bruh.speedY * seconds;
				bruh.x += bruh.speedX * seconds;
				const radius = depth.radius(bruh.floor);
				bruh.angle += (bruh.speedX * seconds) / (radius * 2);
				if (bruh.y >= bruh.floor) {
					bruh.y = bruh.floor;
					if (Math.abs(bruh.speedY) > 60) {
						const [x, y] = [
							bruh.x / 2 - depth.shift(bruh.floor, scene.camera),
							bruh.floor / 2,
						];
						if (terrain.isWater(x, y)) {
							terrain.ripple(x, y, 2, 3);
							scene.sparkle(bruh.x / 2, y, "#d8f4ec", 7);
						}
						bruh.speedY *= -0.5;
						bruh.speedX += random(-50, 50);
					} else bruh.speedY = 0;
				}
				bruh.left -= seconds;
				if (bruh.left < 0) {
					falling.splice(i, 1);
					continue;
				}
				const squeeze = Math.min(1, Math.abs(bruh.speedY) / 500) * 0.12;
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
	const tall = Math.max(1, width * 0.3);
	brush.faded(0.2, () =>
		brush.ellipse(middle, ground + tall * 0.5, width * 1.12, tall, "#141a3c"),
	);
	brush.faded(0.34, () =>
		brush.ellipse(middle, ground, width * 0.72, tall * 0.55, "#141a3c"),
	);
}
