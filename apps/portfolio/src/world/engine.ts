import type { ProjectId } from "@/data/links";
import { loadArt } from "./art";
import { createBrush, surface } from "./brush";
import { clockText, skyAt } from "./clock";
import { depthOf, sunButtonHeight, sunHeight } from "./depth";
import { createForeground } from "./foreground";
import { type Kind, layouts } from "./layout";
import { createPace } from "./pace";
import { type Bruh, type ResidentState, createResidents } from "./residents";
import { createRobots, robotTalk } from "./robots";
import { type Scene, pick, random } from "./scene";
import { createScenery } from "./scenery";
import { createSky } from "./sky";
import { type Thing, createTerrain } from "./terrain";

/** Safari shows the page behind the clock and its toolbar, outside the window's own height. In CSS pixels. */
const BEHIND_BARS = 120;
/** The longest step the world ever takes at once. Coming back to the tab, it carries on instead of jumping ahead. */
const LONGEST_STEP = 0.08;
const FLOW_STEP = 1 / 30;

/** Which project each landmark belongs to. */
const LANDMARKS: Record<string, ProjectId> = {
	shop: "left",
	arcade: "left",
	caps: "left",
	pad: "left",
	cubes: "bloxed",
	arch: "macroni",
	mill: "mints",
	dome: "shapens",
	book: "ogling",
	hut: "bruhs",
	beach: "bruhs",
	palm: "bruhs",
};

export type WorldOptions = {
	kind: Kind;
	canvas: HTMLCanvasElement;
	/** The box that holds the canvas and the links. It tips and shakes as one. */
	stage: HTMLElement;
	/** Where words pop up. */
	say: HTMLElement;
	/** Hours the clock is ahead of real time, after a visitor poked the sun. */
	hourShift?: number;
	/** Starting horizontal pan offset in picture pixels, so the first frame matches restored scroll. */
	initialPan?: number;
	/** Leave the sun and moon out of the canvas, used when baking the static still pictures. */
	omitSun?: boolean;
	/** Leave roaming characters out of the canvas, used when baking stills so nothing ghosts on wake. */
	omitRoaming?: boolean;
	/** Starting world clock in seconds. Defaults to real time of day so reloads stay continuous. */
	startTime?: number;
	/** Residents captured just before a reload, so walkers pick up where they left off. */
	savedResidents?: { bruhs: ResidentState[]; elapsed: number };
	/** Stops the world, or keeps it from starting. */
	signal: AbortSignal;
	/** The landmark under the mouse changed. */
	onPoint?: (id: ProjectId | null) => void;
};

export type World = Awaited<ReturnType<typeof startWorld>>;

export async function startWorld({
	kind,
	canvas,
	stage,
	say,
	hourShift = 0,
	initialPan = 0,
	omitSun = false,
	omitRoaming = false,
	startTime,
	savedResidents,
	signal,
	onPoint,
}: WorldOptions) {
	const layout = layouts[kind];
	const depth = depthOf(layout);
	const [width, height, horizon] = [
		layout.width / 2,
		layout.height / 2,
		layout.horizon / 2,
	];
	const art = await loadArt(kind, signal);
	/** Waking up is a lot of work. Taps and scrolling get a turn in between. */
	const breathe = () => new Promise((next) => setTimeout(next));
	const frameBox = stage.parentElement ?? stage;

	canvas.width = width;
	canvas.height = height;
	const screen = canvas.getContext("2d");
	if (!screen) throw new Error("This browser can't draw on a canvas");
	const crowd = surface(width, height);
	const brush = createBrush(crowd);
	await breathe();
	const terrain = createTerrain(art, layout, depth);
	await breathe();
	signal.throwIfAborted();

	const queue: { foot: number; draw?: () => void; thing?: Thing }[] = [];
	const sparks: {
		x: number;
		y: number;
		speedX: number;
		speedY: number;
		left: number;
		color: string;
		star?: boolean;
	}[] = [];

	/** Extra hours, moving toward `wantedShift` while time runs forward. */
	let shift = hourShift;
	let wantedShift = hourShift;
	let fixedTime: Date | null = null;
	const now = () => fixedTime ?? new Date();

	const place = (element: HTMLElement, x: number, y: number) => {
		element.style.left = `${(x / layout.width) * 100}%`;
		element.style.top = `${(y / layout.height) * 100}%`;
	};
	const origin = startTime ?? (Date.now() / 1000) % 86400;
	const scene: Scene = {
		layout,
		depth,
		width,
		height,
		horizon,
		brush,
		terrain,
		time: Math.max(0, origin - 24 / 30),
		beat: 0,
		camera: initialPan,
		sky: skyAt(now(), shift),
		top: 0,
		bottom: height,
		left: 0,
		right: width,
		pointer: { x: -99, y: -99, over: false },
		lit: null,
		litPlank: null,
		lean: 0,
		at: (foot, draw) => queue.push({ foot, draw }),
		say(x, y, text) {
			say.textContent = text;
			place(say, x, y);
			say.classList.remove("on");
			void say.offsetWidth;
			say.classList.add("on");
		},
		sparkle(x, y, color, count = 1, lift = 1) {
			for (let i = 0; i < count; i++) {
				sparks.push({
					x: x + brush.offset,
					y,
					speedX: random(-32, 32),
					speedY: -random(24, 76) * lift,
					left: random(0.4, 0.9),
					color,
				});
			}
		},
	};

	const robots = createRobots(scene);
	const scenery = createScenery(scene, art, robots, omitRoaming);
	const residents = createResidents(scene);
	const sky = createSky(scene, art, omitSun);
	const foreground = createForeground(scene, art);

	// ---- the links stay on what they are painted on

	const signLinks = new Map(
		scenery.signs.map(({ id }) => [
			id,
			stage.querySelector<HTMLElement>(`[data-sign="${id}"]`),
		]),
	);
	const planks = [...stage.querySelectorAll<HTMLElement>("[data-plank]")];
	const sunButton = stage.querySelector<HTMLElement>("[data-sun]");
	const slideTo = (element: HTMLElement | null | undefined, pixels: number) => {
		if (element)
			element.style.transform = `translateX(${(pixels / width) * 100}cqw)`;
	};
	function moveLinks() {
		for (const { id, y } of scenery.signs)
			slideTo(signLinks.get(id), depth.shift(y, scene.camera));
		const post = depth.shift(terrain.footOf("post"), scene.camera);
		for (const plank of planks) slideTo(plank, post);
		slideTo(sunButton, sky.sunSlide());
	}

	// ---- one picture of the world

	let panned = initialPan;
	let idle = 0;
	let wantedLean = 0;
	let leanTimer: ReturnType<typeof setTimeout> | undefined;
	let quake = 0;
	let nextLook = 0;
	let paintedMix = "";
	let flowTime = 0;
	let everything = false;
	let lastCamera = Number.NaN;

	function moveCamera(seconds: number) {
		const lookAround =
			kind === "wide" && scene.pointer.over
				? (scene.pointer.x - width / 2) * 0.012
				: 0;
		const away = panned + lookAround - scene.camera;
		scene.camera += away * (Math.abs(away) > 30 ? 1 : Math.min(1, seconds * 9));
		const rounded = Math.round(scene.camera * 2);
		if (rounded === lastCamera) return;
		lastCamera = rounded;
		moveLinks();
	}

	function findVisible() {
		const box = frameBox.getBoundingClientRect();
		const scale = height / (box.height || 1);
		scene.top = Math.max(0, Math.floor((-box.top - BEHIND_BARS) * scale));
		scene.bottom = Math.min(
			height,
			Math.ceil((window.innerHeight + BEHIND_BARS - box.top) * scale),
		);
		if (everything || scene.bottom <= scene.top)
			[scene.top, scene.bottom] = [0, height];
		// Rows further away slide further, and past the edge they show a mirror image.
		const spare = Math.abs(depth.shift(layout.horizon, scene.camera)) + 8;
		scene.left = Math.max(0, Math.floor(-box.left * scale) - spare);
		scene.right = Math.min(
			width,
			Math.ceil((window.innerWidth - box.left) * scale) + spare,
		);
		if (everything || scene.right <= scene.left)
			[scene.left, scene.right] = [0, width];
	}

	function moveSun(seconds: number) {
		if (shift < wantedShift) {
			shift = Math.min(wantedShift, shift + seconds * 2.4);
			if (shift === wantedShift && shift >= 24) shift = wantedShift = 0;
			nextLook = 0;
		}
		if (scene.time < nextLook) return;
		const hurrying = shift !== wantedShift;
		scene.sky = skyAt(now(), shift);
		nextLook = scene.time + 1;
		const { day, night } = scene.sky.mix;
		if (paintedMix !== `${day} ${night}`) {
			paintedMix = `${day} ${night}`;
			terrain.relight(scene.sky.mix);
			brush.rim = night > 0.5 ? "#b9ccff" : day > 0.5 ? "#fff6c4" : "#ffc98a";
		}
		const y = sunHeight(layout, scene.sky.altitude);
		if (sunButton) {
			sunButton.style.top = `${(sunButtonHeight(layout, y) / height) * 100}%`;
		}
		say.classList.toggle("clock", hurrying);
		if (hurrying) {
			say.textContent = clockText(scene.sky.hour);
			place(
				say,
				layout.sun.x,
				Math.max(
					40,
					Math.min(layout.horizon - 10, y * 2 - layout.sun.radius - 8),
				),
			);
		}
	}

	function tilt(seconds: number) {
		scene.lean += (wantedLean - scene.lean) * Math.min(1, seconds * 2.6);
		quake = Math.max(0, quake - seconds);
		const shake = quake ? Math.round(Math.sin(scene.time * 90) * 3) : 0;
		if (scene.lean > 0.002 || quake) {
			if (kind === "tall") {
				const box = frameBox.getBoundingClientRect();
				const pivot =
					box.height > 0
						? Math.max(
								15,
								Math.min(
									85,
									((window.innerHeight / 2 - box.top) / box.height) * 100,
								),
							)
						: 50;
				stage.style.transformOrigin = `50% ${pivot.toFixed(1)}%`;
			}
			const angle = kind === "tall" ? -3.5 : -7;
			const zoom = kind === "tall" ? 0.14 : 0.16;
			stage.style.transform = `translate(${shake}px) rotate(${angle * scene.lean}deg) scale(${1 + zoom * scene.lean})`;
		} else {
			stage.style.transform = "";
			stage.style.transformOrigin = "";
		}
	}

	/** Everyone and everything that stands somewhere, from far to near. A thing rubs out whoever is behind it. */
	function drawCrowd(seconds: number) {
		queue.length = robots.heads.length = robots.redLights.length = 0;
		scenery.stand(seconds);
		residents.live(seconds);
		for (const thing of terrain.visible(
			scene.top,
			scene.bottom,
			scene.left,
			scene.right,
			scene.camera,
		))
			queue.push({ foot: thing.foot, thing });
		queue.sort((a, b) => a.foot - b.foot);
		for (const { foot, draw, thing } of queue) {
			if (draw) {
				brush.offset = depth.shift(foot, scene.camera);
				draw();
			} else if (thing) {
				crowd.globalCompositeOperation = "destination-out";
				crowd.drawImage(
					thing.surface.canvas,
					thing.x + depth.shift(thing.foot, scene.camera),
					thing.y,
				);
				crowd.globalCompositeOperation = "source-over";
			}
		}
		brush.offset = 0;
	}

	function drawSparks(seconds: number) {
		for (let i = sparks.length - 1; i >= 0; i--) {
			const spark = sparks[i];
			spark.left -= seconds;
			if (!spark.star) spark.speedY += 180 * seconds;
			spark.x += spark.speedX * seconds;
			spark.y += spark.speedY * seconds;
			if (spark.left < 0) sparks.splice(i, 1);
			else if (spark.star) {
				for (let tail = 0; tail < 14; tail++)
					brush.faded((1 - tail / 14) * spark.left, () =>
						brush.rect(
							spark.x + tail * 3.5,
							spark.y - tail * 0.8,
							4,
							2,
							"#fff",
						),
					);
			} else brush.rect(spark.x, spark.y, 2, 2, spark.color);
		}
	}

	function frame(wanted: number) {
		const seconds = Math.min(LONGEST_STEP, wanted);
		scene.time += seconds;
		scene.beat = Math.floor(scene.time * 6);
		idle += seconds;
		moveCamera(seconds);
		findVisible();
		moveSun(seconds);
		tilt(seconds);
		const { top, bottom, left, right } = scene;
		const spanW = right - left;
		const spanH = bottom - top;

		flowTime = Math.min(flowTime + seconds, FLOW_STEP * 3);
		while (flowTime > FLOW_STEP) {
			flowTime -= FLOW_STEP;
			if (Math.random() < 0.35) {
				const spot = terrain.someWater(top, bottom);
				if (spot) terrain.ripple(spot.x, spot.y, 0.5, 2);
			}
			terrain.flow(scene.time, scene, scene.pointer, scene.camera);
		}

		crowd.clearRect(left, top, spanW, spanH);
		terrain.refresh(scene);
		drawCrowd(seconds);
		scenery.float(seconds);
		terrain.settle(
			seconds,
			brush,
			scene.camera,
			scene.lean,
			scenery.repairing(),
		);
		scenery.jumpFish(seconds);
		sky.rain(seconds);
		residents.fall(seconds);
		scenery.drawCard(seconds);
		drawSparks(seconds);
		scenery.drawLight();
		scenery.floatLetters(seconds);

		screen?.clearRect(left, top, spanW, spanH);
		if (!screen) return;
		if (top < horizon) {
			brush.target = screen;
			sky.draw(seconds, idle, shift !== wantedShift);
			brush.target = crowd;
		}
		terrain.drawGround(screen, top, bottom, left, right, scene.camera);
		for (const thing of terrain.visible(top, bottom, left, right, scene.camera))
			screen.drawImage(
				thing.surface.canvas,
				thing.x + depth.shift(thing.foot, scene.camera),
				thing.y,
			);
		screen.drawImage(
			crowd.canvas,
			left,
			top,
			spanW,
			spanH,
			left,
			top,
			spanW,
			spanH,
		);
		foreground.draw(screen, seconds);
	}

	// ---- poking things

	function tip() {
		wantedLean = 1;
		clearTimeout(leanTimer);
		leanTimer = setTimeout(() => {
			wantedLean = 0;
		}, 3200);
	}

	let popular: Bruh | null = null;
	let pokes = 0;
	function pokeBruh(bruh: Bruh, x: number, y: number) {
		bruh.stare = 1.7;
		pokes = popular === bruh ? pokes + 1 : 1;
		popular = bruh;
		if (pokes < 5) return scene.say(x, y, residents.reply());
		pokes = 0;
		for (const everyone of residents.bruhs) everyone.stare = 3;
		quake = 0.5;
		scene.say(x, y, "BRUH.");
	}

	/** Whatever is nearest to a spot, as long as it is within reach. */
	function nearest<T>(
		list: readonly T[],
		x: number,
		y: number,
		where: (one: T) => { x: number; y: number },
		reach: number,
	) {
		let [best, closest]: [T | null, number] = [null, reach];
		for (const one of list) {
			const at = where(one);
			const distance = Math.hypot(at.x - x, at.y - y);
			if (distance < closest) [best, closest] = [one, distance];
		}
		return best;
	}

	/** A tap at a spot in world units. `finger` is how many world units 22 px on screen are. */
	function tap(x: number, y: number, finger: number) {
		idle = 0;
		const bruh = nearest(
			residents.bruhs.filter((one) => !residents.hidden(one)),
			x,
			y,
			residents.middleOf,
			Math.max(52, finger),
		);
		if (bruh) {
			const { x: middle, y: center, radius } = residents.middleOf(bruh);
			return pokeBruh(bruh, middle, center - radius * 2 - 8);
		}
		const robot = nearest(
			robots.heads,
			x,
			y,
			(head) => head,
			Math.max(68, finger),
		);
		if (robot)
			return scene.say(
				robot.x,
				robot.y - 76 * robot.size,
				pick(robotTalk[robot.kind]),
			);

		const { at, radius } = layout.billboardTap;
		if (
			Math.hypot(
				at[0] + depth.shift(terrain.footOf("shop"), scene.camera) * 2 - x,
				at[1] - y,
			) < radius
		) {
			scenery.glitch();
			return tip();
		}
		const [column, row] = [Math.floor(x / 2), Math.floor(y / 2)];
		const { index } = terrain.under(column, row, scene.camera);
		if (terrain.isAir(index)) {
			const poked = sky.poke(column, row);
			if (poked === "pour") residents.storm();
			if (poked === "sky")
				sparks.push({
					x: column,
					y: row,
					speedX: -300,
					speedY: 68,
					left: 0.9,
					color: "#fff",
					star: true,
				});
			return;
		}
		if (terrain.isWaterIndex(index)) {
			terrain.ripple(column - depth.shift(row * 2, scene.camera), row, 5, 8);
			return scene.sparkle(column, row, "#d8f4ec", 11);
		}
		terrain.dig(column, row, kind === "wide" ? 18 : 15, scene.camera);
		scenery.digAt(x, y);
	}

	const spotOf = (event: MouseEvent) => {
		const box = stage.getBoundingClientRect();
		return {
			x: ((event.clientX - box.left) / box.width) * layout.width,
			y: ((event.clientY - box.top) / box.height) * layout.height,
			scale: layout.width / box.width,
		};
	};
	const onControl = (event: Event) =>
		event.target instanceof Element &&
		event.target.closest("a, button") !== null;

	let running = false;
	stage.addEventListener(
		"click",
		(event) => {
			if (!running || onControl(event)) return;
			const { x, y, scale } = spotOf(event);
			[scene.pointer.x, scene.pointer.y] = [x / 2, y / 2];
			tap(x, y, 22 * scale);
		},
		{ signal },
	);
	stage.addEventListener(
		"pointermove",
		(event) => {
			if (!running) return;
			const { x, y } = spotOf(event);
			const { pointer } = scene;
			const moved = Math.hypot(x / 2 - pointer.x, y / 2 - pointer.y);
			[pointer.x, pointer.y, pointer.over] = [x / 2, y / 2, true];
			idle = 0;
			const mouse = event.pointerType === "mouse";
			if (mouse) {
				const thing = terrain.under(pointer.x, pointer.y, scene.camera).thing;
				point(thing ? (LANDMARKS[thing.name] ?? null) : null);
			}
			if (moved > 2 && moved < 120)
				terrain.ripple(
					pointer.x - depth.shift(pointer.y * 2, scene.camera),
					pointer.y,
					Math.min(0.55, moved * 0.03),
					2,
				);
			if (mouse && event.buttons && moved > 4 && !onControl(event))
				terrain.dig(pointer.x, pointer.y, 7, scene.camera);
		},
		{ signal },
	);
	stage.addEventListener(
		"pointerleave",
		() => {
			scene.pointer.over = false;
			point(null);
		},
		{ signal },
	);
	let typed = "";
	window.addEventListener(
		"keydown",
		(event) => {
			if (
				!running ||
				event.key.length !== 1 ||
				event.metaKey ||
				event.ctrlKey ||
				event.altKey
			)
				return;
			typed = (typed + event.key.toLowerCase()).slice(-4);
			if (typed === "bruh") residents.storm();
			if (typed === "left") tip();
		},
		{ signal },
	);

	/** A landmark under the mouse lights its sign up. A sign under the mouse or in focus wins. */
	let landmark: ProjectId | null = null;
	let sign: ProjectId | null = null;
	function point(id: ProjectId | null) {
		if (id === landmark) return;
		landmark = id;
		scene.lit = sign ?? landmark;
		onPoint?.(landmark);
	}

	// ---- running

	let loop = 0;
	let last = 0;
	const isTimeToDraw = createPace();
	function tick(time: number) {
		loop = requestAnimationFrame(tick);
		const seconds = (time - last) / 1000;
		if (!isTimeToDraw(seconds)) return;
		last = time;
		frame(seconds);
	}
	signal.addEventListener("abort", () => {
		running = false;
		cancelAnimationFrame(loop);
		clearTimeout(leanTimer);
		stage.style.transform = "";
		stage.style.transformOrigin = "";
		for (const element of [...signLinks.values(), ...planks, sunButton])
			element?.style.removeProperty("transform");
		sunButton?.style.removeProperty("top");
		say.classList.remove("on", "clock");
	});

	/** Let the world settle, so the first picture is already in full swing. */
	async function warmUp() {
		for (let i = 0; i < 24; i++) {
			if (i % 4 === 0) await breathe();
			signal.throwIfAborted();
			everything = true;
			frame(1 / 30);
			everything = false;
		}
	}
	await warmUp();
	if (savedResidents)
		residents.restore(savedResidents.bruhs, savedResidents.elapsed);

	return {
		frame,
		saveResidents: residents.save,
		run() {
			if (running || signal.aborted) return;
			running = true;
			last = performance.now();
			loop = requestAnimationFrame(tick);
		},
		/** Where the view is, in picture pixels from the middle. */
		pan(offset: number) {
			panned = offset;
		},
		/** The sign being pointed at or focused, if any. */
		point(id: ProjectId | null) {
			sign = id;
			scene.lit = sign ?? landmark;
		},
		/** The navigation signpost plank being pointed at or focused, if any. */
		pointPlank(index: number | null) {
			scene.litPlank = index;
		},
		toggleSun() {
			idle = 0;
			if (shift === wantedShift) wantedShift += 12;
		},
		hourShift: () => wantedShift % 24,

		/** For the check page and for drawing the still pictures. */
		inspect: {
			scene,
			robots,
			residents,
			scenery,
			sky,
			terrain,
			foreground,
			tap: (x: number, y: number) => tap(x, y, 44),
			tip,
			drawEverything(on: boolean) {
				everything = on;
			},
			setTime(time: Date | null) {
				fixedTime = time;
				nextLook = 0;
			},
			hurrying: () => shift !== wantedShift,
			idle: () => idle,
		},
	};
}
