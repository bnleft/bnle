import type { Layout } from "./layout.ts";

const clamp = (value: number) => Math.max(0, Math.min(1, value));

export type Depth = ReturnType<typeof depthOf>;

/** What standing at a height `y` in the picture means: how near, how big, and how far it slides. */
export function depthOf(layout: Layout) {
	const { horizon, height, depth } = layout;
	/** 0 at the horizon, 1 right in front of us. */
	const near = (y: number) => clamp((y - horizon) / depth.span);
	return {
		near,
		/** Picture pixels something slides sideways when the view has moved by `camera`. Far things slide along with the view, so near things seem to move faster. */
		shift: (y: number, camera: number) =>
			Math.round(
				depth.slide * (1 - clamp((y - horizon) / (height - horizon))) * camera,
			),
		/** A bruh's radius in picture pixels. */
		radius: (y: number) => depth.bruh[0] + depth.bruh[1] * near(y),
		/** How much bigger or smaller a robot is drawn. */
		size: (y: number) => depth.robot[0] + depth.robot[1] * near(y),
	};
}

/** Below this the sun has set and the moon is up. */
const SUNSET = -0.07;
export const isMoonUp = (altitude: number) => altitude < SUNSET;

/** How far down the picture the middle of the sun or moon is, in picture pixels. */
export function sunHeight(layout: Layout, altitude: number) {
	const horizon = layout.horizon / 2;
	const radius = layout.sun.radius / 2;
	const up = isMoonUp(altitude) ? SUNSET - altitude : altitude - SUNSET;
	const rising = Math.min(1, up / 0.13);
	const part = clamp((up - 0.13) / 0.82);
	const climb = part * part * (3 - 2 * part);
	return (
		horizon +
		radius * 1.2 -
		rising * radius * 1.62 -
		climb * (horizon * 0.56 - radius * 0.42)
	);
}

/** The sun button stays above the water, so a low sun can still be reached. */
export const sunButtonHeight = (layout: Layout, sun: number) =>
	Math.min(layout.horizon / 2 - layout.sun.radius * 0.2, sun);
