import { INK } from "./brush";
import { studioLogo } from "./logo";
import type { Scene } from "./scene";

export type RobotKind = "studio" | "lab" | "dog";
/** Where a robot's head was last drawn, in world units on screen, so it can be poked. */
export type Head = { kind: RobotKind; x: number; y: number; size: number };
/** Red lights that glow at night, in picture pixels on screen. */
export type RedLight = { x: number; y: number; big?: boolean };

const CYAN = "#7ff0ee";
const SHELL = "#f6f1e6";

export function createRobots(scene: Scene) {
	const { brush, depth } = scene;
	const heads: Head[] = [];
	const redLights: RedLight[] = [];
	const onScreen = (y: number) => y + 4 > scene.top && y - 36 < scene.bottom;
	const remember = (
		kind: RobotKind,
		x: number,
		y: number,
		tall: number,
		size: number,
	) => heads.push({ kind, x: x + brush.offset * 2, y: y - tall * size, size });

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

	/** Left Automated: the logo for a head, on tank treads. */
	function studio(x: number, y: number, step: number, pose: StudioPose = {}) {
		const [middle, ground] = [Math.round(x / 2), Math.round(y / 2)];
		if (!onScreen(ground)) return;
		const size = depth.size(pose.near ?? y);
		const { black, cream, red } = studioLogo;
		remember("studio", x, y, 26, size);
		brush.scaled(middle, ground, size, () => {
			const body = ground - (pose.idle ? 0 : step % 2);
			const roll = pose.idle ? 0 : step * 2;
			brush.outlined(middle - 8, ground - 5, 16, 5, "#3a3d4c");
			for (let i = 0; i < 4; i++) {
				brush.rect(
					middle - 8 + ((i * 4 + roll) % 15),
					ground - 5,
					2,
					1,
					"#a9adba",
				);
				brush.rect(
					middle + 6 - ((i * 4 + roll) % 15),
					ground - 1,
					2,
					1,
					"#a9adba",
				);
			}
			for (const wheel of [-6, -1, 4])
				brush.rect(middle + wheel, ground - 3, 2, 2, black);

			brush.outlined(middle - 6, body - 12, 12, 6, "#5a5e70");
			brush.rect(middle + 3, body - 12, 3, 6, "#434656");
			brush.rect(middle - 3, body - 10, 4, 2, "#434656");
			brush.rect(middle - 3, body - 10, 1, 2, red);

			const lift = pose.carrying ? -3 : 0;
			const swing = pose.carrying
				? 0
				: pose.pressing
					? Math.round(Math.sin(scene.time * 14) * 2)
					: Math.round(Math.sin(scene.time * 5 + x));
			brush.outlined(middle - 9, body - 12 + lift + swing, 2, 6, "#d9d3c2");
			brush.outlined(middle + 7, body - 12 + lift - swing, 2, 6, "#d9d3c2");

			for (const [rim, color] of [
				[1, "#5b6078"],
				[0, black],
			] as const) {
				brush.rect(
					middle - 7 - rim,
					body - 30 - rim,
					14 + rim * 2,
					18 + rim * 2,
					color,
				);
				brush.rect(
					middle - 9 - rim,
					body - 28 - rim,
					18 + rim * 2,
					14 + rim * 2,
					color,
				);
				brush.rect(
					middle - 8 - rim,
					body - 29 - rim,
					16 + rim * 2,
					16 + rim * 2,
					color,
				);
			}
			brush.rect(middle - 7, body - 30.5, 14, 0.8, brush.rim);
			brush.rect(middle + 7.4, body - 27, 1.2, 11, "#1c1e29");
			if (pose.carrying) cube(middle, body - 37, 6);
			if (pose.fromBehind) {
				for (let vent = 0; vent < 3; vent++)
					brush.rect(middle - 4, body - 24 + vent * 3, 8, 1, "#3a3d4c");
				return;
			}

			const { pointer } = scene;
			const look = (from: number, to: number) =>
				pose.asleep || !pointer.over
					? 0
					: Math.max(-1, Math.min(1, Math.round((to - from) / 50)));
			const [lookX, eyes] = [
				look(middle, pointer.x),
				body - 25 + look(ground, pointer.y),
			];
			const eye = (left: number, color: string, shut: boolean) => {
				if (shut) return brush.rect(left, eyes + 2, 4, 1, color);
				brush.rect(left + 1, eyes, 2, 4, color);
				brush.rect(left, eyes + 1, 4, 2, color);
			};
			// The red eye hardly ever blinks.
			const redShut = Boolean(
				pose.asleep || (pose.blink && Math.floor(scene.time / 5 + x) % 4 === 0),
			);
			eye(middle - 6 + lookX, cream, Boolean(pose.asleep || pose.blink));
			eye(middle + 2 + lookX, red, redShut);
			if (!redShut)
				redLights.push({
					x: middle + (4 + lookX) * size + brush.offset,
					y: ground + (eyes + 2 - ground) * size,
				});
			brush.rect(middle - 4 + lookX, body - 18, 8, 2, cream);
		});
	}

	type LabPose = {
		near?: number;
		flying?: boolean;
		still?: boolean;
		blink?: boolean;
	};

	/** Shapens: the logo's two offset half domes for a head, slim legs, a glowing core. */
	function lab(x: number, y: number, step: number, pose: LabPose = {}) {
		const [middle, ground] = [Math.round(x / 2), Math.round(y / 2)];
		if (!onScreen(ground)) return;
		const size = depth.size(pose.near ?? y);
		remember("lab", x, y, 26, size);
		brush.scaled(middle, ground, size, () => {
			const odd = step % 2;
			const body = ground - (pose.flying ? 0 : odd);
			if (pose.flying) {
				brush.rect(middle - 3, ground - 3, 2, 3 + odd * 2, "#ffb347");
				brush.rect(middle + 1, ground - 3, 2, 5 - odd * 2, "#ffe08a");
				brush.rect(middle - 4, ground - 5, 8, 2, INK);
			} else {
				brush.outlined(middle - 4, ground - 4 - odd, 2, 3 + odd, "#8c92a8");
				brush.outlined(middle + 2, ground - 5 + odd, 2, 4 - odd, "#8c92a8");
				brush.rect(middle - 5, ground - 1 - odd, 4, 1, INK);
				brush.rect(middle + 1, ground - 2 + odd, 4, 1, INK);
			}
			brush.outlined(middle - 5, body - 14, 10, 9, SHELL);
			brush.rect(middle + 2, body - 14, 3, 9, "#cfc9bd");
			brush.rect(middle - 2, body - 12, 4, 4, INK);
			brush.rect(
				middle - 1,
				body - 11,
				2,
				2,
				(scene.time * 2) % 2 < 1 ? CYAN : "#c9fffd",
			);
			const swing = pose.still
				? 0
				: Math.round(Math.sin(scene.time * 6 + x) * 1.5);
			brush.outlined(middle - 8, body - 13 + swing, 1, 6, "#d9d3c6");
			brush.outlined(middle + 7, body - 13 - swing, 1, 6, "#d9d3c6");

			const dome = (
				left: number,
				top: number,
				direction: 1 | -1,
				rows: number,
			) => {
				for (const [rim, color] of [
					[1, INK],
					[0, SHELL],
				] as const) {
					for (let row = 0; row < rows + rim; row++) {
						const half =
							Math.round(Math.sqrt(Math.max(64 - (row + 0.5) ** 2, 0))) + rim;
						brush.rect(left - half, top + direction * row, half * 2, 1, color);
					}
				}
			};
			dome(middle - 1, body - 17, 1, 3);
			dome(middle + 1, body - 19, -1, 8);
			brush.rect(middle - 7, body - 18, 16, 1, INK);
			brush.rect(middle - 4, body - 24, 11, 5, "#1b2140");
			for (const eye of [-2, 3])
				brush.rect(
					middle + eye,
					body - (pose.blink ? 22 : 23),
					2,
					pose.blink ? 1 : 3,
					CYAN,
				);
			brush.rect(middle + 7, body - 24, 1.6, 5.5, "#d8d1c2");
			brush.rect(middle - 7.4, body - 16, 13, 0.8, "#d8d1c2");
			brush.rect(middle - 2, body - 27, 7, 0.8, brush.rim);
		});
	}

	function dog(x: number, y: number, step: number, facing: 1 | -1) {
		const [middle, ground] = [Math.round(x / 2), Math.round(y / 2)];
		if (!onScreen(ground)) return;
		const size = depth.size(y);
		remember("dog", x, y, 14, size);
		brush.scaled(middle, ground, size, () => {
			const odd = step % 2;
			const right = facing === 1;
			for (const [leg, lift] of [
				[-7, odd],
				[-4, 1 - odd],
				[3, odd],
				[6, 1 - odd],
			]) {
				brush.outlined(
					middle + leg * facing - (right ? 0 : 1),
					ground - 5,
					2,
					3 + lift,
					"#8c92a8",
				);
			}
			brush.outlined(middle - 8, ground - 11, 16, 6, SHELL);
			brush.rect(middle - 8, ground - 6, 16, 1, "#cfc9bd");
			brush.rect(middle - 8, ground - 11, 16, 0.8, brush.rim);
			brush.rect(middle - 1, ground - 9, 2, 2, CYAN);
			const head = right ? middle + 7 : middle - 14;
			brush.outlined(head, ground - 17, 7, 7, SHELL);
			brush.rect(right ? head + 3 : head, ground - 15, 4, 3, "#1b2140");
			brush.rect(right ? head + 4 : head + 1, ground - 14, 1, 1, CYAN);
			brush.rect(right ? head + 6 : head, ground - 14, 1, 1, CYAN);
			brush.rect(head + (right ? 0 : 6), ground - 19, 1, 2, INK);
			brush.rect(
				right ? middle - 10 : middle + 9,
				ground - 14 + Math.round(Math.sin(scene.time * 12)),
				1,
				4,
				INK,
			);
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
