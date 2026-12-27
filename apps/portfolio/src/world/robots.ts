import { studioLogo } from "./logo";
import type { Scene } from "./scene";

export type RobotKind = "studio" | "lab" | "dog";
/** Where a robot's head was last drawn, in world units on screen, so it can be poked. */
export type Head = { kind: RobotKind; x: number; y: number; size: number };
/** Red lights that glow at night, in native 1x picture pixels on screen. */
export type RedLight = { x: number; y: number; big?: boolean };

const OUT = "#1c2032";
const CYAN = "#5cebf2";
const CYAN_HI = "#d6ffff";
const CYAN_DK = "#2498b8";
const SHELL = "#f5f1e6";
const SHELL_HI = "#fffdf7";
const SHELL_MID = "#e3ddd0";
const SHELL_SH = "#bfb9ae";
const JOINT = "#677087";
const JOINT_HI = "#96a0b8";
const JOINT_DK = "#394054";
const VISOR = "#131930";
const VISOR_GLARE = "#2b4578";
const SLATE = "#4b5466";
const SLATE_HI = "#7b88a1";
const SLATE_MID = "#3c4454";
const SLATE_DK = "#282e3d";
const BRASS = "#c78a47";
const BRASS_HI = "#edc182";
const BRASS_DK = "#7d4d22";

/**
 * Native 1x pixel-art robots drawn strictly 1:1 on the unified pixel grid (zero fractional scaling!).
 */
export function createRobots(scene: Scene) {
	const { brush } = scene;
	const heads: Head[] = [];
	const redLights: RedLight[] = [];
	const onScreen = (y: number) => y + 8 > scene.top && y - 48 < scene.bottom;
	const remember = (kind: RobotKind, x: number, y: number, tall: number) =>
		heads.push({ kind, x: x + brush.offset * 2, y: y - tall, size: 1 });

	/** Crisp 1px-outlined rounded rectangle on the exact native 1x grid. */
	function panel(
		x: number,
		y: number,
		w: number,
		h: number,
		fill: string,
		rim = OUT,
	) {
		brush.rect(x + 1, y, w - 2, h, rim);
		brush.rect(x, y + 1, w, h - 2, rim);
		brush.rect(x + 1, y + 1, w - 2, h - 2, fill);
	}

	/** Smooth curved ceramic dome/capsule with 2-step corner rounding at native 1x. */
	function capsule(
		x: number,
		y: number,
		w: number,
		h: number,
		fill: string,
		rim = OUT,
	) {
		const c1 = Math.min(2, Math.floor(w * 0.2));
		brush.rect(x + c1, y, w - c1 * 2, h, rim);
		brush.rect(x + 1, y + 1, w - 2, h - 2, rim);
		brush.rect(x, y + 2, w, h - 4, rim);
		brush.rect(x + c1, y + 1, w - c1 * 2, h - 2, fill);
		brush.rect(x + 1, y + 2, w - 2, h - 4, fill);
	}

	/** Hollow isometric Bloxed cube at native 1x pixel sharpness. */
	function cube(x: number, y: number, size: number) {
		const [middle, center] = [Math.round(x), Math.round(y)];
		for (const edge of [1, 0]) {
			for (let across = -size - edge; across < size + edge; across++) {
				const slope = Math.min(size, Math.abs(across + 0.5)) / 2;
				const top = Math.round(center - size + slope);
				const front = Math.round(center - slope);
				const bottom = front + size;
				if (edge) {
					brush.rect(middle + across, top - 1, 1, bottom - top + 2, "#14160c");
					continue;
				}
				brush.rect(middle + across, top, 1, front - top, "#c8f23c");
				if (Math.abs(across) < size - 1 && front - top > 1)
					brush.rect(middle + across, top, 1, 1, "#e5ff80");
				brush.rect(
					middle + across,
					front,
					1,
					bottom - front,
					across < 0 ? "#6f8a26" : "#23260f",
				);
				const [opening, away] = [size * 0.52, Math.abs(across + 0.5)];
				if (away < opening && size > 2) {
					const half = (opening - away) / 2;
					brush.rect(
						middle + across,
						Math.round(center - size / 2 - half),
						1,
						Math.max(1, Math.round(half * 2)),
						across < 0 ? "#14160c" : "#6f8a26",
					);
				}
			}
		}
	}

	type StudioPose = {
		near?: number;
		idle?: boolean;
		pressing?: boolean;
		fromBehind?: boolean;
		asleep?: boolean;
		blink?: boolean;
		carrying?: boolean;
	};

	/** Left Automated: native 1x retro-industrial gunmetal CRT automaton (~18x34 px). */
	function studio(x: number, y: number, step: number, pose: StudioPose = {}) {
		const [middle, ground] = [Math.round(x / 2), Math.round(y / 2)];
		if (!onScreen(ground)) return;
		const { black, cream, red } = studioLogo;
		const sitting = Boolean(pose.asleep);
		remember("studio", x, y, sitting ? 20 : 25);
		const odd = step % 2;
		const bob = pose.idle || sitting ? 0 : odd;
		const body = ground - (sitting ? -3 : bob);

		// ---- mech boots
		if (sitting) {
			for (const side of [-1, 1]) {
				const bx = middle + (side < 0 ? -9 : 3);
				panel(bx, ground - 6, 6, 6, SLATE);
				brush.rect(bx + 1, ground - 5, 4, 1, SLATE_HI);
				brush.rect(bx + 1, ground - 2, 4, 1, SLATE_DK);
				brush.rect(bx + (side < 0 ? 4 : 1), ground - 4, 1, 2, BRASS);
			}
		} else {
			const lLift = pose.idle ? 0 : odd;
			const rLift = pose.idle ? 0 : 1 - odd;
			for (const [bx, lift] of [
				[middle - 6, lLift],
				[middle + 1, rLift],
			] as const) {
				brush.rect(bx + 1, body - 7, 3, 4, OUT);
				brush.rect(bx + 2, body - 7, 1, 3, BRASS);
				panel(bx, body - 4 - lift, 5, 4, SLATE);
				brush.rect(bx + 1, body - 3 - lift, 3, 1, SLATE_HI);
			}
		}

		// ---- gunmetal torso
		panel(middle - 6, body - 15, 12, 9, SLATE);
		brush.rect(middle - 5, body - 14, 10, 1, SLATE_HI);
		brush.rect(middle + 3, body - 13, 2, 6, SLATE_DK);
		brush.rect(middle - 4, body - 7, 8, 1, BRASS);
		if (pose.fromBehind) {
			panel(middle - 4, body - 13, 8, 5, SLATE_DK);
			brush.rect(middle - 3, body - 12, 6, 1, OUT);
			brush.rect(middle - 3, body - 10, 6, 1, OUT);
			brush.rect(middle + 1, body - 9, 2, 1, "#6df27c");
		} else {
			panel(middle - 4, body - 13, 8, 5, SLATE_DK);
			brush.rect(middle - 3, body - 12, 3, 1, SLATE_HI);
			brush.rect(middle + 1, body - 12, 2, 2, red);
			brush.rect(middle - 5, body - 10, 1, 1, BRASS);
			brush.rect(middle + 4, body - 10, 1, 1, BRASS);
		}

		// ---- articulated arms
		if (pose.carrying) {
			for (const side of [-1, 1]) {
				const ax = middle + (side < 0 ? -9 : 6);
				brush.rect(ax, body - 14, 3, 2, BRASS);
				panel(ax + (side < 0 ? -1 : 1), body - 29, 3, 16, SLATE);
				brush.rect(ax + (side < 0 ? 0 : 2), body - 28, 1, 13, SLATE_HI);
				brush.rect(ax + (side < 0 ? 0 : 2), body - 27, 1, 2, BRASS);
			}
		} else if (sitting) {
			for (const side of [-1, 1]) {
				const ax = middle + (side < 0 ? -9 : 6);
				panel(ax, body - 12, 3, 7, SLATE);
				brush.rect(ax + 1, body - 11, 1, 4, SLATE_HI);
				brush.rect(ax + 1, body - 7, 1, 1, BRASS);
			}
		} else {
			const swing = pose.pressing
				? Math.round(Math.sin(scene.time * 14) * 2)
				: pose.idle
					? 0
					: Math.round(Math.sin(scene.time * 5 + x) * 1.2);
			for (const [side, dy] of [
				[-1, swing],
				[1, -swing],
			] as const) {
				const ax = middle + (side < 0 ? -9 : 6);
				brush.rect(ax + (side < 0 ? 1 : 0), body - 14, 2, 2, BRASS);
				panel(ax, body - 12 + dy, 3, 7, SLATE);
				brush.rect(ax + 1, body - 11 + dy, 1, 4, SLATE_HI);
				brush.rect(ax + 1, body - 7 + dy, 1, 1, BRASS);
			}
		}

		// ---- brass antenna & ear dials
		brush.rect(middle - 1, body - 31, 2, 1, BRASS);
		brush.rect(middle, body - 34, 1, 3, OUT);
		panel(middle - 2, body - 36, 4, 3, BRASS);
		brush.rect(middle - 1, body - 35, 1, 1, BRASS_HI);
		for (const side of [-1, 1]) {
			const ex = middle + (side < 0 ? -11 : 8);
			panel(ex, body - 26, 3, 6, BRASS);
			brush.rect(ex + 1, body - 25, 1, 1, BRASS_HI);
			brush.rect(ex + 1, body - 23, 1, 1, BRASS_DK);
		}

		// ---- gunmetal CRT head (18x15 native 1x!)
		panel(middle - 9, body - 30, 18, 16, SLATE);
		brush.rect(middle - 8, body - 29, 16, 1, SLATE_HI);
		brush.rect(middle - 7, body - 30, 14, 1, brush.rim);
		brush.rect(middle + 7, body - 28, 1, 12, SLATE_DK);
		brush.rect(middle - 8, body - 16, 16, 1, SLATE_DK);

		if (pose.carrying) cube(middle, body - 37, 5);
		if (pose.fromBehind) {
			panel(middle - 7, body - 28, 14, 11, SLATE_DK);
			for (let vent = 0; vent < 3; vent++)
				brush.rect(middle - 5, body - 26 + vent * 2, 10, 1, OUT);
			brush.rect(middle - 3, body - 19, 3, 1, "#6df27c");
			brush.rect(middle + 2, body - 19, 2, 1, BRASS);
			return;
		}

		// ---- recessed obsidian screen
		panel(middle - 7, body - 28, 14, 12, black);
		brush.rect(middle - 6, body - 27, 3, 1, "#202638");

		const { pointer } = scene;
		const look = (from: number, to: number) =>
			sitting || !pointer.over
				? 0
				: Math.max(-1, Math.min(1, Math.round((to - from) / 36)));
		const [lookX, eyes] = [
			look(middle, pointer.x),
			body - 24 + look(ground, pointer.y),
		];
		const eye = (left: number, color: string, gleam: string, shut: boolean) => {
			if (shut) {
				brush.rect(left, eyes + 1, 3, 1, color);
				return;
			}
			brush.rect(left, eyes, 3, 3, color);
			brush.rect(left, eyes, 1, 1, gleam);
		};
		const redShut = Boolean(
			sitting || (pose.blink && Math.floor(scene.time / 5 + x) % 4 === 0),
		);
		eye(middle - 5 + lookX, cream, "#ffffff", Boolean(sitting || pose.blink));
		eye(middle + 2 + lookX, red, "#ff9999", redShut);
		if (!redShut || sitting)
			redLights.push({
				x: middle + 3 + lookX + brush.offset,
				y: eyes + 1,
			});
		brush.rect(middle - 3 + lookX, body - 19, 6, 1, cream);
	}

	type LabPose = {
		near?: number;
		flying?: boolean;
		tinker?: boolean;
		still?: boolean;
		blink?: boolean;
	};

	/** Shapens: native 1x warm-ceramic Lab Assistant, Jetpack Repair Drone, and Tracked Tinker Bot. */
	function lab(x: number, y: number, step: number, pose: LabPose = {}) {
		const [middle, ground] = [Math.round(x / 2), Math.round(y / 2)];
		if (!onScreen(ground)) return;
		remember("lab", x, y, pose.flying ? 18 : pose.tinker ? 21 : 25);
		const odd = step % 2;
		const pulse = (scene.time * 2) % 2 < 1 ? CYAN : CYAN_HI;

		// ---- Variant 1: Jetpack Repair Drone
		if (pose.flying) {
			const hover = Math.round(Math.sin(scene.time * 4));
			const cy = ground - 14 + hover;
			for (const side of [-1, 1]) {
				const tx = middle + side * 6 - 1;
				panel(tx - 1, cy, 4, 7, SHELL_MID);
				brush.rect(tx, cy + 1, 2, 4, SHELL_HI);
				brush.rect(tx, cy + 6, 2, 1, JOINT_DK);
				const flicker = side < 0 ? odd : 1 - odd;
				brush.rect(tx, cy + 7, 2, 1, CYAN_HI);
				brush.rect(tx, cy + 8, 2, 2 + flicker, "#ff9f40");
				brush.rect(tx + 1, cy + 8, 1, 1 + flicker, "#fff09c");
			}
			capsule(middle - 7, cy - 6, 14, 12, SHELL);
			brush.rect(middle - 4, cy - 5, 8, 1, SHELL_HI);
			brush.rect(middle - 4, cy + 4, 8, 1, SHELL_SH);
			panel(middle - 5, cy - 3, 10, 6, VISOR);
			brush.rect(middle - 4, cy - 2, 2, 1, VISOR_GLARE);
			for (const ex of [-3, 1]) {
				brush.rect(
					middle + ex,
					cy - (pose.blink ? 0 : 1),
					2,
					pose.blink ? 1 : 2,
					CYAN,
				);
				if (!pose.blink) brush.rect(middle + ex, cy - 1, 1, 1, CYAN_HI);
			}
			brush.rect(middle - 1, cy + 1, 2, 1, CYAN_DK);
			// Cyan levitation glow + floating half-dome cap
			brush.rect(middle - 3, cy - 7, 6, 1, CYAN);
			brush.rect(middle - 4, cy - 11, 8, 1, OUT);
			brush.rect(middle - 6, cy - 10, 12, 3, OUT);
			brush.rect(middle - 4, cy - 10, 8, 1, SHELL_HI);
			brush.rect(middle - 5, cy - 9, 10, 1, SHELL);
			// Repair arm
			brush.rect(middle + 7, cy, 3, 2, JOINT_HI);
			brush.rect(middle + 9, cy - 1, 2, 3, CYAN);
			return;
		}

		// ---- Variant 2: Bench Tinker Bot
		if (pose.tinker) {
			const roll = (step * 2) % 4;
			panel(middle - 9, ground - 6, 18, 6, JOINT_DK);
			brush.rect(middle - 7, ground - 5, 14, 1, JOINT);
			for (let i = 0; i < 4; i++) {
				const wx = middle - 7 + i * 4;
				brush.rect(wx, ground - 4, 2, 2, JOINT_HI);
			}
			for (let t = 0; t < 4; t++)
				brush.rect(middle - 8 + ((t * 4 + roll) % 16), ground - 1, 2, 1, OUT);
			panel(middle - 7, ground - 14, 14, 9, SHELL);
			brush.rect(middle - 6, ground - 13, 12, 1, SHELL_HI);
			brush.rect(middle + 4, ground - 12, 2, 6, SHELL_SH);
			panel(middle - 5, ground - 12, 5, 4, VISOR);
			brush.rect(middle - 4, ground - 11, 3, 2, pulse);
			brush.rect(middle + 1, ground - 11, 2, 1, BRASS);
			brush.rect(middle + 4, ground - 11, 1, 1, "#ff9f40");
			capsule(middle - 6, ground - 24, 12, 11, SHELL);
			brush.rect(middle - 3, ground - 23, 6, 1, SHELL_HI);
			panel(middle - 5, ground - 20, 10, 5, VISOR);
			for (const ex of [-3, 1]) {
				brush.rect(
					middle + ex,
					ground - (pose.blink ? 18 : 19),
					2,
					pose.blink ? 1 : 2,
					CYAN,
				);
			}
			const wBob = Math.round(Math.sin(scene.time * 5 + x));
			brush.rect(middle - 10, ground - 12, 3, 4, JOINT);
			brush.rect(middle - 11, ground - 16 + wBob, 2, 5, BRASS);
			brush.rect(middle - 12, ground - 17 + wBob, 4, 2, BRASS_HI);
			brush.rect(middle + 7, ground - 12, 3, 4, JOINT);
			brush.rect(middle + 9, ground - 14 - wBob, 2, 4, CYAN);
			return;
		}

		// ---- Variant 3: Lab Assistant Bipedal Bot
		const body = ground - (pose.still ? 0 : odd);
		const lStep = pose.still ? 0 : odd;
		const rStep = pose.still ? 0 : 1 - odd;
		for (const [lx, lift] of [
			[middle - 4, lStep],
			[middle + 1, rStep],
		] as const) {
			brush.rect(lx, body - 8, 3, 5, OUT);
			brush.rect(lx + 1, body - 7, 1, 4, JOINT_HI);
			panel(lx - 1, body - 4 - lift, 5, 4, SHELL);
			brush.rect(lx, body - 3 - lift, 3, 1, SHELL_HI);
		}
		capsule(middle - 6, body - 17, 12, 10, SHELL);
		brush.rect(middle - 4, body - 16, 8, 1, SHELL_HI);
		brush.rect(middle + 4, body - 15, 1, 6, SHELL_MID);
		panel(middle - 3, body - 14, 6, 5, JOINT_DK);
		brush.rect(middle - 2, body - 13, 4, 3, CYAN_DK);
		brush.rect(middle - 1, body - 12, 2, 2, pulse);

		const swing = pose.still
			? 0
			: Math.round(Math.sin(scene.time * 6 + x) * 1.4);
		for (const [side, dy] of [
			[-1, swing],
			[1, -swing],
		] as const) {
			const ax = middle + (side < 0 ? -9 : 6);
			brush.rect(ax + (side < 0 ? 1 : 0), body - 16, 2, 2, JOINT);
			panel(ax, body - 14 + dy, 3, 7, SHELL);
			brush.rect(ax + 1, body - 13 + dy, 1, 4, SHELL_HI);
		}
		brush.rect(middle - 2, body - 18, 4, 2, JOINT_DK);
		for (const side of [-1, 1])
			brush.rect(middle + (side < 0 ? -9 : 7), body - 24, 2, 5, JOINT);
		capsule(middle - 7, body - 29, 14, 12, SHELL);
		brush.rect(middle - 4, body - 28, 8, 1, SHELL_HI);
		brush.rect(middle - 3, body - 29, 6, 1, brush.rim);
		brush.rect(middle + 5, body - 27, 1, 7, SHELL_MID);
		panel(middle - 5, body - 25, 10, 6, VISOR);
		brush.rect(middle - 4, body - 24, 2, 1, VISOR_GLARE);
		for (const ex of [-3, 1]) {
			if (pose.blink) brush.rect(middle + ex, body - 22, 2, 1, CYAN);
			else {
				brush.rect(middle + ex, body - 23, 2, 3, CYAN);
				brush.rect(middle + ex, body - 23, 1, 1, CYAN_HI);
			}
		}
	}

	/** Shapens Robot Dog: native 1x Spot-inspired quadruped (~22x21 px). */
	function dog(x: number, y: number, step: number, facing: 1 | -1) {
		const [middle, ground] = [Math.round(x / 2), Math.round(y / 2)];
		if (!onScreen(ground)) return;
		remember("dog", x, y, 13);
		const odd = step % 2;
		const right = facing === 1;
		const legs: [offset: number, bend: number, lift: number, back?: boolean][] =
			[
				[-6, -1, odd, true],
				[-4, -1, 1 - odd, false],
				[3, 1, 1 - odd, true],
				[5, 1, odd, false],
			];
		for (const [offset, bend, lift, back] of legs) {
			const lx = middle + offset * facing - 1;
			const shin = lx + (bend + (lift ? 1 : 0)) * facing;
			brush.rect(lx, ground - 8, 2, 4, back ? JOINT_DK : JOINT);
			brush.rect(shin, ground - 5 - lift, 2, 4, back ? JOINT : SHELL);
			brush.rect(shin, ground - 2 - lift, 2, 2, OUT);
		}
		capsule(middle - 8, ground - 14, 16, 7, SHELL);
		brush.rect(middle - 5, ground - 13, 10, 1, SHELL_HI);
		brush.rect(middle - 3, ground - 14, 6, 2, JOINT_DK);
		brush.rect(middle - 6, ground - 11, 2, 2, JOINT);
		brush.rect(middle + 4, ground - 11, 2, 2, JOINT);
		brush.rect(middle - 1, ground - 11, 3, 1, CYAN_HI);

		const neckX = right ? middle + 5 : middle - 8;
		brush.rect(neckX, ground - 14, 3, 4, JOINT_DK);
		const hx = right ? middle + 6 : middle - 14;
		capsule(hx, ground - 19, 8, 7, SHELL);
		brush.rect(hx + 2, ground - 18, 4, 1, SHELL_HI);
		const e1 = hx + (right ? 1 : 5);
		const e2 = hx + (right ? 4 : 2);
		brush.rect(e1, ground - 21, 2, 3, OUT);
		brush.rect(e1, ground - 20, 1, 2, SHELL);
		brush.rect(e2, ground - 21, 2, 2, OUT);
		const vx = right ? hx + 3 : hx + 1;
		brush.rect(vx, ground - 17, 4, 4, VISOR);
		brush.rect(vx + (right ? 1 : 0), ground - 16, 1, 2, CYAN);
		brush.rect(vx + (right ? 3 : 2), ground - 16, 1, 2, CYAN_HI);

		const wag = Math.round(Math.sin(scene.time * 12));
		const tx = right ? middle - 10 : middle + 9;
		brush.rect(tx, ground - 15 + wag, 1, 3, JOINT_DK);
		brush.rect(tx + (right ? -1 : 0), ground - 16 + wag, 2, 2, CYAN);
	}

	return { studio, lab, dog, cube, heads, redLights };
}

export type Robots = ReturnType<typeof createRobots>;

export const robotTalk: Record<RobotKind, readonly string[]> = {
	studio: ["BEEP", "GG", "PLAYER 2 READY", "TASK 1 OF 9999", "ON IT"],
	lab: ["hello, human", "thinking...", "learning: bruh", "task complete"],
	dog: ["bork.exe", "arf"],
};
