import type { ProjectId } from "@/data/links";
import { track } from "@vercel/analytics";
import { type Sky, skyAt } from "./clock";
import { isMoonUp, moonShadowPath, sunButtonHeight, sunHeight } from "./depth";
import type { World } from "./engine";
import { type Kind, layouts } from "./layout";
import { openView, panKey, signAt, signSpots } from "./look";
import type { ResidentState } from "./residents";

/** The same line is in world.css. */
const TALL = "(max-aspect-ratio: 9 / 10)";
const SHIFT_KEY = "world:shift";
const VIEW_KEY = "world:view";
const RESIDENTS_KEY = "world:residents";

function find<T extends HTMLElement>(root: HTMLElement, selector: string) {
	const element = root.querySelector<T>(selector);
	if (!element) throw new Error(`The world's page has no ${selector}`);
	return element;
}

function readShift() {
	try {
		return Number(sessionStorage.getItem(SHIFT_KEY)) === 12 ? 12 : 0;
	} catch {
		return 0;
	}
}

function saveShift(hours: number) {
	try {
		if (hours) sessionStorage.setItem(SHIFT_KEY, String(hours));
		else sessionStorage.removeItem(SHIFT_KEY);
	} catch {}
}

function takeResidents(kind: Kind) {
	try {
		const raw = sessionStorage.getItem(RESIDENTS_KEY);
		if (!raw) return undefined;
		sessionStorage.removeItem(RESIDENTS_KEY);
		const saved = JSON.parse(raw) as {
			kind?: string;
			width?: number;
			height?: number;
			at?: number;
			bruhs?: ResidentState[];
		};
		const layout = layouts[kind];
		if (
			saved.kind !== kind ||
			saved.width !== layout.width ||
			saved.height !== layout.height ||
			typeof saved.at !== "number" ||
			!Array.isArray(saved.bruhs)
		)
			return undefined;
		const elapsed = (Date.now() - saved.at) / 1000;
		if (elapsed < 0 || elapsed > 60) return undefined;
		return { bruhs: saved.bruhs, elapsed };
	} catch {
		return undefined;
	}
}

/** Bring the page to life: wake the world up, and let visitors look around in it. */
export function startView(root: HTMLElement) {
	const view = find(root, "[data-view]");
	const stage = find(root, "[data-stage]");
	const canvas = find<HTMLCanvasElement>(root, "canvas");
	const say = find(root, "[data-say]");
	const sun = find<HTMLButtonElement>(root, "[data-sun]");
	const moonShadow = root.querySelector<SVGPathElement>("[data-moon-shadow]");
	const arrows = [
		...root.querySelectorAll<HTMLButtonElement>("button[data-look]"),
	];
	const signs = [...root.querySelectorAll<HTMLElement>("[data-sign]")];
	const tall = matchMedia(TALL);
	const calm = matchMedia("(prefers-reduced-motion: reduce)");
	const touch = matchMedia("(hover: none)");

	let world: World | undefined;
	let starting: AbortController | undefined;
	/** Hours the clock is ahead because someone poked the sun. */
	let shift = readShift();

	// ---- the light, for the still picture and the colour around the world

	const now = () => skyAt(new Date(), world?.hourShift() ?? shift);
	const showLight = (sky: Sky = now()) => {
		const el = document.documentElement;
		el.dataset["light"] = sky.light;
		el.dataset["orb"] = isMoonUp(sky.altitude) ? "moon" : "sun";
		for (const kind of ["wide", "tall"] as const) {
			const layout = layouts[kind];
			const y = sunHeight(layout, sky.altitude);
			el.style.setProperty(
				`--${kind}-orb-y`,
				`${(((y * 2) / layout.height) * 100).toFixed(3)}%`,
			);
			el.style.setProperty(
				`--${kind}-sun-y`,
				`${(((sunButtonHeight(layout, y) * 2) / layout.height) * 100).toFixed(3)}%`,
			);
		}
		moonShadow?.setAttribute("d", moonShadowPath(sky.phase));
	};
	setInterval(() => showLight(), 60_000);
	document.addEventListener("visibilitychange", () => showLight());

	// ---- waking the world up

	const room = () => Math.max(0, view.scrollWidth - view.clientWidth);
	const clampedLeft = () => Math.max(0, Math.min(room(), view.scrollLeft));
	const panOffset = () =>
		view.scrollWidth > 0
			? ((clampedLeft() - room() / 2) / view.scrollWidth) *
				(layouts.wide.width / 2)
			: 0;

	/** Start over, for the window's shape as it is now. Only the latest start ever gets to finish. */
	async function wake() {
		shift = world?.hourShift() ?? shift;
		starting?.abort();
		world = undefined;
		root.classList.remove("alive");
		for (const sign of signs) sign.classList.remove("on");
		sun.hidden = false;
		showLight();
		look();
		if (calm.matches) return;

		const mine = new AbortController();
		starting = mine;
		const kind: Kind = tall.matches ? "tall" : "wide";
		const savedResidents = takeResidents(kind);
		try {
			const { startWorld } = await import("./engine");
			const next = await startWorld({
				kind,
				canvas,
				stage,
				say,
				hourShift: shift,
				initialPan: kind === "wide" ? panOffset() : 0,
				...(savedResidents && { savedResidents }),
				signal: mine.signal,
				onPoint: (id) => {
					for (const sign of signs)
						sign.classList.toggle("on", sign.dataset["sign"] === id);
					positionCaption();
				},
			});
			if (mine.signal.aborted) return;
			world = next;
			look();
			root.classList.add("alive");
			world.run();
		} catch (problem) {
			if (mine.signal.aborted) return;
			// The still picture and every link are already there, so the page simply stays as it is.
			mine.abort();
			console.warn("The world stayed asleep:", problem);
		}
	}
	calm.addEventListener("change", wake);

	sun.addEventListener("click", () => {
		if (world) {
			world.toggleSun();
			shift = world.hourShift();
			saveShift(shift);
			showLight();
			return;
		}
		// Nothing moves, so the light changes at once.
		shift = shift ? 0 : 12;
		saveShift(shift);
		// A world that is still loading starts again with the new hour.
		if (starting && !starting.signal.aborted) wake();
		else showLight();
	});

	// ---- looking around

	/** Where the view is, from 0 on the left to 1 on the right. */
	let middle = 0.5;
	let saveTimer: ReturnType<typeof setTimeout> | undefined;
	const spots = {
		wide: signSpots(layouts.wide),
		tall: signSpots(layouts.tall),
	};

	// Remember the last position before the browser resizes the old map away.
	let kind: Kind = tall.matches ? "tall" : "wide";
	type Position = { mid: number; y: number; project: ProjectId };
	const positions: Partial<Record<Kind, Position>> = {};

	// Follow the map with Tab. Keep the profile group together above the
	// projects in portrait, where the post stands by the very first island.
	function orderLinks() {
		const focused = document.activeElement;
		const profiles = find(stage, "nav");
		const projects = find(stage, "ul");
		const heading = find(stage, "#projects");
		if (kind === "tall") heading.before(profiles);
		else projects.after(profiles);
		for (const { id } of [...spots[kind]].sort((a, b) => a.at - b.at)) {
			const item = signs.find(
				(sign) => sign.dataset["sign"] === id,
			)?.parentElement;
			if (item) projects.append(item);
		}
		if (focused instanceof HTMLAnchorElement && stage.contains(focused)) {
			focused.focus({ preventScroll: true });
		}
	}
	orderLinks();

	tall.addEventListener("change", () => {
		const previous = positions[kind];
		kind = tall.matches ? "tall" : "wide";
		const saved = positions[kind];
		const project = signs.find((sign) => sign.matches(":focus-visible"))
			?.dataset["sign"] as ProjectId | undefined;
		const target = project ?? previous?.project;
		if (saved && saved.project === target) {
			view.scrollLeft = saved.mid * room();
			window.scrollTo(0, saved.y);
		} else {
			openView(view, layouts.wide.depth.slide, false);
			const spot = spots[kind].find((spot) => spot.id === target);
			if (spot) {
				if (kind === "wide") view.scrollLeft = spot.at * room();
				else
					window.scrollTo(
						0,
						spot.at * (view.clientHeight - window.innerHeight),
					);
			}
		}
		orderLinks();
		wake();
		if (
			document.activeElement instanceof HTMLAnchorElement &&
			stage.contains(document.activeElement)
		) {
			document.activeElement.scrollIntoView({
				block: "nearest",
				inline: "nearest",
			});
		}
		saveView();
	});

	function saveView() {
		try {
			sessionStorage.setItem(
				VIEW_KEY,
				JSON.stringify({
					kind: tall.matches ? "tall" : "wide",
					mid: Number(middle.toFixed(4)),
					y: Math.round(window.scrollY),
				}),
			);
		} catch {}
	}

	function look() {
		if (tall.matches !== (kind === "tall")) return;
		const max = room();
		const left = clampedLeft();
		if (max > 0) middle = left / max;
		document.documentElement.dataset["edge"] =
			tall.matches && window.scrollY > 160 ? "bottom" : "";
		if (!tall.matches && view.scrollWidth > 0) {
			const orbShift =
				((left - max / 2) / view.scrollWidth) * layouts.wide.depth.slide * 170;
			document.documentElement.style.setProperty(
				"--orb-x",
				`${orbShift.toFixed(3)}cqw`,
			);
		}
		clearTimeout(saveTimer);
		saveTimer = setTimeout(saveView, 120);
		world?.pan(panOffset());
		for (const arrow of arrows) {
			const leftward = arrow.dataset["look"] === "-1";
			arrow.hidden = max <= 4;
			// Not `disabled`, which would take the keyboard's focus away.
			arrow.setAttribute(
				"aria-disabled",
				String(leftward ? left < 4 : left > max - 4),
			);
		}
		const page = document.documentElement;
		const down = page.scrollHeight - window.innerHeight;
		const progress = tall.matches
			? down > 0
				? window.scrollY / down
				: 0.5
			: middle;
		const near = signAt(spots[kind], progress);
		positions[kind] = { mid: middle, y: window.scrollY, project: near };
		if (touch.matches) {
			for (const sign of signs)
				sign.classList.toggle("near", sign.dataset["sign"] === near);
		}
		positionCaption();
	}
	const turn = (direction: number) =>
		view.scrollBy({
			left: direction * view.clientWidth * 0.55,
			behavior: calm.matches ? "auto" : "smooth",
		});

	for (const arrow of arrows)
		arrow.addEventListener("click", () => turn(Number(arrow.dataset["look"])));
	view.addEventListener("scroll", look, { passive: true });
	window.addEventListener("scroll", look, { passive: true });
	window.addEventListener("pagehide", () => {
		saveView();
		if (!world) return;
		try {
			const kind: Kind = tall.matches ? "tall" : "wide";
			const layout = layouts[kind];
			sessionStorage.setItem(
				RESIDENTS_KEY,
				JSON.stringify({
					kind,
					width: layout.width,
					height: layout.height,
					at: Date.now(),
					bruhs: world.saveResidents(),
				}),
			);
		} catch {}
	});
	window.addEventListener("resize", () => {
		if (tall.matches !== (kind === "tall")) return;
		view.scrollLeft = middle * room();
		look();
	});
	view.addEventListener(
		"wheel",
		(event) => {
			const max = room();
			if (tall.matches || event.ctrlKey || max <= 0) return;
			const page = document.documentElement;
			// On sideways phone with large vertical scroll, leave vertical wheel alone.
			const scrolls = page.scrollHeight > window.innerHeight + 60;
			const vertical = Math.abs(event.deltaY) > Math.abs(event.deltaX);
			if (vertical && scrolls) return;
			// Clamp horizontal panning strictly within [0, max] so macOS trackpads never rubber-band past the edges.
			const delta = vertical ? event.deltaY : event.deltaX;
			view.scrollLeft = Math.max(0, Math.min(max, view.scrollLeft + delta));
			event.preventDefault();
		},
		{ passive: false },
	);
	window.addEventListener("keydown", (event) => {
		const direction = panKey(event);
		if (!direction || room() <= 0) return;
		event.preventDefault();
		turn(direction);
	});

	// One description at a time. Focus wins over the pointer and scroll hints.
	// Measure after native focus scrolling and the canvas camera have moved.
	let captionFrame = 0;
	function positionCaption() {
		if (captionFrame) return;
		captionFrame = requestAnimationFrame(() => {
			captionFrame = 0;
			const active =
				signs.find((sign) => sign.matches(":focus-visible")) ??
				signs.find((sign) => !touch.matches && sign.matches(":hover")) ??
				signs.find((sign) => sign.classList.contains("on")) ??
				signs.find((sign) => sign.classList.contains("near"));
			const box = active?.getBoundingClientRect();
			const visible =
				box &&
				box.left >= 0 &&
				box.right <= window.innerWidth &&
				box.top >= 0 &&
				box.bottom <= window.innerHeight;
			for (const sign of signs)
				sign.classList.toggle("described", Boolean(visible && sign === active));
			if (!active || !box || !visible) return;
			const caption = find(active, ".caption");
			const below = tall.matches && active.dataset["sign"] !== "bruhs";
			const height = caption.offsetHeight + 10;
			const width = caption.offsetWidth;
			caption.classList.toggle(
				"above",
				below && box.bottom + height > window.innerHeight && box.top > height,
			);
			caption.classList.toggle(
				"below",
				!below && box.top < height && box.bottom + height < window.innerHeight,
			);
			const left = tall.matches
				? active.classList.contains("from-left")
					? box.left
					: box.right - width
				: box.left + (box.width - width) / 2;
			// Leave the tip of the adjacent wooden plank clear on small phones.
			const edge =
				tall.matches && active.dataset["sign"] === "ogling"
					? window.innerWidth * 0.59
					: window.innerWidth;
			const bounded = Math.max(12, Math.min(edge - width - 12, left));
			caption.style.marginLeft = `${bounded - left}px`;
		});
	}
	document.fonts.ready.then(positionCaption);

	// ---- signs light up while they are pointed at

	for (const sign of signs) {
		const id = sign.dataset["sign"] as ProjectId;
		for (const event of ["pointerenter", "focus"])
			sign.addEventListener(event, () => {
				world?.point(id);
				positionCaption();
			});
		for (const event of ["pointerleave", "blur"])
			sign.addEventListener(event, () => {
				world?.point(null);
				positionCaption();
			});
	}
	root.querySelectorAll<HTMLElement>("[data-plank]").forEach((plank, i) => {
		for (const event of ["pointerenter", "focus"])
			plank.addEventListener(event, () => world?.pointPlank(i));
		for (const event of ["pointerleave", "blur"])
			plank.addEventListener(event, () => world?.pointPlank(null));
	});

	// Browsers leave a link that is only half in view where it is.
	root.addEventListener("focusin", ({ target }) => {
		if (target instanceof HTMLAnchorElement && target.matches(":focus-visible"))
			target.scrollIntoView({ block: "nearest", inline: "nearest" });
	});

	// ---- visits to projects and profiles

	for (const link of root.querySelectorAll<HTMLAnchorElement>(
		"a[data-link-type][data-destination]",
	)) {
		const recordClick = () => {
			track("Outbound click", {
				type: link.dataset["linkType"] ?? "",
				destination: link.dataset["destination"] ?? "",
			});
		};
		link.addEventListener("click", recordClick);
		link.addEventListener("auxclick", (event) => {
			if (event.button === 1) recordClick();
		});
	}

	wake();
}
