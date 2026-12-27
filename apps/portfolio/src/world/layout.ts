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
		left: [1374, 1572],
		bloxed: [1908, 1512],
		macroni: [1428, 1824],
		mints: [2516, 1932],
		shapens: [4072, 1808],
		ogling: [4722, 1320],
		bruhs: [5416, 1912],
	},
	planks: [
		[2972, 1554, -5.7, 296],
		[2988, 1686, -5.1, 356],
		[2970, 1818, -3.0, 264],
		[2966, 1944, 1.3, 316],
		[2968, 2082, 5.2, 436],
	],
	walks: [
		[
			[1800, 2196],
			[2010, 2180],
			[2130, 2166],
			[2270, 2132],
			[2420, 2090],
			[2540, 2054],
			[2616, 2004],
			[2732, 1912],
			[2736, 1836],
			[2658, 1746],
		],
		[
			[3200, 2120],
			[3480, 2120],
		],
		[
			[1578, 1950],
			[1560, 2004],
			[1536, 2070],
			[1604, 2214],
		],
		[
			[2400, 1554],
			[2640, 1572],
			[3060, 1576],
			[3320, 1576],
			[3450, 1530],
		],
		[
			[360, 1920],
			[780, 1884],
			[990, 1900],
			[1140, 1878],
		],
		[
			[5100, 1812],
			[5280, 1866],
			[5550, 1920],
			[5804, 1950],
		],
	],
	arch: { x: 1988, y: 1836, width: 318, height: 324, foot: 1908 },
	letterTops: {
		points: [
			[2376, 1210],
			[2522, 1210],
			[2664, 1210],
			[2804, 1210],
			[2956, 1210],
			[3138, 1210],
			[3360, 1210],
		],
		foot: 1446,
	},
	nap: { at: [3506, 1210], foot: 1446 },
	reader: { at: [4372, 1216], foot: 1282 },
	loungers: [
		[5214, 1680],
		[5364, 1680],
		[5560, 1764],
	],
	campers: [],
	boat: [2250, 3600, 1206],
	couriers: [
		[
			[1800, 1416],
			[1698, 1458],
			[1596, 1428],
			[1524, 1398],
		],
		[
			[1284, 1410],
			[1194, 1404],
			[1134, 1440],
			[1152, 1500],
		],
	],
	arcadePlayer: { at: [636, 1488], screen: [588, 1134], lights: [552, 990] },
	chargingDock: {
		at: [1008, 1356],
		lamps: [
			[810, 1200],
			[912, 1200],
			[1014, 1200],
		],
	},
	patrol: [
		[3702, 1656],
		[3600, 1722],
		[3420, 1806],
		[3204, 1836],
	],
	benches: [
		[3918, 1680],
		[3864, 1932],
	],
	jetpack: [
		[3990, 1260],
		[3390, 1116],
	],
	ladder: { x: 3246, bottom: 1284, top: 1220, foot: 1444 },
	billboard: { x: 642, y: 384, width: 118, height: 124, lean: 0 },
	billboardTap: { at: [1400, 892], radius: 156 },
	conveyor: [
		[1632, 1248],
		[1770, 1302],
	],
	windmill: { at: [2554, 1576], radius: 62 },
	bookEyes: [
		[4494, 1036, 24],
		[4668, 1074, 24],
	],
	bookPages: [4554, 1006],
	dish: [3968, 1272],
	cursor: [2082, 1716],
	chimneys: [
		[1602, 876],
		[1194, 1794],
		[3468, 1878],
	],
	windows: [
		[1164, 1998],
		[1224, 1992],
		[1332, 1920],
		[3330, 1986],
		[3438, 2058],
		[3488, 2046],
		[3368, 1758],
		[1432, 1266],
		[1548, 1260],
		[3618, 1530],
		[3980, 1540],
		[5586, 1524],
	],
	fire: { at: [3726, 2136], columns: 26, rows: 38, logs: true },
	buried: [3810, 2226],
	plants: [
		[0, -222, 0.02],
		[1, 588, 0.22],
		[3, 2226, 0.3],
		[2, 1410, 0.52],
		[4, 2934, 0.02],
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
		left: [284, 3424],
		bloxed: [1248, 3312],
		macroni: [1140, 2784],
		mints: [284, 4192],
		shapens: [1180, 4184],
		ogling: [312, 2256],
		bruhs: [300, 4632],
	},
	planks: [
		[1250, 1806, 9.4, 368],
		[1262, 1948, 9.9, 400],
		[1252, 2090, 10.0, 336],
		[1256, 2230, 10.3, 336],
		[1240, 2376, 11.4, 424],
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
			[1000, 1600],
			[1180, 1550],
			[1240, 1600],
		],
		[
			[430, 3300],
			[300, 3380],
			[124, 3500],
			[92, 3620],
			[240, 3744],
			[480, 3784],
			[680, 3864],
			[732, 3960],
			[660, 4040],
			[440, 4072],
			[320, 4160],
			[300, 4260],
			[430, 4410],
		],
	],
	arch: { x: 602, y: 2738, width: 250, height: 244, foot: 2804 },
	letterTops: {
		points: [
			[320, 1272],
			[500, 1250],
			[680, 1236],
			[850, 1212],
			[1036, 1200],
			[1214, 1172],
		],
		foot: 1500,
	},
	nap: { at: [830, 1476], foot: 1740 },
	reader: { at: [476, 2072], foot: 2152 },
	loungers: [],
	campers: [
		[612, 4532],
		[924, 4524],
		[768, 4592],
	],
	boat: [300, 1000, 1132],
	couriers: [
		[
			[690, 3236],
			[768, 3244],
			[850, 3260],
			[950, 3264],
			[1066, 3244],
			[1180, 3212],
		],
		[
			[524, 3320],
			[430, 3332],
			[364, 3328],
		],
	],
	patrol: [
		[1006, 4004],
		[880, 4044],
		[732, 4016],
		[644, 4064],
	],
	benches: [
		[972, 4080],
		[1388, 4088],
	],
	campRobots: { studio: [580, 4444], lab: [964, 4432] },
	jetpack: [
		[1280, 3680],
		[1000, 3400],
	],
	ladder: { x: 956, bottom: 1484, top: 1244, foot: 1740.4 },
	billboard: { x: 174, y: 1454, width: 70, height: 78, lean: 0.36 },
	billboardTap: { at: [420, 2960], radius: 92 },
	conveyor: [
		[512, 3164],
		[680, 3224],
	],
	windmill: { at: [360, 3684], radius: 72 },
	bookEyes: [
		[184, 1970, 18],
		[344, 1950, 18],
	],
	bookPages: [270, 1910],
	dish: [1336, 3736],
	cursor: [602, 2444],
	chimneys: [[170, 2876]],
	windows: [
		[276, 3184],
		[404, 3188],
		[996, 3804],
		[1200, 3964],
		[1360, 3964],
		[1006, 3920],
	],
	fire: { at: [768, 4464], columns: 26, rows: 40, logs: false },
	buried: [1200, 4340],
	plants: [
		[1, 600, 0.1],
		[0, -88, 0.45],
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
