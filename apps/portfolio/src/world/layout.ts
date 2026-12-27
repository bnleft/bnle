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
		shapens: [5320, 2024],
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
		// Bruhs beach stroll
		[
			[6780, 2040],
			[7020, 2100],
			[7320, 2190],
			[7490, 2230],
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
		[6900, 1986],
		[7040, 1986],
		[7200, 2064],
	],
	campers: [],
	boat: [2860, 4640, 1280],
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
			[1180, 1720],
			[1040, 1722],
		],
	],
	arcadePlayer: { at: [552, 1676], screen: [528, 1418], lights: [452, 1344] },
	chargingDock: {
		at: [1152, 1608],
		lamps: [
			[816, 1372],
			[984, 1372],
			[1152, 1372],
		],
	},
	patrol: [
		[5520, 1966],
		[5380, 1986],
		[5220, 1988],
		[5080, 1974],
	],
	benches: [
		[5560, 1918],
		[5120, 1976],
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
	windmill: { at: [2998, 1676], radius: 68 },
	bookEyes: [
		[6090, 1244, 30],
		[6350, 1244, 30],
	],
	bookPages: [6220, 1170],
	dish: [5592, 1244],
	cursor: [2236, 1926],
	chimneys: [
		[1932, 800],
		[1124, 1928],
		[4644, 1924],
	],
	windows: [
		[1004, 2274],
		[1106, 2266],
		[4410, 2004],
		[4516, 2264],
		[4618, 2258],
		[1828, 1516],
		[2056, 1440],
		[5374, 1744],
		[5606, 1692],
		[7260, 1800],
	],
	fire: { at: [4788, 2376], columns: 26, rows: 38, logs: false },
	buried: [4980, 2456],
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
		bloxed: [1248, 4888],
		macroni: [1160, 3452],
		mints: [296, 5708],
		shapens: [1112, 5752],
		ogling: [372, 2600],
		bruhs: [544, 6348],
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
			[316, 5590],
			[680, 5630],
			[1072, 5636],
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
		[590, 6250],
		[910, 6240],
		[752, 6316],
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
			[560, 4560],
			[440, 4570],
			[340, 4566],
		],
	],
	patrol: [
		[940, 5624],
		[800, 5634],
		[660, 5614],
		[520, 5638],
	],
	benches: [
		[920, 5652],
		[1340, 5652],
	],
	campRobots: { studio: [564, 6164], lab: [960, 6154] },
	jetpack: [
		[1300, 5120],
		[1000, 4800],
	],
	ladder: { x: 976, bottom: 1608, top: 1354, foot: 1870 },
	billboard: { x: 92, y: 1876, width: 142, height: 74, lean: 0.49 },
	billboardTap: { at: [326, 3728], radius: 130 },
	conveyor: [
		[722, 4322],
		[932, 4438],
	],
	windmill: { at: [222, 5232], radius: 68 },
	bookEyes: [
		[242, 2244, 30],
		[502, 2244, 30],
	],
	bookPages: [372, 2170],
	dish: [1372, 4988],
	cursor: [740, 3150],
	chimneys: [[724, 3568]],
	windows: [
		[620, 4284],
		[848, 4208],
		[1156, 5488],
		[1388, 5436],
	],
	fire: { at: [752, 6200], columns: 26, rows: 40, logs: false },
	buried: [1220, 6080],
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
