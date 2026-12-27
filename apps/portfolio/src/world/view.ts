import type { ProjectId } from "@/data/links";
import { track } from "@vercel/analytics";
import { type Light, skyAt } from "./clock";
import type { World } from "./engine";
import { type Kind, layouts } from "./layout";
import { lookAtName, panKey, signAt, signSpots } from "./look";

/** The same line is in world.css. */
const TALL = "(max-aspect-ratio: 9 / 10)";

function find<T extends HTMLElement>(root: HTMLElement, selector: string) {
	const element = root.querySelector<T>(selector);
	if (!element) throw new Error(`The world's page has no ${selector}`);
	return element;
}

/** Bring the page to life: wake the world up, and let visitors look around in it. */
export function startView(root: HTMLElement) {
	const view = find(root, "[data-view]");
	const stage = find(root, "[data-stage]");
	const canvas = find<HTMLCanvasElement>(root, "canvas");
	const say = find(root, "[data-say]");
	const sun = find<HTMLButtonElement>(root, "[data-sun]");
	const pause = find<HTMLButtonElement>(root, "[data-pause]");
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
	let shift = 0;
	let paused = false;

	// ---- the light, for the still picture and the colour around the world

	const now = () => skyAt(new Date(), world?.hourShift() ?? shift);
	const showLight = (light: Light = now().light) => {
		document.documentElement.dataset["light"] = light;
	};
	setInterval(() => showLight(), 60_000);
	document.addEventListener("visibilitychange", () => showLight());

	// ---- waking the world up

	/** Start over, for the window's shape as it is now. Only the latest start ever gets to finish. */
	async function wake() {
		shift = world?.hourShift() ?? shift;
		starting?.abort();
		world = undefined;
		root.classList.remove("alive");
		pause.hidden = true;
		sun.hidden = false;
		showLight();
		look();
		if (calm.matches) return;

		const mine = new AbortController();
		starting = mine;
		const kind: Kind = tall.matches ? "tall" : "wide";
		try {
			const { startWorld } = await import("./engine");
			const next = await startWorld({
				kind,
				canvas,
				stage,
				say,
				hourShift: shift,
				signal: mine.signal,
				onPoint: (id) => {
					for (const sign of signs)
						sign.classList.toggle("on", sign.dataset["sign"] === id);
				},
			});
			if (mine.signal.aborted) return;
			world = next;
			root.classList.add("alive");
			pause.hidden = false;
			look();
			if (!paused) world.run();
		} catch (problem) {
			if (mine.signal.aborted) return;
			// The still picture and every link are already there, so the page simply stays as it is.
			mine.abort();
			console.warn("The world stayed asleep:", problem);
		}
	}
	tall.addEventListener("change", () => {
		lookAtName(view);
		wake();
	});
	calm.addEventListener("change", wake);

	sun.addEventListener("click", () => {
		if (world && !paused) {
			world.toggleSun();
			showLight();
			return;
		}
		// Nothing moves, so the light changes at once.
		const waking = world || (starting && !starting.signal.aborted);
		shift = (world?.hourShift() ?? shift) ? 0 : 12;
		// A world that is paused, or still loading, starts again with the new hour.
		world = undefined;
		if (waking) wake();
		else showLight();
	});

	pause.addEventListener("click", () => {
		paused = !paused;
		pause.setAttribute("aria-pressed", String(paused));
		if (paused) world?.pause();
		else world?.run();
	});

	// ---- looking around

	const room = () => view.scrollWidth - view.clientWidth;
	/** Where the view is, from 0 on the left to 1 on the right. */
	let middle = 0.5;
	const spots = {
		wide: signSpots(layouts.wide),
		tall: signSpots(layouts.tall),
	};

	function look() {
		const left = view.scrollLeft;
		if (room() > 0) middle = left / room();
		world?.pan(
			((left - room() / 2) / view.scrollWidth) * (layouts.wide.width / 2),
		);
		for (const arrow of arrows) {
			const leftward = arrow.dataset["look"] === "-1";
			arrow.hidden = room() <= 4;
			// Not `disabled`, which would take the keyboard's focus away.
			arrow.setAttribute(
				"aria-disabled",
				String(leftward ? left < 4 : left > room() - 4),
			);
		}
		if (!touch.matches) return;
		const page = document.documentElement;
		const down = page.scrollHeight - window.innerHeight;
		const progress = tall.matches
			? down > 0
				? window.scrollY / down
				: 0.5
			: middle;
		const near = signAt(spots[tall.matches ? "tall" : "wide"], progress);
		for (const sign of signs)
			sign.classList.toggle("near", sign.dataset["sign"] === near);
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
	window.addEventListener("resize", () => {
		view.scrollLeft = middle * room();
		look();
	});
	view.addEventListener(
		"wheel",
		(event) => {
			const page = document.documentElement;
			const scrolls = page.scrollHeight > window.innerHeight + 2;
			if (scrolls || event.ctrlKey || room() <= 0) return;
			if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
			view.scrollLeft += event.deltaY;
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

	// ---- signs light up while they are pointed at

	for (const sign of signs) {
		const id = sign.dataset["sign"] as ProjectId;
		for (const event of ["pointerenter", "focus"])
			sign.addEventListener(event, () => world?.point(id));
		for (const event of ["pointerleave", "blur"])
			sign.addEventListener(event, () => world?.point(null));
	}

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
