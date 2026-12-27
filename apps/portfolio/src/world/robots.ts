import { studioLogo } from "./logo";
import type { Scene } from "./scene";

export type RobotKind = "studio" | "lab" | "dog";
/** Where a robot's head was last drawn, in world units on screen, so it can be poked. */
export type Head = { kind: RobotKind; x: number; y: number; size: number };
/** Red lights that glow at night, in picture pixels on screen. */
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

export function createRobots(scene: Scene) {
	const { brush, depth } = scene;
	const heads: Head[] = [];
	const redLights: RedLight[] = [];
	const onScreen = (y: number) => y + 14 > scene.top && y - 88 < scene.bottom;
	const remember = (
		kind: RobotKind,
		x: number,
		y: number,
		tall: number,
		size: number,
	) => heads.push({ kind, x: x + brush.offset * 2, y: y - tall * size, size });

	/** A crisp rounded rectangle with a 1px dark outline (2px bevel corners for larger panels). */
	function panel(
		x: number,
		y: number,
		w: number,
		h: number,
		fill: string,
		bevel = 1,
		rim = OUT,
	) {
		if (bevel >= 2 && w >= 8 && h >= 8) {
			brush.rect(x + 2, y, w - 4, h, rim);
			brush.rect(x + 1, y + 1, w - 2, h - 2, rim);
			brush.rect(x, y + 2, w, h - 4, rim);
			brush.rect(x + 2, y + 1, w - 4, h - 2, fill);
			brush.rect(x + 1, y + 2, w - 2, h - 4, fill);
			return;
		}
		brush.rect(x + 1, y, w - 2, h, rim);
		brush.rect(x, y + 1, w, h - 2, rim);
		brush.rect(x + 1, y + 1, w - 2, h - 2, fill);
	}

	/** A smooth sculpted ceramic dome/capsule with multi-step pixel curvature. */
	function capsule(
		x: number,
		y: number,
		w: number,
		h: number,
		fill: string,
		rim = OUT,
	) {
		const c1 = Math.min(5, Math.floor(w * 0.22));
		const c2 = Math.min(3, Math.floor(w * 0.12));
		const c3 = 1;
		// Outline silhouette
		brush.rect(x + c1, y, w - c1 * 2, h, rim);
		brush.rect(x + c2, y + 1, w - c2 * 2, h - 2, rim);
		brush.rect(x + c3, y + 2, w - c3 * 2, h - 4, rim);
		brush.rect(x, y + 4, w, h - 8, rim);
		// Interior fill
		brush.rect(x + c1, y + 1, w - c1 * 2, h - 2, fill);
		brush.rect(x + c2, y + 2, w - c2 * 2, h - 4, fill);
		brush.rect(x + c3, y + 4, w - c3 * 2, h - 8, fill);
	}

	/** The hollow isometric cube from the Bloxed logo, at 2x HD pixel sharpness. */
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
				if (Math.abs(across) < size - 1 && front - top > 2)
					brush.rect(middle + across, top, 1, 1, "#e5ff80");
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

	/** Left Automated: 2x HD retro-industrial gunmetal CRT automaton with brass joints and armored mech boots. */
	function studio(x: number, y: number, step: number, pose: StudioPose = {}) {
		const [middle, ground] = [Math.round(x / 2), Math.round(y / 2)];
		if (!onScreen(ground)) return;
		const size = depth.size(pose.near ?? y);
		const { black, cream, red } = studioLogo;
		const sitting = Boolean(pose.asleep);
		remember("studio", x, y, sitting ? 38 : 48, size);
		brush.scaled(middle, ground, size, () => {
			const odd = step % 2;
			const bob = pose.idle || sitting ? 0 : odd * 2;
			const body = ground - (sitting ? -7 : bob);

			// ---- armored mech boots & brass pistons
			if (sitting) {
				for (const side of [-1, 1]) {
					const bx = middle + (side < 0 ? -17 : 5);
					panel(bx, ground - 11, 12, 11, SLATE, 2);
					brush.rect(bx + 2, ground - 10, 8, 2, SLATE_HI);
					brush.rect(bx + 2, ground - 4, 8, 2, SLATE_DK);
					brush.rect(bx + 1, ground - 2, 10, 1, OUT);
					// Brass ankle cuff & rivet
					brush.rect(bx + (side < 0 ? 7 : 2), ground - 8, 3, 4, BRASS);
					brush.rect(bx + (side < 0 ? 8 : 2), ground - 8, 1, 2, BRASS_HI);
				}
			} else {
				const lLift = pose.idle ? 0 : odd * 2;
				const rLift = pose.idle ? 0 : (1 - odd) * 2;
				for (const [bx, lift] of [
					[middle - 11, lLift],
					[middle + 1, rLift],
				] as const) {
					// Upper leg & brass hydraulic strut
					brush.rect(bx + 2, body - 14, 6, 8, OUT);
					brush.rect(bx + 3, body - 14, 4, 7, SLATE_DK);
					brush.rect(bx + 4, body - 13, 2, 5, BRASS);
					brush.rect(bx + 4, body - 13, 1, 2, BRASS_HI);
					// Chunky mech boot with bevel & sole
					panel(bx, body - 8 - lift, 10, 8, SLATE, 2);
					brush.rect(bx + 2, body - 7 - lift, 6, 2, SLATE_HI);
					brush.rect(bx + 2, body - 3 - lift, 6, 2, SLATE_DK);
					brush.rect(bx + 1, body - 5 - lift, 1, 1, BRASS);
				}
			}

			// ---- sculpted gunmetal torso with brass pauldrons & chest panel
			panel(middle - 12, body - 29, 24, 17, SLATE, 2);
			brush.rect(middle - 10, body - 28, 20, 2, SLATE_HI);
			brush.rect(middle + 7, body - 26, 4, 12, SLATE_DK);
			brush.rect(middle - 10, body - 15, 20, 2, SLATE_DK);
			// Waist collar
			brush.rect(middle - 7, body - 13, 14, 2, BRASS_DK);
			brush.rect(middle - 6, body - 13, 12, 1, BRASS);
			if (pose.fromBehind) {
				// Rear service pack, 4 cooling louvres & pulsing green status bar
				panel(middle - 8, body - 26, 16, 11, SLATE_DK, 1);
				for (let v = 0; v < 3; v++) {
					brush.rect(middle - 6, body - 24 + v * 3, 12, 1, OUT);
					brush.rect(middle - 6, body - 23 + v * 3, 12, 1, SLATE_MID);
				}
				brush.rect(middle + 2, body - 17, 5, 1, "#6df27c");
				brush.rect(middle - 6, body - 17, 2, 1, BRASS);
			} else {
				// Front recessed gauge plate, status LED & brass corner bolts
				panel(middle - 7, body - 26, 14, 8, SLATE_DK, 1);
				brush.rect(middle - 5, body - 24, 7, 1, SLATE_HI);
				brush.rect(middle - 5, body - 22, 5, 1, SLATE_MID);
				brush.rect(middle + 3, body - 24, 2, 2, red);
				brush.rect(middle + 3, body - 24, 1, 1, "#ff9999");
				brush.rect(middle - 9, body - 20, 2, 2, BRASS);
				brush.rect(middle + 7, body - 20, 2, 2, BRASS);
			}

			// ---- articulated arms with brass shoulder & wrist cuffs
			if (pose.carrying) {
				for (const side of [-1, 1]) {
					const ax = middle + (side < 0 ? -17 : 11);
					panel(ax, body - 28, 6, 5, BRASS, 1);
					brush.rect(ax + 1, body - 27, 4, 1, BRASS_HI);
					panel(ax + (side < 0 ? -3 : 2), body - 58, 7, 32, SLATE, 1);
					brush.rect(ax + (side < 0 ? -2 : 3), body - 57, 2, 28, SLATE_HI);
					brush.rect(ax + (side < 0 ? -2 : 3), body - 55, 5, 3, BRASS);
					brush.rect(ax + (side < 0 ? -1 : 3), body - 61, 6, 4, SLATE_DK);
				}
			} else if (sitting) {
				for (const side of [-1, 1]) {
					const ax = middle + (side < 0 ? -17 : 11);
					panel(ax + (side < 0 ? 1 : 0), body - 26, 5, 5, BRASS, 1);
					panel(ax + (side < 0 ? -2 : 2), body - 22, 6, 12, SLATE, 1);
					brush.rect(ax + (side < 0 ? -1 : 3), body - 21, 2, 9, SLATE_HI);
					panel(ax + (side < 0 ? -1 : 2), body - 12, 5, 4, BRASS, 1);
				}
			} else {
				const swing = pose.pressing
					? Math.round(Math.sin(scene.time * 14) * 4)
					: pose.idle
						? 0
						: Math.round(Math.sin(scene.time * 5 + x) * 2.5);
				for (const [side, dy] of [
					[-1, swing],
					[1, -swing],
				] as const) {
					const ax = middle + (side < 0 ? -18 : 12);
					panel(ax + (side < 0 ? 1 : 0), body - 28, 5, 5, BRASS, 1);
					brush.rect(ax + (side < 0 ? 2 : 1), body - 27, 3, 1, BRASS_HI);
					panel(ax, body - 24 + dy, 6, 13, SLATE, 1);
					brush.rect(ax + 1, body - 23 + dy, 2, 10, SLATE_HI);
					brush.rect(ax + 1, body - 14 + dy, 4, 2, BRASS);
					panel(ax, body - 12 + dy, 6, 4, SLATE_DK, 1);
				}
			}

			// ---- segmented brass antenna
			brush.rect(middle - 3, body - 62, 6, 3, BRASS_DK);
			brush.rect(middle - 2, body - 62, 4, 2, BRASS);
			brush.rect(middle - 1, body - 68, 2, 7, OUT);
			brush.rect(middle, body - 67, 1, 5, SLATE_HI);
			panel(middle - 3, body - 72, 6, 5, BRASS, 1);
			brush.rect(middle - 1, body - 71, 2, 2, BRASS_HI);

			// ---- knurled brass ear dials
			for (const side of [-1, 1]) {
				const ex = middle + (side < 0 ? -22 : 17);
				panel(ex, body - 52, 5, 12, BRASS, 1);
				brush.rect(ex + 1, body - 51, 3, 2, BRASS_HI);
				for (let k = 0; k < 3; k++)
					brush.rect(ex + 1, body - 48 + k * 3, 3, 1, BRASS_DK);
			}

			// ---- beveled gunmetal CRT head (36x30 HD!)
			panel(middle - 18, body - 60, 36, 31, SLATE, 2);
			brush.rect(middle - 15, body - 59, 30, 2, SLATE_HI);
			brush.rect(middle - 14, body - 60, 28, 1, brush.rim);
			brush.rect(middle + 14, body - 57, 3, 25, SLATE_DK);
			brush.rect(middle - 15, body - 32, 30, 2, SLATE_DK);
			// Corner micro-bolts on the CRT bezel
			for (const [bx, by] of [
				[-15, -57],
				[13, -57],
				[-15, -33],
				[13, -33],
			] as const)
				brush.rect(middle + bx, body + by, 2, 2, SLATE_MID);

			if (pose.carrying) cube(middle, body - 75, 11);
			if (pose.fromBehind) {
				// Rear CRT heat vents + brass mounting plate + green power LED
				panel(middle - 13, body - 55, 26, 20, SLATE_DK, 2);
				for (let vent = 0; vent < 4; vent++) {
					brush.rect(middle - 9, body - 51 + vent * 4, 18, 2, OUT);
					brush.rect(middle - 9, body - 49 + vent * 4, 18, 1, SLATE_MID);
				}
				brush.rect(middle - 6, body - 36, 6, 2, "#6df27c");
				brush.rect(middle - 5, body - 36, 2, 1, "#d2ffda");
				brush.rect(middle + 4, body - 36, 4, 2, BRASS);
				return;
			}

			// ---- recessed obsidian screen with subtle glass reflection
			panel(middle - 14, body - 56, 28, 23, black, 2);
			brush.rect(middle - 12, body - 54, 7, 2, "#202638");
			brush.rect(middle - 12, body - 52, 3, 2, "#191e2e");

			const { pointer } = scene;
			const look = (from: number, to: number) =>
				sitting || !pointer.over
					? 0
					: Math.max(-2, Math.min(2, Math.round((to - from) / 48)));
			const [lookX, eyes] = [
				look(middle, pointer.x),
				body - 48 + look(ground, pointer.y),
			];
			const eye = (
				left: number,
				color: string,
				gleam: string,
				shut: boolean,
			) => {
				if (shut) {
					brush.rect(left, eyes + 2, 7, 2, color);
					if (sitting) brush.rect(left + 1, eyes + 4, 5, 1, color);
					return;
				}
				brush.rect(left + 1, eyes, 5, 7, color);
				brush.rect(left, eyes + 1, 7, 5, color);
				brush.rect(left + 1, eyes + 1, 2, 2, gleam);
			};
			// The red eye hardly ever blinks.
			const redShut = Boolean(
				sitting || (pose.blink && Math.floor(scene.time / 5 + x) % 4 === 0),
			);
			eye(
				middle - 10 + lookX,
				cream,
				"#ffffff",
				Boolean(sitting || pose.blink),
			);
			eye(middle + 3 + lookX, red, "#ff9999", redShut);
			if (!redShut || sitting)
				redLights.push({
					x: middle + (6 + lookX) * size + brush.offset,
					y: ground + (eyes + 3 - ground) * size,
				});
			// Crisp rounded pill mouth
			brush.rect(middle - 6 + lookX, body - 39, 12, 3, cream);
			brush.rect(middle - 7 + lookX, body - 38, 14, 1, cream);
		});
	}

	type LabPose = {
		near?: number;
		flying?: boolean;
		tinker?: boolean;
		still?: boolean;
		blink?: boolean;
	};

	/** Shapens: 2x HD sculpted warm-ceramic robotics — Lab Assistant, Jetpack Repair Drone, and Tracked Tinker Bot. */
	function lab(x: number, y: number, step: number, pose: LabPose = {}) {
		const [middle, ground] = [Math.round(x / 2), Math.round(y / 2)];
		if (!onScreen(ground)) return;
		const size = depth.size(pose.near ?? y);
		remember("lab", x, y, pose.flying ? 36 : pose.tinker ? 42 : 48, size);
		brush.scaled(middle, ground, size, () => {
			const odd = step % 2;
			const pulse = (scene.time * 2) % 2 < 1 ? CYAN : CYAN_HI;

			// ---- Variant 1: Jetpack Repair Drone (offset floating half-dome cap echoing the Shapens logo!)
			if (pose.flying) {
				const hover = Math.round(Math.sin(scene.time * 4) * 2);
				const cy = ground - 28 + hover;
				// Twin titanium/ceramic thrusters with multi-layer plasma flames
				for (const side of [-1, 1]) {
					const tx = middle + side * 12 - 2;
					panel(tx - 1, cy + 1, 7, 13, SHELL_MID, 1);
					brush.rect(tx, cy + 2, 4, 9, SHELL);
					brush.rect(tx, cy + 2, 2, 7, SHELL_HI);
					brush.rect(tx, cy + 12, 5, 2, JOINT_DK);
					const flicker = side < 0 ? odd * 2 : (1 - odd) * 2;
					brush.rect(tx + 1, cy + 14, 3, 2, CYAN_HI);
					brush.rect(tx + 1, cy + 16, 3, 3 + flicker, "#ff9f40");
					brush.rect(tx + 2, cy + 16, 1, 2 + flicker, "#fff09c");
					brush.rect(tx + 2, cy + 19 + flicker, 1, 2, "#ff6838");
				}
				// Curved ceramic pod body (28x24 HD!)
				capsule(middle - 14, cy - 11, 28, 24, SHELL);
				brush.rect(middle - 8, cy - 10, 16, 2, SHELL_HI);
				brush.rect(middle - 9, cy + 9, 18, 2, SHELL_SH);
				brush.rect(middle + 9, cy - 6, 3, 14, SHELL_MID);
				brush.rect(middle + 11, cy - 4, 2, 10, SHELL_SH);
				// Recessed glossy indigo visor with diagonal glare & friendly cyan eyes
				panel(middle - 10, cy - 6, 20, 11, VISOR, 2);
				brush.rect(middle - 8, cy - 5, 5, 2, VISOR_GLARE);
				brush.rect(middle - 8, cy - 3, 2, 2, VISOR_GLARE);
				for (const ex of [-6, 2]) {
					if (pose.blink) brush.rect(middle + ex, cy, 4, 2, CYAN);
					else {
						brush.rect(middle + ex, cy - 2, 4, 4, CYAN);
						brush.rect(middle + ex + 1, cy - 2, 2, 1, CYAN_HI);
						brush.rect(middle + ex, cy - 1, 1, 2, CYAN_HI);
					}
				}
				// Friendly cyan smile indicator
				brush.rect(middle - 2, cy + 2, 4, 1, CYAN_DK);
				brush.rect(middle - 1, cy + 3, 2, 1, CYAN);
				// Cyan levitation glow between pod & floating cap
				brush.rect(middle - 7, cy - 13, 14, 1, CYAN);
				brush.rect(middle - 4, cy - 13, 8, 1, CYAN_HI);
				// Floating offset half-dome cap (Shapens logo!)
				brush.rect(middle - 7, cy - 21, 14, 2, OUT);
				brush.rect(middle - 10, cy - 19, 20, 2, OUT);
				brush.rect(middle - 12, cy - 17, 24, 4, OUT);
				brush.rect(middle - 7, cy - 20, 14, 2, SHELL_HI);
				brush.rect(middle - 10, cy - 18, 20, 3, SHELL);
				brush.rect(middle - 11, cy - 16, 22, 2, SHELL);
				brush.rect(middle - 10, cy - 15, 20, 1, SHELL_SH);
				brush.rect(middle + 6, cy - 18, 4, 3, SHELL_MID);
				// Precision articulated repair arm on right
				brush.rect(middle + 13, cy + 1, 6, 4, OUT);
				brush.rect(middle + 14, cy + 2, 4, 2, JOINT_HI);
				panel(middle + 18, cy - 1, 5, 5, JOINT_DK, 1);
				brush.rect(middle + 20, cy, 2, 3, CYAN);
				brush.rect(middle + 21, cy + 1, 1, 1, CYAN_HI);
				return;
			}

			// ---- Variant 2: Bench Tinker Bot (detailed tracked ceramic base + brass wrench & cyan probe!)
			if (pose.tinker) {
				const roll = (step * 3) % 6;
				// Chunky slate tank treads with rotating wheels & tread cleats
				panel(middle - 18, ground - 11, 36, 11, JOINT_DK, 2);
				brush.rect(middle - 15, ground - 10, 30, 2, JOINT);
				for (let i = 0; i < 5; i++) {
					const wx = middle - 14 + i * 6;
					panel(wx, ground - 8, 5, 5, JOINT_HI, 1);
					brush.rect(wx + 2, ground - 6, 1, 1, OUT);
				}
				for (let t = 0; t < 6; t++)
					brush.rect(
						middle - 16 + ((t * 6 + roll) % 32),
						ground - 2,
						3,
						2,
						OUT,
					);
				// Sculpted ceramic chassis
				panel(middle - 14, ground - 28, 28, 18, SHELL, 2);
				brush.rect(middle - 12, ground - 27, 24, 2, SHELL_HI);
				brush.rect(middle + 9, ground - 25, 4, 13, SHELL_SH);
				brush.rect(middle - 12, ground - 13, 24, 2, SHELL_SH);
				// Chest diagnostic screen + glowing core & brass/amber LEDs
				panel(middle - 10, ground - 24, 10, 8, VISOR, 1);
				brush.rect(middle - 8, ground - 22, 6, 4, CYAN_DK);
				brush.rect(middle - 7, ground - 21, 4, 2, pulse);
				brush.rect(middle + 2, ground - 23, 3, 2, BRASS);
				brush.rect(middle + 6, ground - 23, 3, 2, "#ff9f40");
				brush.rect(middle + 2, ground - 19, 7, 1, JOINT);
				// Smooth ceramic dome head + visor
				capsule(middle - 12, ground - 47, 24, 21, SHELL);
				brush.rect(middle - 7, ground - 46, 14, 2, SHELL_HI);
				brush.rect(middle + 8, ground - 43, 3, 12, SHELL_SH);
				panel(middle - 9, ground - 40, 18, 10, VISOR, 2);
				brush.rect(middle - 7, ground - 39, 4, 2, VISOR_GLARE);
				for (const ex of [-5, 1]) {
					brush.rect(
						middle + ex,
						ground - (pose.blink ? 35 : 37),
						4,
						pose.blink ? 2 : 4,
						CYAN,
					);
					if (!pose.blink) brush.rect(middle + ex, ground - 37, 2, 2, CYAN_HI);
				}
				// Left articulated arm holding crisp brass wrench; right holding cyan sensor
				const wBob = Math.round(Math.sin(scene.time * 5 + x) * 2);
				panel(middle - 19, ground - 24, 6, 8, JOINT, 1);
				brush.rect(middle - 22, ground - 31 + wBob, 4, 10, OUT);
				brush.rect(middle - 21, ground - 30 + wBob, 2, 8, BRASS);
				brush.rect(middle - 24, ground - 34 + wBob, 8, 5, OUT);
				brush.rect(middle - 23, ground - 33 + wBob, 6, 3, BRASS_HI);
				brush.rect(middle - 21, ground - 34 + wBob, 2, 2, OUT);
				panel(middle + 13, ground - 24, 6, 8, JOINT, 1);
				panel(middle + 18, ground - 27 - wBob, 5, 7, CYAN, 1);
				brush.rect(middle + 19, ground - 26 - wBob, 2, 3, CYAN_HI);
				return;
			}

			// ---- Variant 3: Lab Assistant Bipedal Bot (ceramic capsule + layered cyan core + sculpted dome visor!)
			const body = ground - (pose.still ? 0 : odd * 2);
			const lStep = pose.still ? 0 : odd * 2;
			const rStep = pose.still ? 0 : (1 - odd) * 2;
			// Articulated bipedal legs with titanium joints and sculpted ceramic feet
			for (const [lx, lift] of [
				[middle - 8, lStep],
				[middle + 2, rStep],
			] as const) {
				brush.rect(lx, body - 15, 6, 10, OUT);
				brush.rect(lx + 1, body - 14, 4, 8, JOINT_DK);
				brush.rect(lx + 2, body - 14, 2, 7, JOINT_HI);
				// Knee cap
				brush.rect(lx + 1, body - 11, 4, 2, SHELL);
				// Rounded ceramic boot
				panel(lx - 2, body - 7 - lift, 10, 7, SHELL, 2);
				brush.rect(lx, body - 6 - lift, 6, 2, SHELL_HI);
				brush.rect(lx, body - 3 - lift, 6, 2, SHELL_SH);
			}
			// Sculpted ceramic capsule torso with layered glowing cyan chest core
			capsule(middle - 12, body - 33, 24, 20, SHELL);
			brush.rect(middle - 7, body - 32, 14, 2, SHELL_HI);
			brush.rect(middle + 8, body - 29, 3, 12, SHELL_MID);
			brush.rect(middle - 7, body - 16, 14, 2, SHELL_SH);
			// Glowing circular cyan chest core + titanium bezel
			panel(middle - 5, body - 27, 10, 10, JOINT_DK, 2);
			panel(middle - 4, body - 26, 8, 8, CYAN_DK, 1);
			brush.rect(middle - 2, body - 24, 4, 4, pulse);
			brush.rect(middle - 1, body - 23, 2, 2, CYAN_HI);
			// Articulated titanium/ceramic arms
			const swing = pose.still
				? 0
				: Math.round(Math.sin(scene.time * 6 + x) * 3);
			for (const [side, dy] of [
				[-1, swing],
				[1, -swing],
			] as const) {
				const ax = middle + (side < 0 ? -18 : 12);
				panel(ax + (side < 0 ? 1 : 0), body - 31, 5, 5, JOINT, 1);
				panel(ax, body - 27 + dy, 6, 14, SHELL, 2);
				brush.rect(ax + 1, body - 26 + dy, 2, 10, SHELL_HI);
				brush.rect(ax + 2, body - 21 + dy, 2, 2, JOINT_HI);
				brush.rect(ax + 1, body - 15 + dy, 4, 2, SHELL_SH);
			}
			// Titanium neck collar & side ear-cup caps
			brush.rect(middle - 5, body - 36, 10, 4, JOINT_DK);
			brush.rect(middle - 4, body - 35, 8, 2, JOINT);
			for (const side of [-1, 1]) {
				const ex = middle + (side < 0 ? -17 : 13);
				panel(ex, body - 48, 4, 9, JOINT, 1);
				brush.rect(ex + 1, body - 47, 2, 3, JOINT_HI);
			}
			// Sculpted curved ceramic dome helmet (28x23 HD!)
			capsule(middle - 14, body - 57, 28, 23, SHELL);
			brush.rect(middle - 8, body - 56, 16, 2, SHELL_HI);
			brush.rect(middle - 7, body - 57, 14, 1, brush.rim);
			brush.rect(middle + 9, body - 53, 3, 14, SHELL_MID);
			brush.rect(middle + 11, body - 51, 2, 10, SHELL_SH);
			brush.rect(middle - 9, body - 37, 18, 2, SHELL_SH);
			// Recessed glossy indigo visor with diagonal reflection & glowing cyan eyes
			panel(middle - 10, body - 50, 20, 11, VISOR, 2);
			brush.rect(middle - 8, body - 49, 5, 2, VISOR_GLARE);
			brush.rect(middle - 8, body - 47, 2, 2, VISOR_GLARE);
			for (const ex of [-6, 2]) {
				if (pose.blink) brush.rect(middle + ex, body - 44, 4, 2, CYAN);
				else {
					brush.rect(middle + ex + 1, body - 47, 3, 6, CYAN);
					brush.rect(middle + ex, body - 46, 5, 4, CYAN);
					brush.rect(middle + ex + 1, body - 46, 2, 2, CYAN_HI);
				}
			}
		});
	}

	/** Shapens Robot Dog: 2x HD Spot-inspired ceramic quadruped with articulated legs, visor snout, ears, and wagging tail. */
	function dog(x: number, y: number, step: number, facing: 1 | -1) {
		const [middle, ground] = [Math.round(x / 2), Math.round(y / 2)];
		if (!onScreen(ground)) return;
		const size = depth.size(y);
		remember("dog", x, y, 26, size);
		brush.scaled(middle, ground, size, () => {
			const odd = step % 2;
			const right = facing === 1;
			// Four articulated Spot-style quadruped legs in an alternating diagonal trot
			const legs: [
				offset: number,
				bend: number,
				lift: number,
				back?: boolean,
			][] = [
				[-12, -2, odd * 2, true],
				[-8, -2, (1 - odd) * 2, false],
				[7, 2, (1 - odd) * 2, true],
				[11, 2, odd * 2, false],
			];
			for (const [offset, bend, lift, back] of legs) {
				const lx = middle + offset * facing - 2;
				const shin = lx + (bend + (lift ? 2 : 0)) * facing;
				// Upper thigh
				panel(lx, ground - 16, 4, 8, back ? JOINT_DK : JOINT, 1);
				// Knee joint + lower ceramic shin
				panel(shin, ground - 10 - lift, 4, 8, back ? JOINT : SHELL, 1);
				if (!back) brush.rect(shin + 1, ground - 9 - lift, 1, 5, SHELL_HI);
				// Rubber paw pad
				brush.rect(shin, ground - 3 - lift, 4, 3, OUT);
			}
			// Curved ceramic back carapace + dark saddle + hip/shoulder sockets
			capsule(middle - 16, ground - 27, 32, 13, SHELL);
			brush.rect(middle - 10, ground - 26, 20, 2, SHELL_HI);
			brush.rect(middle - 10, ground - 17, 20, 2, SHELL_SH);
			panel(middle - 7, ground - 27, 14, 4, JOINT_DK, 1);
			// Hip & shoulder circular sockets + cyan status bar
			panel(middle - 12, ground - 22, 5, 5, JOINT, 1);
			panel(middle + 7, ground - 22, 5, 5, JOINT, 1);
			brush.rect(middle - 3, ground - 21, 6, 2, CYAN_DK);
			brush.rect(middle - 2, ground - 21, 4, 1, CYAN_HI);

			// Angled titanium neck + forward-set sculpted ceramic head
			const neckX = right ? middle + 10 : middle - 16;
			panel(neckX, ground - 28, 6, 7, JOINT_DK, 1);
			brush.rect(neckX + 1, ground - 27, 4, 2, JOINT);
			const hx = right ? middle + 12 : middle - 28;
			capsule(hx, ground - 37, 16, 13, SHELL);
			brush.rect(hx + 4, ground - 36, 8, 2, SHELL_HI);
			brush.rect(hx + 3, ground - 27, 10, 2, SHELL_SH);
			// Twin pointed ceramic ears with dark inner ear notch
			const e1 = hx + (right ? 2 : 10);
			const e2 = hx + (right ? 7 : 5);
			brush.rect(e1, ground - 42, 4, 6, OUT);
			brush.rect(e1 + 1, ground - 41, 2, 4, SHELL);
			brush.rect(e1 + (right ? 2 : 1), ground - 40, 1, 2, JOINT_DK);
			brush.rect(e2, ground - 41, 4, 5, OUT);
			brush.rect(e2 + 1, ground - 40, 2, 3, SHELL_SH);
			// Recessed glossy visor snout with twin glowing cyan lenses
			const vx = right ? hx + 6 : hx + 2;
			panel(vx, ground - 34, 8, 7, VISOR, 1);
			brush.rect(vx + 1, ground - 33, 2, 1, VISOR_GLARE);
			brush.rect(vx + (right ? 2 : 1), ground - 32, 2, 3, CYAN);
			brush.rect(vx + (right ? 5 : 4), ground - 32, 2, 3, CYAN_HI);

			// Sleek wagging cyan antenna tail
			const wag = Math.round(Math.sin(scene.time * 12) * 2);
			const tx = right ? middle - 19 : middle + 17;
			brush.rect(tx, ground - 29 + wag, 2, 6, JOINT_DK);
			brush.rect(tx + (right ? -2 : 1), ground - 32 + wag, 4, 4, OUT);
			brush.rect(tx + (right ? -1 : 2), ground - 31 + wag, 2, 2, CYAN);
			brush.rect(tx + (right ? -1 : 2), ground - 31 + wag, 1, 1, CYAN_HI);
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
