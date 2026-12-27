import type { ProjectId } from "../data/links.ts";
import { wordWidth } from "./letters.ts";

export type Kind = "wide" | "tall";
/** World units, which are half a picture pixel. */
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

	/** The studio's logo billboard: corner and size in picture pixels, and how much its frame leans. */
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
	/** The Ogling book's eyes, radius in picture pixels. */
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
	width: 5952,
	height: 2268,
	horizon: 1134,
	sun: { x: 2976, radius: 276 },
	depth: { span: 1132, slide: 0.17, bruh: [13, 12], robot: [0.84, 0.26] },
	signs: {
		left: [1370, 1528],
		bloxed: [2076, 1468],
		macroni: [1310, 1882],
		mints: [2472, 1956],
		shapens: [4068, 1802],
		ogling: [4630, 1348],
		bruhs: [5444, 1918],
	},
	planks: [
		[2990, 1505, -3.5, 374],
		[2956, 1635, 3.5, 384],
		[2990, 1770, 0.0, 374],
		[2956, 1900, -5.0, 380],
		[2990, 2026, -2.0, 390],
	],
	walks: [
		[
			[1760, 2170],
			[2044, 2156],
			[2264, 2098],
			[2484, 2040],
			[2720, 1956],
			[2730, 1830],
			[2640, 1740],
		],
		[
			[3220, 2136],
			[3520, 2110],
		],
		[
			[1480, 2020],
			[1540, 2080],
			[1640, 2150],
		],
		[
			[2440, 1560],
			[2680, 1564],
			[3040, 1560],
			[3360, 1560],
		],
		[
			[340, 1950],
			[760, 1920],
			[1080, 1936],
		],
		[
			[5200, 1810],
			[5400, 1850],
			[5680, 1920],
			[5810, 1950],
		],
	],
	arch: { x: 1824, y: 1884, width: 220, height: 256, foot: 1952 },
	letterTops: {
		points: [
			[2424, 1174],
			[2568, 1174],
			[2720, 1174],
			[2868, 1174],
			[3028, 1174],
			[3172, 1174],
			[3356, 1174],
		],
		foot: 1384,
	},
	nap: { at: [3500, 1174], foot: 1384 },
	reader: { at: [4330, 1264], foot: 1272 },
	loungers: [
		[5280, 1700],
		[5400, 1700],
		[5540, 1768],
	],
	campers: [],
	boat: [2220, 3580, 1206],
	couriers: [
		[
			[1880, 1460],
			[1760, 1468],
			[1640, 1460],
			[1540, 1456],
		],
		[
			[1320, 1474],
			[1160, 1480],
			[1020, 1484],
			[920, 1488],
		],
	],
	arcadePlayer: { at: [576, 1484], screen: [552, 1266], lights: [512, 1178] },
	chargingDock: {
		at: [1090, 1404],
		lamps: [
			[810, 1204],
			[930, 1204],
			[1050, 1204],
		],
	},
	patrol: [
		[3720, 1720],
		[3620, 1760],
		[3440, 1806],
		[3240, 1836],
	],
	benches: [
		[4196, 1676],
		[3880, 1910],
	],
	jetpack: [
		[4060, 1240],
		[3420, 1120],
	],
	ladder: { x: 3172, bottom: 1256, top: 1180, foot: 1382 },
	billboard: { x: 619, y: 444, width: 112, height: 58, lean: 0.49 },
	billboardTap: { at: [1350, 860], radius: 144 },
	conveyor: [
		[1650, 1320],
		[1830, 1416],
	],
	windmill: { at: [2430, 1550], radius: 58 },
	bookEyes: [
		[4508, 1086, 24],
		[4712, 1086, 24],
	],
	bookPages: [4610, 1020],
	dish: [4226, 1120],
	cursor: [1824, 1740],
	chimneys: [
		[1650, 772],
		[990, 1808],
		[3490, 1840],
	],
	windows: [
		[916, 2016],
		[998, 2010],
		[3380, 1810],
		[3420, 2000],
		[3506, 1996],
		[1534, 1352],
		[1762, 1240],
		[4086, 1512],
		[4278, 1468],
		[5610, 1550],
	],
	fire: { at: [3710, 2110], columns: 26, rows: 38, logs: true },
	buried: [3800, 2190],
	plants: [
		[0, -90, 0.16],
		[1, 390, 0.32],
		[2, 1390, 0.36],
		[3, 2190, 0.28],
		[4, 2740, 0.14],
	],
	peeks: [786, 1950, 2226],
};

export const tall: Layout = {
	kind: "tall",
	width: 1512,
	height: 4776,
	horizon: 1028,
	sun: { x: 756, radius: 224 },
	depth: { span: 3000, slide: 0.3, bruh: [16, 9.5], robot: [0.88, 0.3] },
	signs: {
		left: [284, 3482],
		bloxed: [1244, 3294],
		macroni: [1148, 2750],
		mints: [290, 4192],
		shapens: [1180, 4168],
		ogling: [324, 2230],
		bruhs: [300, 4632],
	},
	planks: [
		[1224, 1737, -3.5, 400],
		[1185, 1879, 3.5, 412],
		[1224, 2027, 0.0, 400],
		[1185, 2169, -5.0, 408],
		[1224, 2307, -2.0, 420],
	],
	walks: [
		[
			[770, 1756],
			[940, 1810],
			[996, 1876],
			[890, 1970],
			[980, 2060],
		],
		[
			[992, 2260],
			[932, 2370],
			[992, 2524],
			[860, 2584],
		],
		[
			[620, 1640],
			[920, 1640],
			[1100, 1660],
		],
		[
			[430, 3330],
			[300, 3470],
			[240, 3744],
			[480, 3890],
			[720, 3990],
			[560, 4160],
			[360, 4320],
		],
	],
	arch: { x: 692, y: 2722, width: 186, height: 218, foot: 2776 },
	letterTops: {
		points: [
			[350, 1266],
			[498, 1266],
			[650, 1266],
			[798, 1266],
			[956, 1266],
			[1104, 1266],
		],
		foot: 1488,
	},
	nap: { at: [830, 1488], foot: 1712 },
	reader: { at: [480, 2080], foot: 2116 },
	loungers: [],
	campers: [
		[612, 4532],
		[924, 4524],
		[768, 4592],
	],
	boat: [300, 1000, 1132],
	couriers: [
		[
			[690, 3248],
			[780, 3260],
			[880, 3272],
			[980, 3266],
			[1096, 3224],
			[1180, 3220],
		],
		[
			[524, 3320],
			[430, 3332],
			[364, 3328],
		],
	],
	patrol: [
		[1006, 4030],
		[880, 4044],
		[732, 4016],
		[644, 4050],
	],
	benches: [
		[968, 4060],
		[1368, 4060],
	],
	campRobots: { studio: [580, 4444], lab: [964, 4432] },
	jetpack: [
		[1280, 3680],
		[1000, 3400],
	],
	ladder: { x: 956, bottom: 1488, top: 1272, foot: 1710 },
	billboard: { x: 78, y: 1466, width: 88, height: 46, lean: 0.49 },
	billboardTap: { at: [244, 2924], radius: 96 },
	conveyor: [
		[476, 3268],
		[616, 3344],
	],
	windmill: { at: [276, 3776], radius: 60 },
	bookEyes: [
		[284, 1972, 18],
		[444, 1972, 18],
	],
	bookPages: [364, 1910],
	dish: [1316, 3588],
	cursor: [692, 2460],
	chimneys: [[478, 2840]],
	windows: [
		[388, 3292],
		[564, 3208],
		[1200, 3910],
		[1340, 3890],
	],
	fire: { at: [768, 4464], columns: 26, rows: 40, logs: false },
	buried: [1200, 4340],
	plants: [
		[1, 510, 0.22],
		[0, -60, 0.28],
	],
	peeks: [260],
};

export const layouts: Record<Kind, Layout> = { wide, tall };

export const BOARD_HEIGHT = 42;
const POSTS = 18;

/** A sign's size in picture pixels: room for the icon, the name, and the posts under the board. */
export const signSize = (name: string) => ({
	width: wordWidth(name) + 52,
	height: BOARD_HEIGHT + POSTS,
});
