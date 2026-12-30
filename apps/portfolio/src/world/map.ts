import type { ProjectId } from "@/data/links";
import type { SpriteName } from "./art";
import type { Kind } from "./layout";

/** Organic island lobe: center x, center y, x-radius, y-radius in native 1x picture pixels. */
export type Blob = readonly [cx: number, cy: number, rx: number, ry: number];

export type IslandStyle = "meadow" | "beach" | "floating";

export type Island = {
	style: IslandStyle;
	/** Height of sculpted rock cliff face below the island's southern rim (0 for flat beaches). */
	cliff: number;
	/** Smoothly unioned lobes forming the organic landmass silhouette. */
	blobs: readonly Blob[];
	/** Optional elevated hilltop lobes that receive brighter sunlit grass. */
	hills?: readonly Blob[];
};

/** Dirt/cobble path waypoint: x, y, half-width in native 1x picture pixels. */
export type Road = readonly (readonly [
	x: number,
	y: number,
	halfWidth: number,
])[];

export type Bridge = {
	kind: "wood" | "rope";
	from: readonly [x: number, y: number];
	to: readonly [x: number, y: number];
	/** Half-width of the bridge deck in native 1x picture pixels. */
	deckHalf: number;
	/** Vertical sag in the middle (for hanging rope bridges). */
	sag?: number;
};

export type Prop = {
	/** Logical identifier used for landmarks, foot queries, and depth tests. */
	id: string;
	sprite: SpriteName;
	/** Ground-contact center X and foot Y in native 1x picture pixels. */
	x: number;
	y: number;
	/** Optional scale multiplier (defaults to 1 — keep 1 for unified native 1x pixel grid!). */
	scale?: number;
	/** Optional horizontal slice of the sprite (used to split BRYANT / LE on phone). */
	crop?: readonly [sx: number, sw: number];
	/** Optional horizontal flip. */
	flip?: boolean;
	/** Hovering this prop highlights the corresponding project sign. */
	landmark?: ProjectId;
	/** Override sort foot Y (native 1x picture pixels) when needed (e.g. dock in water). */
	foot?: number;
};

export type WorldMap = {
	width: number;
	height: number;
	horizon: number;
	islands: readonly Island[];
	roads: readonly Road[];
	bridges: readonly Bridge[];
	props: readonly Prop[];
};

/**
 * Wide desktop panoramic archipelago (1920 x 640 native 1x art pixels, horizon at 300).
 * Every building, cliff, tile, character, and sign shares ONE exact native pixel grid.
 */
export const wideMap: WorldMap = {
	width: 1920,
	height: 640,
	horizon: 300,
	islands: [
		// 1. Left Automated & Bloxed tech island (west-north)
		{
			style: "meadow",
			cliff: 45,
			blobs: [
				[140, 408, 105, 48],
				[290, 412, 145, 51],
				[450, 409, 145, 51],
				[608, 408, 100, 44],
			],
			hills: [
				[430, 392, 120, 28],
				[610, 396, 65, 22],
			],
		},
		// 2. Southwest village & Macroni headland
		{
			style: "meadow",
			cliff: 45,
			blobs: [
				[80, 570, 130, 75],
				[245, 576, 155, 73],
				[415, 553, 138, 66],
				[532, 553, 100, 58],
				[606, 540, 46, 31], // turf under the east foot of the pasta arch
				[578, 596, 78, 42],
			],
			hills: [
				[410, 520, 105, 34],
				[220, 549, 105, 35],
			],
		},
		// 3. Central BRYANT LE monument, Mints hill, Signpost & Village island
		{
			style: "meadow",
			cliff: 45,
			blobs: [
				[960, 390, 228, 44],
				[822, 461, 128, 59],
				[768, 519, 72, 42],
				[710, 506, 51, 25], // Mints fence and pine
				[968, 493, 162, 71],
				[1064, 433, 62, 42], // eastern end of the promenade
				[892, 579, 125, 65],
				[1065, 584, 150, 67],
				[1172, 559, 88, 53],
			],
			hills: [
				[960, 383, 185, 27],
				[792, 466, 85, 31],
			],
		},
		// 4. Shapens science dome island (east-center)
		{
			style: "meadow",
			cliff: 45,
			blobs: [
				[1282, 461, 108, 46],
				[1378, 470, 100, 47],
				[1360, 502, 88, 31],
			],
			hills: [[1330, 446, 98, 31]],
		},
		// 4b. Sheltered sandy harbor cove directly behind the Shapens pier
		{
			style: "beach",
			cliff: 0,
			blobs: [[1309, 543, 34, 13]],
		},
		// 5. Ogling giant-book cliff headland (far east-north)
		{
			style: "meadow",
			cliff: 45,
			blobs: [
				[1555, 371, 108, 34],
				[1650, 374, 75, 29],
			],
			hills: [[1555, 362, 78, 21]],
		},
		// 6. Bruhs tropical beach island (far east-south)
		{
			style: "beach",
			cliff: 0,
			blobs: [
				[1772, 492, 120, 51],
				[1838, 532, 122, 63],
				[1745, 552, 108, 51],
				[1868, 589, 105, 53],
			],
			hills: [[1808, 476, 90, 26]],
		},
	],
	roads: [
		// West factory plaza road
		[
			[140, 427, 11],
			[260, 429, 12],
			[420, 428, 13],
			[540, 422, 12],
			[610, 418, 10],
		],
		// Southwest village road leading onto the horizontal wooden bridge
		[
			[95, 548, 12],
			[225, 540, 13],
			[340, 546, 13],
			[470, 569, 13],
			[570, 589, 14],
			[645, 589, 13],
		],
		// Central crossroads road from wooden bridge past Mints, Signpost & Village
		[
			[788, 589, 13],
			[868, 565, 13],
			[960, 571, 15],
			[960, 614, 15],
			[1062, 600, 13],
			[1140, 594, 12],
		],
		// Scenic path winding past Mints up to the BRYANT LE terrace
		[
			[868, 565, 12],
			[868, 502, 11],
			[840, 438, 11],
			[960, 429, 12],
			[1100, 429, 11],
		],
		// Shapens dome terrace road
		[
			[1210, 498, 11],
			[1280, 492, 12],
			[1355, 489, 11],
		],
	],
	bridges: [
		// Strictly horizontal wooden bridge (angle = 0) linking Southwest & Central islands
		{
			kind: "wood",
			from: [640, 589],
			to: [790, 589],
			deckHalf: 14,
		},
	],
	props: [
		// ---- Ogling cliff headland
		{ id: "book", sprite: "book", x: 1555, y: 368, landmark: "ogling" },
		{ id: "bush_og", sprite: "bush", x: 1665, y: 376 },

		// ---- Left Automated & Bloxed tech island
		{ id: "cap_1", sprite: "cap", x: 204, y: 390, landmark: "left" },
		{ id: "cap_2", sprite: "cap", x: 246, y: 390, landmark: "left" },
		{ id: "cap_3", sprite: "cap", x: 288, y: 390, landmark: "left" },
		{ id: "arcade", sprite: "arcade", x: 126, y: 408, landmark: "left" },
		{ id: "shop", sprite: "shop", x: 426, y: 419, landmark: "left" },
		{ id: "cubes", sprite: "cubes", x: 619, y: 408, landmark: "bloxed" },
		{ id: "pad", sprite: "pad", x: 191, y: 437, landmark: "left" },
		{ id: "crates_l", sprite: "crates", x: 328, y: 426 },
		{ id: "bush_l1", sprite: "bush", x: 73, y: 421 },
		{ id: "sea_l1", sprite: "sea_rock_a", x: 27, y: 371 },

		// ---- Central BRYANT LE monument, Mints, Signpost & Village
		{ id: "letters", sprite: "letters", x: 960, y: 370 },
		{ id: "wall_c1", sprite: "wall", x: 810, y: 414 },
		{ id: "wall_c2", sprite: "wall", x: 1110, y: 414 },
		{ id: "flowers_c1", sprite: "flowers", x: 892, y: 416 },
		{ id: "flowers_c2", sprite: "flowers", x: 1030, y: 416 },
		{ id: "tree_c1", sprite: "tree_pine", x: 692, y: 499 },
		{ id: "mill", sprite: "mill", x: 762, y: 503, landmark: "mints" },
		{ id: "fence_m", sprite: "fence", x: 706, y: 512 },
		{ id: "house_b", sprite: "house_b", x: 1102, y: 514 },
		{ id: "tree_c3", sprite: "tree_oak", x: 1188, y: 542 },
		{ id: "house_a2", sprite: "house_a", x: 1140, y: 586 },
		{ id: "fence_c", sprite: "fence", x: 1067, y: 590 },
		{ id: "firepit_c", sprite: "firepit", x: 1197, y: 597, foot: 589 },
		{ id: "post", sprite: "post", x: 960, y: 626 },

		// ---- Southwest village & Macroni arch
		{ id: "fence_sw1", sprite: "fence", x: 415, y: 505 },
		{ id: "arch", sprite: "arch", x: 547, y: 544, landmark: "macroni" },
		{ id: "tree_sw1", sprite: "tree_oak", x: 178, y: 548 },
		{ id: "flowers_sw", sprite: "flowers", x: 322, y: 573 },
		{ id: "house", sprite: "house_a", x: 260, y: 587 },
		{ id: "fence_sw2", sprite: "fence", x: 121, y: 584 },
		{ id: "tree_sw2", sprite: "tree_pine", x: 56, y: 585 },
		{ id: "bush_sw", sprite: "bush", x: 483, y: 603 },

		// ---- Shapens dome island & seaside harbor pier
		{ id: "dome", sprite: "dome", x: 1330, y: 472, landmark: "shapens" },
		{ id: "rock_s1", sprite: "rock", x: 1226, y: 482 },
		{ id: "rock_s2", sprite: "rock", x: 1437, y: 489 },
		{ id: "crates_s", sprite: "crates", x: 1267, y: 518 },
		{ id: "sea_s1", sprite: "sea_rock_c", x: 1545, y: 537 },
		{ id: "dock", sprite: "dock", x: 1309, y: 569, foot: 561 },
		{ id: "boat", sprite: "boat", x: 1419, y: 580 },

		// ---- Bruhs tropical beach
		{ id: "sea_b1", sprite: "sea_rock_a", x: 1588, y: 519 },
		{ id: "palm_1", sprite: "palm", x: 1708, y: 470, landmark: "bruhs" },
		{ id: "hut", sprite: "hut", x: 1814, y: 487, landmark: "bruhs" },
		{
			id: "palm_2",
			sprite: "palm",
			x: 1884,
			y: 498,
			flip: true,
			landmark: "bruhs",
		},
		{
			id: "beach",
			sprite: "beach",
			x: 1744,
			y: 518,
			foot: 490,
			landmark: "bruhs",
		},
		{ id: "rock_b", sprite: "rock", x: 1863, y: 556 },
		{ id: "bush_b", sprite: "bush", x: 1887, y: 598 },
	],
};

/**
 * Tall mobile vertical scrolling archipelago (384 x 1620 native 1x art pixels, horizon at 280).
 * Uses the exact same 1:1 native sprites and terrain tiles as desktop.
 */
export const tallMap: WorldMap = {
	width: 384,
	height: 1620,
	horizon: 280,
	islands: [
		// 1. Top BRYANT LE monument, Ogling book & Signpost headland
		{
			style: "meadow",
			cliff: 45,
			blobs: [
				[192, 415, 158, 67],
				[199, 510, 148, 74],
				[94, 618, 92, 59],
				[182, 640, 88, 60],
				[295, 640, 100, 85],
				[245, 712, 98, 51],
			],
			hills: [
				[192, 398, 130, 35],
				[94, 602, 62, 29],
			],
		},
		// 2. Macroni crossing ledges (west & east riverbanks)
		{
			style: "meadow",
			cliff: 45,
			blobs: [
				[74, 839, 82, 43],
				[295, 841, 95, 44],
			],
			hills: [[298, 833, 62, 22]],
		},
		// 3. Left Automated factory terrace (west)
		{
			style: "meadow",
			cliff: 45,
			blobs: [
				[114, 1102, 118, 67],
				[102, 1178, 95, 55],
			],
			hills: [[110, 1084, 88, 34]],
		},
		// 4. Floating Bloxed cube sky-island (east)
		{
			style: "floating",
			cliff: 40,
			blobs: [[312, 1189, 66, 37]],
			hills: [[312, 1177, 48, 21]],
		},
		// 5. Mints & Shapens peninsula
		{
			style: "meadow",
			cliff: 45,
			blobs: [
				[84, 1398, 99, 69],
				[189, 1422, 98, 60],
				[286, 1413, 106, 69],
			],
			hills: [
				[79, 1382, 68, 32],
				[282, 1393, 82, 34],
			],
		},
		// 6. Bruhs sunny tropical beach (bottom)
		{
			style: "beach",
			cliff: 0,
			blobs: [
				[112, 1558, 125, 56],
				[258, 1562, 126, 54],
				[100, 1601, 118, 38],
			],
			hills: [[194, 1548, 90, 24]],
		},
	],
	roads: [
		// Winding road down from BRYANT LE past Signpost toward Macroni
		[
			[192, 483, 11],
			[228, 515, 11],
			[231, 570, 11],
			[216, 635, 11],
			[224, 700, 11],
			[228, 738, 11],
		],
		// West factory plaza road curving onto the horizontal rope bridge
		[
			[118, 1114, 11],
			[109, 1159, 11],
			[138, 1186, 11],
			[173, 1186, 10],
		],
		// Mints to Shapens peninsula road
		[
			[79, 1416, 11],
			[170, 1426, 12],
			[268, 1427, 11],
		],
	],
	bridges: [
		// Strictly horizontal rope bridge (angle = 0) linking Factory terrace to Floating Bloxed island
		{
			kind: "rope",
			from: [170, 1186],
			to: [262, 1186],
			deckHalf: 11,
			sag: 9,
		},
	],
	props: [
		// ---- Stacked BRYANT / LE carved stone monument (exact 1:1 crop from 380x72 atlas)
		{
			id: "letters",
			sprite: "letters",
			x: 192,
			y: 402,
			crop: [0, 274],
		},
		{
			id: "letters2",
			sprite: "letters",
			x: 192,
			y: 468,
			crop: [296, 84],
		},
		{ id: "wall_t1", sprite: "wall", x: 92, y: 462 },
		{ id: "flowers_t1", sprite: "flowers", x: 293, y: 450 },

		// ---- Ogling book & wooden signpost
		{ id: "book", sprite: "book", x: 93, y: 618, landmark: "ogling" },
		{ id: "fence_t1", sprite: "fence", x: 64, y: 661 },
		{ id: "post", sprite: "post", x: 301, y: 738 },

		// ---- Macroni pasta arch & river rocks
		{ id: "sea_t1", sprite: "sea_rock_b", x: 324, y: 929 },
		{ id: "fence_t3", sprite: "fence", x: 51, y: 822 },
		{ id: "arch", sprite: "arch", x: 178, y: 848, landmark: "macroni" },
		{ id: "bush_tm", sprite: "bush", x: 341, y: 824 },

		// ---- Left Automated factory & floating Bloxed cubes
		{ id: "shop", sprite: "shop", x: 124, y: 1111, landmark: "left" },
		{ id: "crates_t", sprite: "crates", x: 172, y: 1153 },
		{ id: "cubes", sprite: "cubes", x: 312, y: 1184, landmark: "bloxed" },

		// ---- Mints tower & Shapens dome
		{ id: "mill", sprite: "mill", x: 68, y: 1408, landmark: "mints" },
		{ id: "dome", sprite: "dome", x: 274, y: 1426, landmark: "shapens" },
		{ id: "tree_tp1", sprite: "tree_oak", x: 159, y: 1357 },
		{ id: "flowers_tp", sprite: "flowers", x: 128, y: 1378 },
		{ id: "rock_tp1", sprite: "rock", x: 363, y: 1444 },

		// ---- Bruhs sunny beach
		{ id: "firepit_t", sprite: "firepit", x: 168, y: 1551, foot: 1545 },
		{
			id: "palm_t",
			sprite: "palm",
			x: 341,
			y: 1584,
			flip: true,
			landmark: "bruhs",
		},
		{ id: "beach_t", sprite: "beach", x: 281, y: 1582, landmark: "bruhs" },
		{ id: "rock_tb", sprite: "rock", x: 29, y: 1551 },
	],
};

export const worldMaps: Record<Kind, WorldMap> = {
	wide: wideMap,
	tall: tallMap,
};
