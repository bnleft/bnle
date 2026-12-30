import type { ProjectId } from "../data/links.ts";
import { wordWidth } from "./letters.ts";

export type Kind = "wide" | "tall";
/** World units, which are half a native 1x art pixel. */
export type Point = readonly [x: number, y: number];
export type Path = readonly Point[];

export type Layout = {
	kind: Kind;
	width: number;
	height: number;
	horizon: number;
	sun: { x: number; radius: number };
	depth: {
		/** World units from the horizon to "right in front of us". */
		span: number;
		/** How much of the view's movement the horizon follows. */
		slide: number;
		bruh: readonly [far: number, extra: number];
		robot: readonly [far: number, extra: number];
	};
	/** Where each sign's posts meet the ground. */
	signs: Record<ProjectId, Point>;
	/** The signpost's planks, top to bottom: middle, tilt in degrees, and width. */
	planks: readonly (readonly [
		x: number,
		y: number,
		tilt: number,
		width: number,
	])[];

	/** Paths the bruhs walk. */
	walks: readonly Path[];
	/** The macaroni arch a bruh rolls over. */
	arch: { x: number; y: number; width: number; height: number; foot: number };
	/** Tops of the stone letters, which a bruh hops between. */
	letterTops: { points: Path; foot: number };
	nap: { at: Point; foot: number };
	reader: { at: Point; foot: number };
	loungers: readonly Point[];
	campers: readonly Point[];
	/** The boat's course along the horizon: from x, to x, y. */
	boat: readonly [number, number, number];

	/** Left Automated robots carrying cubes. */
	couriers: readonly Path[];
	arcadePlayer?: { at: Point; screen: Point; lights: Point };
	chargingDock?: { at: Point; lamps: readonly Point[] };
	/** Shapens robots and their dog, on patrol. */
	patrol: Path;
	/** Shapens robots at a workbench. */
	benches: readonly Point[];
	campRobots?: { studio: Point; lab: Point };
	/** The Shapens robot with a jetpack flies between these, and repairs holes. */
	jetpack: readonly [Point, Point];
	/** The Shapens robot polishing the letters, on a ladder in front of them or behind them. */
	ladder: { x: number; bottom: number; top: number; foot: number };

	/** The studio's logo billboard: corner and size in native 1x pixels, and how much its frame leans. */
	billboard: {
		x: number;
		y: number;
		width: number;
		height: number;
		lean: number;
	};
	/** Where a tap counts as poking the billboard. */
	billboardTap: { at: Point; radius: number };
	conveyor: readonly [from: Point, to: Point];
	windmill: { at: Point; radius: number };
	/** The Ogling book's eyes, radius in native 1x pixels. */
	bookEyes: readonly (readonly [x: number, y: number, radius: number])[];
	bookPages: Point;
	dish: Point;
	/** The big cursor above the arch. */
	cursor: Point;
	chimneys: readonly Point[];
	windows: readonly Point[];
	fire: { at: Point; columns: number; rows: number; logs: boolean };
	buried: Point;
	/** Close-up plants: which one, left edge, and how much of it sinks below the picture. */
	plants: readonly (readonly [plant: number, x: number, sink: number])[];
	/** Where a bruh can pop up right in front of us. */
	peeks: readonly number[];
};

export const wide: Layout = {
	kind: "wide",
	width: 3840,
	height: 1280,
	horizon: 600,
	sun: { x: 1920, radius: 156 },
	depth: { span: 680, slide: 0.17, bruh: [6.5, 5], robot: [0.95, 0.1] },
	signs: {
		left: [830, 872],
		bloxed: [1240, 842],
		macroni: [760, 1064],
		mints: [1524, 1066],
		shapens: [2682, 1035],
		ogling: [3110, 778],
		bruhs: [3510, 1085],
	},
	planks: [
		[1938, 811, -3.5, 210],
		[1900, 899, 3.5, 210],
		[1938, 987, 0.0, 210],
		[1904, 1075, -5.0, 206],
		[1932, 1163, -2.0, 206],
	],
	walks: [
		// Southwest road across the horizontal wooden bridge and up into the central meadow
		[
			[1140, 1178],
			[1280, 1178],
			[1430, 1178],
			[1580, 1178],
			[1730, 1130],
			[1735, 1015],
			[1680, 930],
		],
		// Central village courtyard walk
		[
			[2090, 1199],
			[2280, 1188],
		],
		// Macroni hill stroll
		[
			[880, 1130],
			[960, 1155],
			[1070, 1175],
		],
		// BRYANT LE monument promenade
		[
			[1640, 860],
			[1810, 860],
			[1990, 860],
			[2180, 860],
		],
		// Southwest cottage road
		[
			[190, 1095],
			[450, 1080],
			[680, 1090],
		],
		// Bruhs beach stroll (open sand clear of rocks & chairs)
		[
			[3380, 1060],
			[3500, 1100],
			[3630, 1124],
		],
	],
	arch: { x: 1094, y: 1083, width: 156, height: 160, foot: 1099 },
	letterTops: {
		points: [
			[1582, 609],
			[1669, 609],
			[1760, 609],
			[1850, 609],
			[1947, 609],
			[2036, 609],
			[2146, 609],
		],
		foot: 740,
	},
	nap: { at: [2234, 609], foot: 740 },
	reader: { at: [2930, 732], foot: 736 },
	loungers: [
		[3453, 1003],
		[3522, 991],
		[3620, 1032],
	],
	campers: [],
	boat: [1380, 1530, 648],
	couriers: [
		[
			[1150, 845],
			[1070, 848],
			[990, 846],
			[930, 844],
		],
		[
			[780, 856],
			[680, 859],
			[610, 861],
		],
	],
	arcadePlayer: { at: [276, 838], screen: [256, 712], lights: [242, 672] },
	chargingDock: {
		at: [576, 824],
		lamps: [
			[408, 686],
			[492, 686],
			[576, 686],
		],
	},
	patrol: [
		[2760, 989],
		[2690, 995],
		[2610, 994],
	],
	benches: [
		[2784, 968],
		[2575, 983],
	],
	jetpack: [
		[2680, 680],
		[2220, 610],
	],
	ladder: { x: 2036, bottom: 660, top: 613, foot: 739 },
	billboard: { x: 348, y: 246, width: 71, height: 37, lean: 0.49 },
	billboardTap: { at: [767, 480], radius: 85 },
	conveyor: [
		[965, 777],
		[1070, 835],
	],
	windmill: { at: [1498, 838], radius: 28 },
	bookEyes: [
		[3045, 622, 15],
		[3175, 622, 15],
	],
	bookPages: [3110, 585],
	dish: [2807, 558],
	cursor: [1118, 963],
	chimneys: [
		[956, 418],
		[564, 962],
		[2324, 960],
	],
	windows: [
		[454, 1126],
		[598, 1110],
		[2248, 994],
		[2214, 1124],
		[2358, 1108],
		[880, 768],
		[1030, 700],
		[2478, 804],
		[2688, 848],
		[2802, 818],
		[3504, 862],
		[3750, 852],
	],
	fire: { at: [2394, 1188], columns: 13, rows: 19, logs: false },
	buried: [3470, 1155],
	plants: [
		[0, -30, 0.24],
		[3, 160, 0.34],
		[2, 820, 0.72],
		[1, 1470, 0.3],
		[1, 1830, 0.24],
	],
	peeks: [480, 1250, 1510],
};

export const tall: Layout = {
	kind: "tall",
	width: 768,
	height: 3240,
	horizon: 560,
	sun: { x: 384, radius: 118 },
	depth: { span: 2100, slide: 0.3, bruh: [7.5, 4.5], robot: [0.95, 0.1] },
	signs: {
		left: [210, 2308],
		bloxed: [624, 2406],
		macroni: [580, 1726],
		mints: [148, 2884],
		shapens: [518, 2896],
		ogling: [186, 1300],
		bruhs: [240, 3198],
	},
	planks: [
		[620, 975, -3.5, 210],
		[582, 1081, 3.5, 210],
		[620, 1187, 0.0, 210],
		[586, 1293, -5.0, 206],
		[614, 1399, -2.0, 206],
	],
	walks: [
		// Monument promenade past signpost
		[
			[384, 970],
			[456, 1030],
			[462, 1140],
			[432, 1270],
			[448, 1400],
		],
		// Upper terrace stroll
		[
			[290, 965],
			[440, 965],
			[540, 980],
		],
		// Mints to Shapens peninsula road
		[
			[158, 2832],
			[340, 2852],
			[536, 2854],
		],
		// Factory plaza stroll
		[
			[230, 2234],
			[218, 2320],
			[280, 2372],
		],
	],
	arch: { x: 356, y: 1691, width: 156, height: 160, foot: 1707 },
	letterTops: {
		points: [
			[155, 672],
			[236, 672],
			[320, 672],
			[404, 672],
			[488, 672],
			[572, 672],
		],
		foot: 804,
	},
	nap: { at: [417, 804], foot: 936 },
	reader: { at: [358, 1228], foot: 1240 },
	loungers: [],
	campers: [
		[268, 3116],
		[412, 3108],
		[378, 3142],
	],
	boat: [140, 540, 614],
	couriers: [
		// Crossing the strictly horizontal rope bridge between Factory and Bloxed island
		[
			[320, 2372],
			[390, 2372],
			[460, 2372],
			[525, 2372],
			[580, 2372],
		],
		[
			[280, 2341],
			[220, 2345],
			[170, 2343],
		],
	],
	patrol: [
		[470, 2848],
		[400, 2853],
		[330, 2844],
		[260, 2854],
	],
	benches: [
		[460, 2861],
		[653, 2864],
	],
	campRobots: { studio: [239, 3082], lab: [420, 3078] },
	jetpack: [
		[650, 2590],
		[500, 2430],
	],
	ladder: { x: 488, bottom: 804, top: 677, foot: 935 },
	billboard: { x: 46, y: 938, width: 71, height: 37, lean: 0.49 },
	billboardTap: { at: [163, 1864], radius: 65 },
	conveyor: [
		[361, 2161],
		[466, 2219],
	],
	windmill: { at: [110, 2648], radius: 28 },
	bookEyes: [
		[121, 1122, 15],
		[251, 1122, 15],
	],
	bookPages: [186, 1085],
	dish: [695, 2466],
	cursor: [370, 1575],
	chimneys: [[352, 1802]],
	windows: [
		[276, 2152],
		[426, 2084],
		[366, 2712],
		[576, 2756],
		[690, 2726],
	],
	fire: { at: [336, 3096], columns: 13, rows: 20, logs: false },
	buried: [610, 3066],
	plants: [
		[1, 296, 0.3],
		[0, -74, 0.34],
	],
	peeks: [140],
};

export const layouts: Record<Kind, Layout> = { wide, tall };

/** The middle of the first plank sits 29.5 native pixels below the pole tip. */
export const postTop = (layout: Layout) =>
	Math.round(((layout.planks[0]?.[1] ?? 0) - 59) / 2);

export const BOARD_HEIGHT = 21;
const POSTS = 9;

/** A sign's size in native 1x pixels: room for the icon, the name, and the posts under the board. */
export const signSize = (name: string) => ({
	width: wordWidth(name) + 26,
	height: BOARD_HEIGHT + POSTS,
});
