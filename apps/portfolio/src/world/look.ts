import type { ProjectId } from "../data/links.ts";
import type { Layout } from "./layout.ts";

type Key = Pick<
	KeyboardEvent,
	"key" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey"
>;

/** Which way an arrow key looks: -1 left, 1 right. Keys held with a modifier belong to the browser. */
export function panKey({ key, metaKey, ctrlKey, altKey, shiftKey }: Key) {
	if (metaKey || ctrlKey || altKey || shiftKey) return 0;
	return key === "ArrowLeft" ? -1 : key === "ArrowRight" ? 1 : 0;
}

export type Spot = { id: ProjectId; at: number };

/** How far along the way you scroll each sign stands, from 0 to 1. */
export function signSpots(layout: Layout): Spot[] {
	const wide = layout.kind === "wide";
	return Object.entries(layout.signs).map(([id, [x, y]]) => ({
		id: id as ProjectId,
		at: wide ? x / layout.width : y / layout.height,
	}));
}

/**
 * The sign that shows its description on a touch screen, where nothing can hover. The spot it is
 * picked by moves from the start of the screen to the end as you scroll, so the first and last signs
 * get their turn too.
 */
export function signAt(spots: Spot[], progress: number): ProjectId {
	return spots.reduce((best, spot) =>
		Math.abs(spot.at - progress) < Math.abs(best.at - progress) ? spot : best,
	).id;
}

/**
 * Open on the name, also where the wide world is bigger than the window, like on a sideways phone.
 * The page runs this before anything is drawn, as a copy of its text, so it can't use anything
 * outside itself.
 */
export function lookAtName(view: HTMLElement) {
	view.scrollLeft = (view.scrollWidth - view.clientWidth) / 2;
	const { width, height } = view.getBoundingClientRect();
	const wide = width > height && height > window.innerHeight;
	window.scrollTo(0, wide ? height * 0.63 - window.innerHeight * 0.55 : 0);
}

/**
 * Restore where the visitor was looking on refresh, or open on the name on a fresh visit.
 * Serialized inline into the page before first paint, so it must stay self-contained.
 */
export function openView(view: HTMLElement, wideSlide = 0.17) {
	const tall = matchMedia("(max-aspect-ratio: 9 / 10)").matches;
	const kind = tall ? "tall" : "wide";
	let saved: { kind?: string; mid?: number; y?: number } | null = null;
	try {
		const raw = sessionStorage.getItem("world:view");
		if (raw) saved = JSON.parse(raw);
	} catch {}
	if (
		saved &&
		saved.kind === kind &&
		typeof saved.mid === "number" &&
		typeof saved.y === "number"
	) {
		if ("scrollRestoration" in history) history.scrollRestoration = "manual";
		const room = Math.max(0, view.scrollWidth - view.clientWidth);
		const left = Math.max(0, Math.min(1, saved.mid)) * room;
		view.scrollLeft = left;
		window.scrollTo(0, Math.max(0, saved.y));
		document.documentElement.dataset["edge"] =
			tall && saved.y > 160 ? "bottom" : "";
		if (!tall && view.scrollWidth > 0) {
			const shift = ((left - room / 2) / view.scrollWidth) * wideSlide * 170;
			document.documentElement.style.setProperty(
				"--orb-x",
				`${shift.toFixed(3)}cqw`,
			);
		}
		return;
	}
	view.scrollLeft = (view.scrollWidth - view.clientWidth) / 2;
	const { width, height } = view.getBoundingClientRect();
	const wide = width > height && height > window.innerHeight;
	window.scrollTo(0, wide ? height * 0.63 - window.innerHeight * 0.55 : 0);
}
