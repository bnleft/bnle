import type { ProjectId } from "@/data/links";
import type { Brush } from "./brush";
import type { Sky } from "./clock";
import type { Depth } from "./depth";
import type { Layout } from "./layout";
import type { Terrain } from "./terrain";

/** What every part of the world shares. Lengths are picture pixels unless they come from the layout. */
export type Scene = {
	layout: Layout;
	depth: Depth;
	width: number;
	height: number;
	horizon: number;
	brush: Brush;
	terrain: Terrain;
	/** Seconds the world has been running. */
	time: number;
	/** Six a second, for anything that moves in steps. */
	beat: number;
	/** How far the view has moved from the middle. */
	camera: number;
	sky: Sky;
	/** The first and last rows on screen. Nothing outside them is worth drawing. */
	top: number;
	bottom: number;
	/** The first and last columns of the ground on screen, with room for how far it slides. */
	left: number;
	right: number;
	pointer: { x: number; y: number; over: boolean };
	/** The project being pointed at, by its sign or its landmark. */
	lit: ProjectId | null;
	/** The signpost plank being pointed at or focused, 0 to 4. */
	litPlank: number | null;
	/** 0 upright, 1 fully tipped to the left. */
	lean: number;
	/** Draw something at its place in the crowd: things further down the picture hide things further up. */
	at(foot: number, draw: () => void): void;
	/** Pop up a word at a spot in world units. */
	say(x: number, y: number, text: string): void;
	sparkle(
		x: number,
		y: number,
		color: string,
		count?: number,
		lift?: number,
	): void;
};

export const random = (from: number, to: number) =>
	from + Math.random() * (to - from);
export const pick = <T>(list: readonly T[]) =>
	list[Math.floor(Math.random() * list.length)] as T;

/** Reproducible numbers in [0, 1), so stars, fireflies and bruhs stay themselves across reloads. */
export function seeded(seed: number) {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Walk back and forth: turns ever-growing time into 0 → 1 → 0. */
export const thereAndBack = (time: number) => {
	const part = time % 2;
	return { at: part < 1 ? part : 2 - part, going: part < 1 };
};

/**
 * Shared coastal wind field (Bruhs pixel-art Wind rule): a gentle steady breeze plus a
 * coordinated gust front that sweeps west-to-east across foliage, smoke, water, and pollen.
 */
export function windAt(x: number, time: number, width: number) {
	const cycle = 7.4;
	const front = (((time % cycle) / cycle) * 1.45 - 0.22) * width;
	const dist = (x - front) / Math.max(220, width * 0.14);
	const gust = Math.exp(-dist * dist);
	return 0.28 + 0.16 * Math.sin(time * 0.85 + x * 0.004) + gust * 0.85;
}
