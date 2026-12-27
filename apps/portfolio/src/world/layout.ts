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
	width: 2976,
	height: 1134,
	horizon: 568,
	sun: { x: 1488, radius: 138 },
	depth: { span: 566, slide: 0.17, bruh: [7, 6.5], robot: [0.88, 0.3] },
	signs: {
		left: [687, 786],
		bloxed: [954, 756],
		macroni: [714, 912],
		mints: [1258, 966],
		shapens: [2036, 904],
		ogling: [2361, 660],
		bruhs: [2708, 956],
	},
	planks: [
		[1486, 777, -5.7, 148],
		[1494, 843, -5.1, 178],
		[1485, 909, -3.0, 132],
		[1483, 972, 1.3, 158],
		[1484, 1041, 5.2, 218],
	],
	walks: [
		[
			[900, 1083],
			[1041, 1071],
			[1140, 1059],
			[1236, 1044],
			[1308, 1002],
			[1366, 956],
			[1368, 918],
			[1329, 873],
		],
		[
			[1600, 1060],
			[1740, 1060],
		],
		[
			[789, 975],
			[780, 1002],
			[768, 1035],
			[802, 1107],
		],
		[
			[1200, 777],
			[1320, 786],
			[1530, 788],
			[1660, 788],
			[1725, 765],
		],
		[
			[180, 960],
			[390, 942],
			[495, 950],
			[570, 939],
		],
		[
			[2550, 906],
			[2640, 933],
			[2775, 960],
			[2902, 975],
		],
	],
	arch: { x: 994, y: 918, width: 159, height: 162, foot: 954 },
	letterTops: {
		points: [
			[1188, 605],
			[1261, 605],
			[1332, 605],
			[1402, 605],
			[1478, 605],
			[1569, 605],
			[1680, 605],
		],
		foot: 723,
	},
	nap: { at: [1753, 605], foot: 723 },
	reader: { at: [2186, 608], foot: 641 },
	loungers: [
		[2607, 840],
		[2682, 840],
		[2780, 882],
	],
	campers: [],
	boat: [1125, 1800, 603],
	couriers: [
		[
			[900, 708],
			[849, 729],
			[798, 714],
			[762, 699],
		],
		[
			[642, 705],
			[597, 702],
			[567, 720],
			[576, 750],
		],
	],
	arcadePlayer: { at: [318, 744], screen: [294, 567], lights: [276, 495] },
	chargingDock: {
		at: [504, 678],
		lamps: [
			[405, 600],
			[456, 600],
			[507, 600],
		],
	},
	patrol: [
		[1851, 828],
		[1800, 861],
		[1710, 903],
		[1602, 918],
	],
	benches: [
		[1959, 840],
		[1932, 966],
	],
	jetpack: [
		[1995, 630],
		[1695, 558],
	],
	ladder: { x: 1623, bottom: 642, top: 610, foot: 722 },
	billboard: { x: 321, y: 192, width: 59, height: 62, lean: 0 },
	billboardTap: { at: [700, 446], radius: 78 },
	conveyor: [
		[816, 624],
		[885, 651],
	],
	windmill: { at: [1277, 788], radius: 31 },
	bookEyes: [
		[2247, 518, 12],
		[2334, 537, 12],
	],
	bookPages: [2277, 503],
	dish: [1984, 636],
	cursor: [1041, 858],
	chimneys: [
		[801, 438],
		[597, 897],
		[1734, 939],
	],
	windows: [
		[582, 999],
		[612, 996],
		[666, 960],
		[1665, 993],
		[1719, 1029],
		[1744, 1023],
		[1684, 879],
		[716, 633],
		[774, 630],
		[1809, 765],
		[1990, 770],
		[2793, 762],
	],
	fire: { at: [1863, 1068], columns: 13, rows: 19, logs: true },
	buried: [1905, 1113],
	plants: [
		[0, -111, 0.02],
		[1, 294, 0.22],
		[3, 1113, 0.3],
		[2, 705, 0.52],
		[4, 1467, 0.02],
	],
	peeks: [393, 975, 1113],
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
		bloxed: [624, 1656],
		macroni: [570, 1392],
		mints: [142, 2096],
		shapens: [590, 2092],
		ogling: [156, 1128],
		bruhs: [150, 2316],
	},
	planks: [
		[625, 903, 9.4, 184],
		[631, 974, 9.9, 200],
		[626, 1045, 10.0, 168],
		[628, 1115, 10.3, 168],
		[620, 1188, 11.4, 212],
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
	ladder: { x: 478, bottom: 742, top: 622, foot: 870.2 },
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
