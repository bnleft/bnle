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
