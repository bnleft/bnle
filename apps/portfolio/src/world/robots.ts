import { studioLogo } from "./logo";
import type { Scene } from "./scene";

export type RobotKind = "studio" | "lab" | "dog";
/** Where a robot's head was last drawn, in world units on screen, so it can be poked. */
export type Head = { kind: RobotKind; x: number; y: number; size: number };
/** Red lights that glow at night, in picture pixels on screen. */
export type RedLight = { x: number; y: number; big?: boolean };

const OUT = "#1c2032";
const CYAN = "#6cf0f5";
const CYAN_BRIGHT = "#d2ffff";
const SHELL = "#f5f1e6";
const SHELL_HI = "#fffdf7";
const SHELL_SH = "#c8c4bc";
const JOINT = "#677087";
const JOINT_HI = "#96a0b8";
const JOINT_DK = "#3f4659";
const VISOR = "#151b33";
const SLATE = "#4b5466";
const SLATE_HI = "#78849b";
const SLATE_DK = "#2e3444";
const BRASS = "#c78a47";
const BRASS_HI = "#e8b878";
const BRASS_DK = "#805024";

export function createRobots(scene: Scene) {
	const { brush, depth } = scene;
	const heads: Head[] = [];
	const redLights: RedLight[] = [];
	const onScreen = (y: number) => y + 6 > scene.top && y - 42 < scene.bottom;
	const remember = (
		kind: RobotKind,
		x: number,
		y: number,
		tall: number,
		size: number,
	) => heads.push({ kind, x: x + brush.offset * 2, y: y - tall * size, size });

	/** A rounded rectangle with a soft tinted pixel outline. */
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

	/** A rounded dome/capsule shape for sculpted ceramic heads & bodies (narrower at top/bottom rows). */
	function dome(
		x: number,
		y: number,
		w: number,
		h: number,
		fill: string,
		rim = OUT,
	) {
		brush.rect(x + 3, y, w - 6, h, rim);
		brush.rect(x + 1, y + 1, w - 2, h - 2, rim);
		brush.rect(x, y + 2, w, h - 4, rim);
		brush.rect(x + 3, y + 1, w - 6, h - 2, fill);
		brush.rect(x + 1, y + 2, w - 2, h - 4, fill);
	}

	/** The hollow cube from the Bloxed logo. */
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
				brush.rect(
					middle + across,
					front,
					1,
					bottom - front,
					across < 0 ? "#6f8a26" : "#23260f",
				);
				const [opening, away] = [size * 0.52, Math.abs(across + 0.5)];
				if (away < opening && size > 3) {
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

	/** Left Automated: retro-industrial gunmetal CRT automaton with brass joints and mech boots. */
	function studio(x: number, y: number, step: number, pose: StudioPose = {}) {
		const [middle, ground] = [Math.round(x / 2), Math.round(y / 2)];
		if (!onScreen(ground)) return;
		const size = depth.size(pose.near ?? y);
		const { black, cream, red } = studioLogo;
		const sitting = Boolean(pose.asleep);
		remember("studio", x, y, sitting ? 20 : 25, size);
		brush.scaled(middle, ground, size, () => {
			const odd = step % 2;
			const bob = pose.idle || sitting ? 0 : odd;
			const body = ground - (sitting ? -4 : bob);

			// ---- boots / legs
			if (sitting) {
				// Splayed seated boots resting forward on the ground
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
					brush.rect(bx + 1, body - 1 - lift, 3, 1, SLATE_DK);
				}
			}

			// ---- sculpted gunmetal torso with brass accents
			panel(middle - 6, body - 15, 12, 9, SLATE);
			brush.rect(middle - 5, body - 14, 10, 1, SLATE_HI);
			brush.rect(middle + 3, body - 13, 2, 6, SLATE_DK);
			brush.rect(middle - 5, body - 8, 10, 1, SLATE_DK);
			if (pose.fromBehind) {
				panel(middle - 4, body - 13, 8, 5, SLATE_DK);
				brush.rect(middle - 2, body - 11, 4, 1, SLATE_HI);
				brush.rect(middle + 1, body - 9, 2, 1, "#6df27c");
			} else {
				brush.rect(middle - 3, body - 13, 6, 3, SLATE_DK);
				brush.rect(middle - 2, body - 12, 4, 1, SLATE_HI);
				brush.rect(middle + 2, body - 12, 1, 1, red);
				brush.rect(middle - 4, body - 10, 1, 1, BRASS);
				brush.rect(middle + 3, body - 10, 1, 1, BRASS);
			}

			// ---- articulated arms with brass shoulder/wrist cuffs
			if (pose.carrying) {
				for (const side of [-1, 1]) {
					const ax = middle + (side < 0 ? -9 : 6);
					brush.rect(ax, body - 14, 3, 2, BRASS);
					panel(ax + (side < 0 ? -2 : 1), body - 30, 4, 17, SLATE);
					brush.rect(ax + (side < 0 ? -1 : 2), body - 29, 2, 2, BRASS_HI);
					brush.rect(ax + (side < 0 ? 0 : 1), body - 32, 3, 2, SLATE_DK);
				}
			} else if (sitting) {
				for (const side of [-1, 1]) {
					const ax = middle + (side < 0 ? -9 : 6);
					brush.rect(ax + (side < 0 ? 1 : 0), body - 13, 2, 2, BRASS);
					panel(ax + (side < 0 ? -1 : 1), body - 11, 3, 6, SLATE);
					brush.rect(ax + (side < 0 ? 0 : 2), body - 7, 2, 2, BRASS);
				}
			} else {
				const swing = pose.pressing
					? Math.round(Math.sin(scene.time * 14) * 2)
					: pose.idle
						? 0
						: Math.round(Math.sin(scene.time * 5 + x));
				for (const [side, dy] of [
					[-1, swing],
					[1, -swing],
				] as const) {
					const ax = middle + (side < 0 ? -9 : 6);
					brush.rect(ax + (side < 0 ? 1 : 0), body - 14, 2, 2, BRASS_HI);
					panel(ax, body - 13 + dy, 3, 7, SLATE);
					brush.rect(ax + 1, body - 8 + dy, 1, 1, BRASS);
					brush.rect(ax, body - 6 + dy, 3, 2, SLATE_DK);
				}
			}

			// ---- antenna
			brush.rect(middle, body - 34, 1, 3, OUT);
			brush.rect(middle - 1, body - 35, 3, 2, BRASS_DK);
			brush.rect(middle, body - 35, 1, 1, BRASS_HI);

			// ---- beveled CRT head + brass ear dials
			for (const side of [-1, 1]) {
				const ex = middle + (side < 0 ? -11 : 9);
				panel(ex, body - 26, 3, 6, BRASS);
				brush.rect(ex + 1, body - 25, 1, 2, BRASS_HI);
			}
			panel(middle - 9, body - 31, 18, 16, SLATE);
			brush.rect(middle - 8, body - 30, 16, 1, SLATE_HI);
			brush.rect(middle - 8, body - 30.5, 16, 0.8, brush.rim);
			brush.rect(middle + 7, body - 29, 1, 12, SLATE_DK);
			brush.rect(middle - 7, body - 17, 14, 1, SLATE_DK);

			if (pose.carrying) cube(middle, body - 38, 6);
			if (pose.fromBehind) {
				panel(middle - 6, body - 28, 12, 10, SLATE_DK);
				for (let vent = 0; vent < 3; vent++)
					brush.rect(middle - 4, body - 26 + vent * 3, 8, 1, OUT);
				brush.rect(middle - 2, body - 18, 3, 1, "#6df27c");
				return;
			}

			// ---- recessed obsidian screen with Left Automated face
			panel(middle - 7, body - 29, 14, 12, black);
			brush.rect(middle - 6, body - 28, 3, 1, "#232838");

			const { pointer } = scene;
			const look = (from: number, to: number) =>
				sitting || !pointer.over
					? 0
					: Math.max(-1, Math.min(1, Math.round((to - from) / 50)));
			const [lookX, eyes] = [
				look(middle, pointer.x),
				body - 25 + look(ground, pointer.y),
			];
			const eye = (left: number, color: string, shut: boolean) => {
				if (shut) {
					brush.rect(left, eyes + 1, 4, 1, color);
					if (sitting) brush.rect(left + 1, eyes + 2, 2, 1, color);
					return;
				}
				brush.rect(left + 1, eyes, 2, 4, color);
				brush.rect(left, eyes + 1, 4, 2, color);
			};
			// The red eye hardly ever blinks.
			const redShut = Boolean(
				sitting || (pose.blink && Math.floor(scene.time / 5 + x) % 4 === 0),
			);
			eye(middle - 5 + lookX, cream, Boolean(sitting || pose.blink));
			eye(middle + 1 + lookX, red, redShut);
			if (!redShut || sitting)
				redLights.push({
					x: middle + (3 + lookX) * size + brush.offset,
					y: ground + (eyes + 2 - ground) * size,
				});
			brush.rect(middle - 3 + lookX, body - 20, 6, 1.5, cream);
		});
	}

	type LabPose = {
		near?: number;
		flying?: boolean;
		tinker?: boolean;
		still?: boolean;
		blink?: boolean;
	};

	/** Shapens: sculpted warm-ceramic robotics — Lab Assistant, Jetpack Repair Drone, and Tracked Tinker Bot. */
	function lab(x: number, y: number, step: number, pose: LabPose = {}) {
		const [middle, ground] = [Math.round(x / 2), Math.round(y / 2)];
		if (!onScreen(ground)) return;
		const size = depth.size(pose.near ?? y);
		remember("lab", x, y, pose.flying ? 18 : pose.tinker ? 21 : 25, size);
		brush.scaled(middle, ground, size, () => {
			const odd = step % 2;
			const pulse = (scene.time * 2) % 2 < 1 ? CYAN : CYAN_BRIGHT;

			// ---- Variant 1: Jetpack Repair Drone (offset floating half-dome cap echoing the Shapens logo!)
			if (pose.flying) {
				const hover = Math.round(Math.sin(scene.time * 4) * 1);
				const cy = ground - 14 + hover;
				// Twin glowing thrusters
				for (const side of [-1, 1]) {
					const tx = middle + side * 6 - 1;
					panel(tx - 1, cy + 1, 4, 7, SHELL_SH);
					brush.rect(tx, cy + 2, 2, 4, SHELL);
					brush.rect(tx, cy + 8, 2, 2 + (side < 0 ? odd : 1 - odd), "#ff9f40");
					brush.rect(tx, cy + 8, 2, 1, CYAN_BRIGHT);
					brush.rect(
						tx + (side < 0 ? 0 : 1),
						cy + 10,
						1,
						2 - (side < 0 ? odd : 1 - odd),
						"#ffe484",
					);
				}
				// Curved ceramic egg/pod body
				dome(middle - 7, cy - 5, 14, 12, SHELL);
				brush.rect(middle - 4, cy - 4, 8, 1, SHELL_HI);
				brush.rect(middle - 4, cy + 5, 8, 1, SHELL_SH);
				brush.rect(middle + 5, cy - 2, 1, 6, SHELL_SH);
				// Recessed visor with friendly cyan eyes
				panel(middle - 5, cy - 3, 10, 6, VISOR);
				if (pose.blink) {
					brush.rect(middle - 3, cy, 2, 1, CYAN);
					brush.rect(middle + 1, cy, 2, 1, CYAN);
				} else {
					brush.rect(middle - 3, cy - 1, 2, 2, CYAN);
					brush.rect(middle + 1, cy - 1, 2, 2, CYAN);
					brush.rect(middle - 3, cy - 1, 1, 1, CYAN_BRIGHT);
					brush.rect(middle + 1, cy - 1, 1, 1, CYAN_BRIGHT);
				}
				brush.rect(middle - 1, cy + 1, 2, 1, CYAN);
				// Floating offset top half-dome cap (Shapens logo!)
				brush.rect(middle - 4, cy - 10, 8, 1, OUT);
				brush.rect(middle - 6, cy - 9, 12, 3, OUT);
				brush.rect(middle - 4, cy - 9, 8, 2, SHELL);
				brush.rect(middle - 5, cy - 8, 10, 2, SHELL);
				brush.rect(middle - 3, cy - 9, 6, 1, SHELL_HI);
				brush.rect(middle - 5, cy - 7, 10, 1, SHELL_SH);
				// Little precision repair arm on right
				brush.rect(middle + 7, cy + 1, 3, 2, JOINT);
				brush.rect(middle + 10, cy, 2, 2, CYAN);
				return;
			}

			// ---- Variant 2: Bench Tinker Bot (tracked ceramic base + wrench & cyan probe!)
			if (pose.tinker) {
				const roll = (step * 2) % 4;
				// Chunky slate tank treads
				panel(middle - 9, ground - 6, 18, 6, JOINT_DK);
				for (let i = 0; i < 4; i++) {
					brush.rect(middle - 7 + i * 4, ground - 4, 2, 2, JOINT_HI);
					brush.rect(middle - 8 + ((i * 4 + roll) % 15), ground - 5, 2, 1, OUT);
				}
				// Compact ceramic chassis
				panel(middle - 7, ground - 14, 14, 9, SHELL);
				brush.rect(middle - 6, ground - 13, 12, 1, SHELL_HI);
				brush.rect(middle + 4, ground - 12, 2, 6, SHELL_SH);
				brush.rect(middle - 4, ground - 11, 2, 2, pulse);
				brush.rect(middle - 1, ground - 11, 1, 1, BRASS);
				brush.rect(middle + 1, ground - 11, 1, 1, "#ff9f40");
				// Rounded ceramic dome head + visor
				dome(middle - 6, ground - 24, 12, 11, SHELL);
				brush.rect(middle - 3, ground - 23, 6, 1, SHELL_HI);
				brush.rect(middle + 4, ground - 21, 1, 5, SHELL_SH);
				panel(middle - 5, ground - 20, 10, 5, VISOR);
				for (const ex of [-3, 1]) {
					brush.rect(middle + ex, ground - 18, 2, pose.blink ? 1 : 2, CYAN);
					if (!pose.blink)
						brush.rect(middle + ex, ground - 18, 1, 1, CYAN_BRIGHT);
				}
				// Left arm holding tiny brass wrench; right arm holding cyan sensor
				const wBob = Math.round(Math.sin(scene.time * 5 + x));
				brush.rect(middle - 9, ground - 12, 2, 4, JOINT);
				brush.rect(middle - 11, ground - 15 + wBob, 2, 5, BRASS);
				brush.rect(middle - 12, ground - 16 + wBob, 4, 2, BRASS_HI);
				brush.rect(middle + 7, ground - 12, 2, 4, JOINT);
				brush.rect(middle + 9, ground - 13 - wBob, 2, 3, CYAN);
				return;
			}

			// ---- Variant 3: Lab Assistant Bipedal Bot (ceramic capsule + glowing cyan core + dome visor!)
			const body = ground - (pose.still ? 0 : odd);
			const lStep = pose.still ? 0 : odd;
			const rStep = pose.still ? 0 : 1 - odd;
			// Articulated bipedal legs with titanium joints and neat ceramic feet
			for (const [lx, lift] of [
				[middle - 4, lStep],
				[middle + 1, rStep],
			] as const) {
				brush.rect(lx, body - 7, 3, 5, OUT);
				brush.rect(lx + 1, body - 7, 1, 4, JOINT_HI);
				panel(lx - 1, body - 3 - lift, 5, 3, SHELL);
				brush.rect(lx, body - 2 - lift, 3, 1, SHELL_SH);
			}
			// Sculpted ceramic capsule torso with glowing circular cyan chest core
			dome(middle - 6, body - 16, 12, 10, SHELL);
			brush.rect(middle - 3, body - 15, 6, 1, SHELL_HI);
			brush.rect(middle + 4, body - 14, 1, 6, SHELL_SH);
			brush.rect(middle - 3, body - 8, 6, 1, SHELL_SH);
			brush.rect(middle - 2, body - 13, 4, 4, JOINT_DK);
			brush.rect(middle - 1, body - 12, 2, 2, pulse);
			// Articulated titanium/ceramic arms
			const swing = pose.still
				? 0
				: Math.round(Math.sin(scene.time * 6 + x) * 1.5);
			for (const [side, dy] of [
				[-1, swing],
				[1, -swing],
			] as const) {
				const ax = middle + (side < 0 ? -9 : 6);
				brush.rect(ax + (side < 0 ? 1 : 0), body - 15, 2, 2, JOINT);
				panel(ax, body - 13 + dy, 3, 7, SHELL);
				brush.rect(ax + 1, body - 12 + dy, 1, 2, JOINT_HI);
				brush.rect(ax + 1, body - 7 + dy, 1, 1, SHELL_SH);
			}
			// Sculpted curved ceramic dome helmet with side ear caps
			brush.rect(middle - 8, body - 23, 2, 4, JOINT);
			brush.rect(middle + 6, body - 23, 2, 4, JOINT);
			dome(middle - 7, body - 28, 14, 12, SHELL);
			brush.rect(middle - 4, body - 27, 8, 1, SHELL_HI);
			brush.rect(middle - 3, body - 27.5, 6, 0.8, brush.rim);
			brush.rect(middle + 5, body - 25, 1, 6, SHELL_SH);
			brush.rect(middle - 4, body - 18, 8, 1, SHELL_SH);
			// Recessed dark-indigo visor with glowing cyan optical eyes
			panel(middle - 5, body - 24, 10, 6, VISOR);
			brush.rect(middle - 4, body - 23, 2, 1, "#263c68");
			for (const ex of [-3, 1]) {
				brush.rect(
					middle + ex,
					body - (pose.blink ? 21 : 22),
					2,
					pose.blink ? 1 : 3,
					CYAN,
				);
				if (!pose.blink) brush.rect(middle + ex, body - 22, 1, 1, CYAN_BRIGHT);
			}
		});
	}

	/** Shapens Robot Dog: Spot-inspired ceramic quadruped with angled legs, cyan visor snout, ears, and wagging tail. */
	function dog(x: number, y: number, step: number, facing: 1 | -1) {
		const [middle, ground] = [Math.round(x / 2), Math.round(y / 2)];
		if (!onScreen(ground)) return;
		const size = depth.size(y);
		remember("dog", x, y, 14, size);
		brush.scaled(middle, ground, size, () => {
			const odd = step % 2;
			const right = facing === 1;
			// Four angled Spot-style quadruped legs in an alternating diagonal trot
			const legs: [
				offset: number,
				bend: number,
				lift: number,
				back?: boolean,
			][] = [
				[-6, -1, odd, true],
				[-4, -1, 1 - odd, false],
				[4, 1, 1 - odd, true],
				[6, 1, odd, false],
			];
			for (const [offset, bend, lift, back] of legs) {
				const lx = middle + offset * facing - 1;
				const shin = lx + (bend + (lift ? 1 : 0)) * facing;
				brush.rect(lx, ground - 8, 2, 4, back ? JOINT_DK : JOINT);
				brush.rect(shin, ground - 5 - lift, 2, 4, back ? JOINT : SHELL);
				brush.rect(shin, ground - 2 - lift, 2, 2, OUT);
			}
			// Curved ceramic back carapace + titanium hip/shoulder sockets
			dome(middle - 8, ground - 14, 16, 7, SHELL);
			brush.rect(middle - 5, ground - 13, 10, 1, SHELL_HI);
			brush.rect(middle - 5, ground - 9, 10, 1, SHELL_SH);
			brush.rect(middle - 5, ground - 11, 2, 2, JOINT);
			brush.rect(middle + 3, ground - 11, 2, 2, JOINT);
			brush.rect(middle - 1, ground - 11, 2, 2, CYAN);

			// Forward-set sculpted head with dark visor snout and pointed ceramic ears
			const neckX = right ? middle + 5 : middle - 8;
			brush.rect(neckX, ground - 14, 3, 3, JOINT_DK);
			const hx = right ? middle + 6 : middle - 14;
			dome(hx, ground - 19, 8, 7, SHELL);
			brush.rect(hx + 2, ground - 18, 4, 1, SHELL_HI);
			// Pointed ceramic ears
			brush.rect(hx + (right ? 1 : 5), ground - 21, 2, 3, OUT);
			brush.rect(hx + (right ? 1 : 5), ground - 20, 1, 2, SHELL);
			brush.rect(hx + (right ? 4 : 2), ground - 21, 2, 2, OUT);
			brush.rect(hx + (right ? 4 : 2), ground - 20, 1, 1, SHELL_SH);
			// Recessed cyan visor snout
			const vx = right ? hx + 3 : hx + 1;
			brush.rect(vx, ground - 17, 4, 4, VISOR);
			brush.rect(vx + (right ? 1 : 0), ground - 16, 1, 2, CYAN);
			brush.rect(vx + (right ? 3 : 2), ground - 16, 1, 2, CYAN_BRIGHT);

			// Wagging glowing cyan antenna tail
			const wag = Math.round(Math.sin(scene.time * 12));
			const tx = right ? middle - 10 : middle + 9;
			brush.rect(tx, ground - 15 + wag, 1, 3, JOINT_DK);
			brush.rect(tx + (right ? -1 : 1), ground - 16 + wag, 2, 2, CYAN);
		});
	}

	return { studio, lab, dog, cube, heads, redLights };
}

export type Robots = ReturnType<typeof createRobots>;

export const robotTalk: Record<RobotKind, readonly string[]> = {
	studio: ["BEEP", "GG", "PLAYER 2 READY", "TASK 1 OF 9999", "ON IT"],
	lab: ["hello, human", "thinking...", "learning: bruh", "task complete"],
	dog: ["bork.exe", "arf"],
};
