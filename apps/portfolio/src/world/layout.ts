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
	width: 7680,
	height: 2560,
	horizon: 1200,
	sun: { x: 3840, radius: 312 },
	depth: { span: 1360, slide: 0.17, bruh: [13, 10], robot: [0.8, 0.22] },
	signs: {
		left: [1660, 1744],
		bloxed: [2480, 1684],
		macroni: [1520, 2128],
		mints: [3048, 2132],
		shapens: [5364, 2070],
		ogling: [6220, 1556],
		bruhs: [7020, 2170],
	},
	planks: [
		[3876, 1682, -3.5, 420],
		[3800, 1838, 3.5, 420],
		[3876, 1984, 0.0, 420],
		[3808, 2126, -5.0, 412],
		[3864, 2270, -2.0, 412],
	],
	walks: [
		// Southwest road across the horizontal wooden bridge and up into the central meadow
		[
			[2280, 2356],
			[2560, 2356],
			[2860, 2356],
			[3160, 2356],
			[3460, 2260],
			[3470, 2030],
			[3360, 1860],
		],
		// Central village courtyard walk
		[
			[4180, 2398],
			[4560, 2376],
		],
		// Macroni hill stroll
		[
			[1760, 2260],
			[1920, 2310],
			[2140, 2350],
		],
		// BRYANT LE monument promenade
		[
			[3280, 1720],
			[3620, 1720],
			[3980, 1720],
			[4360, 1720],
		],
		// Southwest cottage road
		[
			[380, 2190],
			[900, 2160],
			[1360, 2180],
		],
		// Bruhs beach stroll (open sand clear of rocks & chairs)
		[
			[6760, 2120],
			[7000, 2200],
			[7260, 2248],
		],
	],
	arch: { x: 2188, y: 2166, width: 312, height: 320, foot: 2198 },
	letterTops: {
		points: [
			[3164, 1218],
			[3338, 1218],
			[3520, 1218],
			[3700, 1218],
			[3894, 1218],
			[4072, 1218],
			[4292, 1218],
		],
		foot: 1480,
	},
	nap: { at: [4468, 1218], foot: 1480 },
	reader: { at: [5860, 1464], foot: 1472 },
	loungers: [
		[6906, 2006],
		[7044, 1982],
		[7240, 2064],
	],
	campers: [],
	boat: [2760, 3060, 1296],
	couriers: [
		[
			[2300, 1690],
			[2140, 1696],
			[1980, 1692],
			[1860, 1688],
		],
		[
			[1560, 1712],
			[1360, 1718],
			[1220, 1722],
		],
	],
	arcadePlayer: { at: [552, 1676], screen: [512, 1424], lights: [484, 1344] },
	chargingDock: {
		at: [1152, 1648],
		lamps: [
			[816, 1372],
			[984, 1372],
			[1152, 1372],
		],
	},
	patrol: [
		[5520, 1978],
		[5380, 1990],
		[5220, 1988],
	],
	benches: [
		[5568, 1936],
		[5150, 1966],
	],
	jetpack: [
		[5360, 1360],
		[4440, 1220],
	],
	ladder: { x: 4072, bottom: 1320, top: 1226, foot: 1478 },
	billboard: { x: 696, y: 492, width: 142, height: 74, lean: 0.49 },
	billboardTap: { at: [1534, 960], radius: 170 },
	conveyor: [
		[1930, 1554],
		[2140, 1670],
	],
	windmill: { at: [2996, 1676], radius: 56 },
	bookEyes: [
		[6090, 1244, 30],
		[6350, 1244, 30],
	],
	bookPages: [6220, 1170],
	dish: [5614, 1116],
	cursor: [2236, 1926],
	chimneys: [
		[1912, 836],
		[1128, 1924],
		[4648, 1920],
	],
	windows: [
		[908, 2252],
		[1196, 2220],
		[4496, 1988],
		[4428, 2248],
		[4716, 2216],
		[1760, 1536],
		[2060, 1400],
		[4956, 1608],
		[5376, 1696],
		[5604, 1636],
		[7008, 1724],
		[7500, 1704],
	],
	fire: { at: [4788, 2376], columns: 26, rows: 38, logs: false },
	buried: [6940, 2310],
	plants: [
		[0, -60, 0.24],
		[3, 320, 0.34],
		[2, 1640, 0.44],
		[1, 2940, 0.3],
		[1, 3660, 0.24],
	],
	peeks: [960, 2500, 3020],
};

export const tall: Layout = {
	kind: "tall",
	width: 1536,
	height: 6480,
	horizon: 1120,
	sun: { x: 768, radius: 236 },
	depth: { span: 4200, slide: 0.3, bruh: [15, 9], robot: [0.82, 0.24] },
	signs: {
		left: [420, 4616],
		bloxed: [1248, 4812],
		macroni: [1160, 3452],
		mints: [296, 5768],
		shapens: [1036, 5792],
		ogling: [372, 2600],
		bruhs: [480, 6396],
	},
	planks: [
		[1240, 2130, -3.5, 420],
		[1164, 2286, 3.5, 420],
		[1240, 2432, 0.0, 420],
		[1172, 2574, -5.0, 412],
		[1228, 2718, -2.0, 412],
	],
	walks: [
		// Monument promenade past signpost
		[
			[768, 1940],
			[912, 2060],
			[924, 2280],
			[864, 2540],
			[896, 2800],
		],
		// Upper terrace stroll
		[
			[580, 1930],
			[880, 1930],
			[1080, 1960],
		],
		// Mints to Shapens peninsula road
		[
			[316, 5664],
			[680, 5704],
			[1072, 5708],
		],
		// Factory plaza stroll
		[
			[460, 4468],
			[436, 4640],
			[560, 4744],
		],
	],
	arch: { x: 712, y: 3382, width: 312, height: 320, foot: 3414 },
	letterTops: {
		points: [
			[310, 1344],
			[472, 1344],
			[640, 1344],
			[808, 1344],
			[976, 1344],
			[1144, 1344],
		],
		foot: 1608,
	},
	nap: { at: [834, 1608], foot: 1872 },
	reader: { at: [716, 2456], foot: 2480 },
	loungers: [],
	campers: [
		[536, 6232],
		[824, 6216],
		[756, 6284],
	],
	boat: [280, 1080, 1228],
	couriers: [
		// Crossing the strictly horizontal rope bridge between Factory and Bloxed island
		[
			[640, 4744],
			[780, 4744],
			[920, 4744],
			[1050, 4744],
			[1160, 4744],
		],
		[
			[560, 4682],
			[440, 4690],
			[340, 4686],
		],
	],
	patrol: [
		[940, 5696],
		[800, 5706],
		[660, 5688],
		[520, 5708],
	],
	benches: [
		[920, 5722],
		[1306, 5728],
	],
	campRobots: { studio: [478, 6164], lab: [840, 6156] },
	jetpack: [
		[1300, 5180],
		[1000, 4860],
	],
	ladder: { x: 976, bottom: 1608, top: 1354, foot: 1870 },
	billboard: { x: 92, y: 1876, width: 142, height: 74, lean: 0.49 },
	billboardTap: { at: [326, 3728], radius: 130 },
	conveyor: [
		[722, 4322],
		[932, 4438],
	],
	windmill: { at: [220, 5296], radius: 56 },
	bookEyes: [
		[242, 2244, 30],
		[502, 2244, 30],
	],
	bookPages: [372, 2170],
	dish: [1390, 4932],
	cursor: [740, 3150],
	chimneys: [[704, 3604]],
	windows: [
		[552, 4304],
		[852, 4168],
		[732, 5424],
		[1152, 5512],
		[1380, 5452],
	],
	fire: { at: [672, 6192], columns: 26, rows: 40, logs: false },
	buried: [1220, 6132],
	plants: [
		[1, 592, 0.3],
		[0, -148, 0.34],
	],
	peeks: [280],
};

export const layouts: Record<Kind, Layout> = { wide, tall };

export const BOARD_HEIGHT = 42;
const POSTS = 18;

/** A sign's size in picture pixels: room for the icon, the name, and the posts under the board. */
export const signSize = (name: string) => ({
	width: wordWidth(name) + 52,
	height: BOARD_HEIGHT + POSTS,
});
