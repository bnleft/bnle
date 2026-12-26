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
	/** The Shapens robot polishing the letters: x, bottom and top of the ladder. */
	ladder: readonly [x: number, bottom: number, top: number];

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
	width: 1984,
	height: 756,
	horizon: 378,
	sun: { x: 992, radius: 92 },
	depth: { span: 378, slide: 0.17, bruh: [6.5, 8], robot: [0.84, 0.58] },
	signs: {
		left: [444, 524],
		bloxed: [660, 514],
		macroni: [470, 608],
		mints: [786, 644],
		shapens: [1366, 594],
		ogling: [1668, 456],
		bruhs: [1776, 642],
	},
	planks: [
		[992, 517, -4, 102],
		[994, 562, -3, 122],
		[991, 604, 0, 90],
		[989, 647, 1, 107],
		[989, 694, 4, 151],
	],
	walks: [
		[
			[820, 690],
			[872, 668],
			[902, 640],
			[906, 612],
			[886, 582],
		],
		[
			[1078, 736],
			[1080, 738],
			[1170, 742],
		],
		[
			[526, 650],
			[520, 668],
			[512, 690],
			[535, 738],
		],
		[
			[800, 514],
			[880, 524],
			[1020, 522],
			[1150, 510],
		],
		[
			[180, 640],
			[260, 628],
			[330, 640],
			[380, 626],
		],
		[
			[1700, 604],
			[1760, 622],
			[1850, 640],
			[1935, 650],
		],
	],
	arch: { x: 663, y: 612, width: 106, height: 108, foot: 636 },
	letterTops: {
		points: [
			[827, 414],
			[869, 414],
			[910, 414],
			[950, 414],
			[994, 414],
			[1046, 414],
			[1110, 414],
			[1152, 414],
		],
		foot: 482,
	},
	nap: { at: [1152, 414], foot: 482 },
	reader: { at: [1466, 410], foot: 428 },
	loungers: [
		[1738, 560],
		[1788, 560],
		[1853, 588],
	],
	campers: [],
	boat: [750, 1200, 402],
	couriers: [
		[
			[600, 472],
			[566, 486],
			[532, 476],
			[508, 466],
		],
		[
			[428, 470],
			[398, 468],
			[378, 480],
			[384, 500],
		],
	],
	arcadePlayer: { at: [212, 496], screen: [196, 378], lights: [184, 330] },
	chargingDock: {
		at: [336, 452],
		lamps: [
			[270, 400],
			[304, 400],
			[338, 400],
		],
	},
	patrol: [
		[1234, 552],
		[1200, 574],
		[1140, 602],
		[1068, 612],
	],
	benches: [
		[1306, 560],
		[1186, 556],
	],
	jetpack: [
		[1330, 420],
		[1130, 372],
	],
	ladder: [953, 478, 424],
	billboard: { x: 214, y: 128, width: 39, height: 41, lean: 0 },
	billboardTap: { at: [467, 297], radius: 52 },
	conveyor: [
		[544, 416],
		[590, 434],
	],
	windmill: { at: [863, 488], radius: 21 },
	bookEyes: [
		[1522, 345, 8],
		[1580, 358, 8],
	],
	bookPages: [1542, 335],
	dish: [1323, 424],
	cursor: [694, 572],
	chimneys: [
		[534, 292],
		[398, 598],
		[1156, 626],
	],
	windows: [
		[388, 666],
		[408, 664],
		[444, 640],
		[1110, 662],
		[1146, 686],
		[1163, 682],
		[1123, 586],
		[477, 422],
		[516, 420],
		[1206, 510],
		[1327, 513],
		[1862, 508],
	],
	fire: { at: [1242, 712], columns: 9, rows: 13, logs: true },
	buried: [1270, 742],
	plants: [
		[0, -74, 0.02],
		[1, 196, 0.22],
		[3, 742, 0.3],
		[2, 470, 0.52],
		[4, 978, 0.02],
	],
	peeks: [262, 650, 742],
};

export const tall: Layout = {
	kind: "tall",
	width: 756,
	height: 2388,
	horizon: 514,
	sun: { x: 378, radius: 112 },
	depth: { span: 1500, slide: 0.3, bruh: [8.6, 5], robot: [0.92, 0.34] },
	signs: {
		left: [142, 1712],
		bloxed: [642, 1668],
		macroni: [570, 1392],
		mints: [142, 2096],
		shapens: [590, 2092],
		ogling: [156, 1128],
		bruhs: [150, 2316],
	},
	planks: [
		[620, 903, 2, 183],
		[632, 971, 3, 202],
		[623, 1042, 2, 171],
		[632, 1113, 4, 171],
		[620, 1186, 5, 220],
	],
	walks: [
		[
			[385, 878],
			[470, 905],
			[498, 938],
			[445, 985],
			[490, 1030],
		],
		[
			[496, 1130],
			[466, 1185],
			[496, 1262],
			[430, 1292],
		],
		[
			[500, 800],
			[590, 775],
			[620, 800],
		],
		[
			[215, 1650],
			[150, 1690],
			[62, 1750],
			[46, 1810],
			[120, 1872],
			[240, 1892],
			[340, 1932],
			[366, 1980],
			[330, 2020],
			[220, 2036],
			[160, 2080],
			[150, 2130],
			[215, 2205],
		],
	],
	arch: { x: 301, y: 1369, width: 125, height: 122, foot: 1402 },
	letterTops: {
		points: [
			[160, 636],
			[250, 625],
			[340, 618],
			[425, 606],
			[518, 600],
			[607, 586],
		],
		foot: 750,
	},
	nap: { at: [415, 738], foot: 870 },
	reader: { at: [238, 1036], foot: 1076 },
	loungers: [],
	campers: [
		[306, 2266],
		[462, 2262],
		[384, 2296],
	],
	boat: [150, 500, 566],
	couriers: [
		[
			[345, 1622],
			[384, 1622],
			[425, 1636],
			[475, 1642],
			[535, 1630],
			[590, 1612],
		],
		[
			[262, 1660],
			[215, 1666],
			[182, 1664],
		],
	],
	patrol: [
		[503, 2002],
		[440, 2022],
		[366, 2008],
		[322, 2032],
	],
	benches: [
		[486, 2040],
		[694, 2044],
	],
	campRobots: { studio: [290, 2222], lab: [482, 2216] },
	jetpack: [
		[640, 1840],
		[500, 1700],
	],
	ladder: [478, 742, 622],
	billboard: { x: 87, y: 727, width: 35, height: 39, lean: 0.36 },
	billboardTap: { at: [210, 1480], radius: 46 },
	conveyor: [
		[256, 1582],
		[340, 1612],
	],
	windmill: { at: [180, 1842], radius: 36 },
	bookEyes: [
		[92, 985, 9],
		[172, 975, 9],
	],
	bookPages: [135, 955],
	dish: [668, 1868],
	cursor: [301, 1222],
	chimneys: [[85, 1438]],
	windows: [
		[138, 1592],
		[202, 1594],
		[498, 1902],
		[600, 1982],
		[680, 1982],
		[503, 1960],
	],
	fire: { at: [384, 2232], columns: 13, rows: 20, logs: false },
	buried: [600, 2170],
	plants: [
		[1, 300, 0.1],
		[0, -44, 0.45],
	],
	peeks: [130],
};

export const layouts: Record<Kind, Layout> = { wide, tall };

export const BOARD_HEIGHT = 21;
const POSTS = 9;

/** A sign's size in picture pixels: room for the icon, the name, and the posts under the board. */
export const signSize = (name: string) => ({
	width: wordWidth(name) + 28,
	height: BOARD_HEIGHT + POSTS,
});
