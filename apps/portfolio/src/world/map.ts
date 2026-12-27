import type { ProjectId } from "@/data/links";
import type { SpriteName } from "./art";
import type { Kind } from "./layout";

/** Organic island lobe: center x, center y, x-radius, y-radius in picture pixels. */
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

/** Dirt/cobble path waypoint: x, y, half-width in picture pixels. */
export type Road = readonly (readonly [
	x: number,
	y: number,
	halfWidth: number,
])[];

export type Bridge = {
	kind: "wood" | "rope";
	from: readonly [x: number, y: number];
	to: readonly [x: number, y: number];
	/** Half-width of the bridge deck in picture pixels. */
	deckHalf: number;
	/** Vertical sag in the middle (for hanging rope bridges). */
	sag?: number;
};

export type Prop = {
	/** Logical identifier used for landmarks, foot queries, and depth tests. */
	id: string;
	sprite: SpriteName;
	/** Ground-contact center X and foot Y in picture pixels. */
	x: number;
	y: number;
	/** Optional scale multiplier (defaults to 1). */
	scale?: number;
	/** Optional horizontal slice of the sprite (used to split BRYANT / LE on phone). */
	crop?: readonly [sx: number, sw: number];
	/** Optional horizontal flip. */
	flip?: boolean;
	/** Hovering this prop highlights the corresponding project sign. */
	landmark?: ProjectId;
	/** Override sort foot Y (picture pixels) when needed (e.g. dock in water). */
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
 * Wide desktop panoramic archipelago (2976 x 1134 picture pixels, horizon at 567).
 * Built declaratively from modular islands, bridges, roads, and atlas sprites.
 */
export const wideMap: WorldMap = {
	width: 2976,
	height: 1134,
	horizon: 567,
	islands: [
		// 1. Left Automated & Bloxed tech island (west)
		{
			style: "meadow",
			cliff: 78,
			blobs: [
				[295, 705, 190, 82],
				[520, 712, 235, 86],
				[765, 706, 225, 84],
				[985, 708, 138, 72],
			],
			hills: [
				[740, 678, 190, 48],
				[990, 686, 95, 38],
			],
		},
		// 2. Southwest village & Macroni headland
		{
			style: "meadow",
			cliff: 72,
			blobs: [
				[150, 1020, 225, 135],
				[430, 1030, 260, 132],
				[695, 985, 225, 118],
				[865, 985, 165, 108],
				[960, 1085, 145, 76],
			],
			hills: [
				[660, 930, 165, 58],
				[360, 980, 175, 62],
			],
		},
		// 3. Central BRYANT LE monument, Mints hill & Crossroads island
		{
			style: "meadow",
			cliff: 70,
			blobs: [
				[1488, 725, 345, 72],
				[1295, 835, 215, 96],
				[1140, 935, 125, 75],
				[1505, 885, 255, 118],
				[1370, 1035, 210, 116],
				[1635, 1045, 225, 118],
				[1800, 995, 130, 92],
			],
			hills: [
				[1488, 712, 290, 44],
				[1265, 845, 135, 52],
			],
		},
		// 4. Shapens science dome island (east-center) — stepped peninsula with a sheltered harbor cove on the south
		{
			style: "meadow",
			cliff: 72,
			blobs: [
				[1945, 815, 170, 76],
				[2095, 828, 155, 78],
				[2070, 882, 130, 50],
			],
			hills: [[2015, 788, 150, 50]],
		},
		// 4b. Tiny sheltered sandy cove landing right behind the Shapens wooden harbor pier
		{
			style: "beach",
			cliff: 0,
			blobs: [[1976, 956, 54, 22]],
		},
		// 5. Ogling giant-book cliff headland (far east-north)
		{
			style: "meadow",
			cliff: 82,
			blobs: [
				[2325, 650, 165, 54],
				[2480, 652, 120, 48],
			],
			hills: [[2330, 636, 120, 32]],
		},
		// 6. Bruhs tropical beach island (far east-south)
		{
			style: "beach",
			cliff: 0,
			blobs: [
				[2745, 845, 215, 96],
				[2850, 925, 200, 115],
				[2680, 960, 195, 92],
				[2890, 1045, 165, 95],
			],
			hills: [[2795, 815, 150, 45]],
		},
	],
	roads: [
		// West factory plaza path
		[
			[290, 742, 18],
			[455, 744, 20],
			[650, 738, 22],
			[845, 732, 20],
			[970, 728, 16],
		],
		// Southwest village road leading onto the wooden bridge
		[
			[170, 975, 20],
			[380, 960, 22],
			[560, 968, 22],
			[740, 1020, 22],
			[880, 1085, 24],
			[1025, 1076, 22],
		],
		// Central crossroads road from wooden bridge past Mints, Signpost, and Village cottages
		[
			[1235, 1022, 22],
			[1360, 978, 22],
			[1485, 995, 26],
			[1485, 1088, 26],
			[1635, 1068, 22],
			[1755, 1055, 20],
		],
		// Path up past Mints toward BRYANT LE terrace
		[
			[1360, 978, 20],
			[1365, 880, 18],
			[1315, 792, 18],
			[1488, 780, 20],
			[1695, 780, 18],
		],
		// Shapens dome terrace path
		[
			[1830, 880, 18],
			[1935, 868, 20],
			[2050, 862, 18],
		],
	],
	bridges: [
		// Wooden bridge linking Southwest village and Central crossroads
		{
			kind: "wood",
			from: [1028, 1068],
			to: [1244, 1030],
			deckHalf: 24,
		},
	],
	props: [
		// ---- Ogling cliff island
		{ id: "book", sprite: "book", x: 2305, y: 636, landmark: "ogling" },
		{ id: "bush_og", sprite: "bush", x: 2495, y: 652, scale: 0.85 },
		{ id: "sea_og", sprite: "sea_rock_b", x: 2568, y: 744, scale: 0.88 },

		// ---- Left Automated & Bloxed island
		{
			id: "cap_1",
			sprite: "cap",
			x: 405,
			y: 684,
			scale: 0.86,
			landmark: "left",
		},
		{
			id: "cap_2",
			sprite: "cap",
			x: 465,
			y: 684,
			scale: 0.86,
			landmark: "left",
		},
		{
			id: "cap_3",
			sprite: "cap",
			x: 525,
			y: 684,
			scale: 0.86,
			landmark: "left",
		},
		{ id: "arcade", sprite: "arcade", x: 268, y: 716, landmark: "left" },
		{ id: "shop", sprite: "shop", x: 742, y: 718, landmark: "left" },
		{
			id: "cubes",
			sprite: "cubes",
			x: 1036,
			y: 702,
			scale: 0.9,
			landmark: "bloxed",
		},
		{ id: "pad", sprite: "pad", x: 424, y: 760, landmark: "left" },
		{ id: "crates_l", sprite: "crates", x: 562, y: 742, scale: 0.72 },
		{ id: "bush_l1", sprite: "bush", x: 185, y: 734, scale: 0.78 },
		{ id: "sea_l1", sprite: "sea_rock_a", x: 122, y: 842, scale: 0.85 },

		// ---- Central monument, Mints, Signpost & Village
		{ id: "letters", sprite: "letters", x: 1488, y: 692 },
		{ id: "wall_c1", sprite: "wall", x: 1272, y: 748, scale: 0.72 },
		{ id: "wall_c2", sprite: "wall", x: 1692, y: 752, scale: 0.72 },
		{ id: "flowers_c1", sprite: "flowers", x: 1384, y: 756, scale: 0.78 },
		{ id: "flowers_c2", sprite: "flowers", x: 1598, y: 760, scale: 0.78 },
		{ id: "tree_c1", sprite: "tree_pine", x: 1126, y: 896, scale: 0.78 },
		{ id: "tree_c2", sprite: "tree_oak", x: 1715, y: 816, scale: 0.85 },
		{ id: "mill", sprite: "mill", x: 1236, y: 908, landmark: "mints" },
		{ id: "fence_m", sprite: "fence", x: 1146, y: 916, scale: 0.85 },
		{ id: "house_b", sprite: "house_b", x: 1690, y: 924, scale: 0.88 },
		{ id: "tree_c3", sprite: "tree_oak", x: 1795, y: 968, scale: 0.9 },
		{ id: "house_a2", sprite: "house_a", x: 1732, y: 1038, scale: 0.92 },
		{ id: "fence_c", sprite: "fence", x: 1626, y: 1044, scale: 0.85 },
		{
			id: "firepit_c",
			sprite: "firepit",
			x: 1812,
			y: 1052,
			scale: 0.78,
			foot: 1036,
		},
		{ id: "post", sprite: "post", x: 1488, y: 1121, scale: 1.05 },

		// ---- Southwest village & Macroni arch
		{ id: "fence_sw1", sprite: "fence", x: 715, y: 904, scale: 0.9 },
		{
			id: "arch",
			sprite: "arch",
			x: 924,
			y: 974,
			landmark: "macroni",
		},
		{ id: "tree_sw1", sprite: "tree_oak", x: 342, y: 974, scale: 0.96 },
		{ id: "flowers_sw", sprite: "flowers", x: 590, y: 996, scale: 0.82 },
		{ id: "house", sprite: "house_a", x: 472, y: 1044 },
		{ id: "fence_sw2", sprite: "fence", x: 230, y: 1036, scale: 0.95 },
		{ id: "tree_sw2", sprite: "tree_pine", x: 118, y: 1042, scale: 1.05 },
		{ id: "bush_sw", sprite: "bush", x: 790, y: 1072, scale: 0.95 },

		// ---- Shapens dome island & seaside harbor pier
		{ id: "dome", sprite: "dome", x: 2012, y: 826, landmark: "shapens" },
		{ id: "rock_s1", sprite: "rock", x: 1848, y: 842, scale: 0.78 },
		{ id: "rock_s2", sprite: "rock", x: 2178, y: 855, scale: 0.72 },
		{ id: "crates_s", sprite: "crates", x: 1916, y: 904, scale: 0.74 },
		{ id: "sea_s1", sprite: "sea_rock_c", x: 2348, y: 948, scale: 0.85 },
		{ id: "dock", sprite: "dock", x: 1978, y: 1004, scale: 0.98, foot: 990 },
		{ id: "boat", sprite: "boat", x: 2144, y: 1024, scale: 0.92 },

		// ---- Bruhs tropical beach
		{ id: "sea_b1", sprite: "sea_rock_a", x: 2528, y: 928, scale: 0.82 },
		{
			id: "palm_1",
			sprite: "palm",
			x: 2635,
			y: 816,
			scale: 0.92,
			landmark: "bruhs",
		},
		{ id: "hut", sprite: "hut", x: 2806, y: 834, landmark: "bruhs" },
		{
			id: "palm_2",
			sprite: "palm",
			x: 2912,
			y: 862,
			scale: 0.98,
			flip: true,
			landmark: "bruhs",
		},
		{
			id: "beach",
			sprite: "beach",
			x: 2688,
			y: 874,
			scale: 0.92,
			landmark: "bruhs",
		},
		{ id: "rock_b", sprite: "rock", x: 2882, y: 960, scale: 0.82 },
		{ id: "bush_b", sprite: "bush", x: 2925, y: 1042, scale: 0.92 },
	],
};

/**
 * Tall mobile vertical scrolling archipelago (756 x 2388 picture pixels, horizon at 514).
 * Uses the exact same shared atlas sprites and declarative terrain baker!
 */
export const tallMap: WorldMap = {
	width: 756,
	height: 2388,
	horizon: 514,
	islands: [
		// 1. Top BRYANT LE monument, Ogling book & Signpost island
		{
			style: "meadow",
			cliff: 68,
			blobs: [
				[378, 760, 290, 118],
				[395, 920, 265, 130],
				[185, 1070, 165, 95],
				[340, 1110, 155, 105],
				[575, 1105, 185, 145],
				[460, 1215, 165, 86],
			],
			hills: [
				[378, 725, 240, 62],
				[185, 1045, 110, 48],
			],
		},
		// 2. Macroni crossing ledges (west & east banks of the turquoise river)
		{
			style: "meadow",
			cliff: 64,
			blobs: [
				[155, 1365, 155, 72],
				[575, 1365, 175, 76],
			],
			hills: [[580, 1350, 115, 38]],
		},
		// 3. Left Automated factory terrace (west)
		{
			style: "meadow",
			cliff: 70,
			blobs: [
				[185, 1670, 195, 115],
				[145, 1830, 145, 95],
			],
			hills: [[175, 1635, 145, 58]],
		},
		// 4. Floating Bloxed cube sky-island (east)
		{
			style: "floating",
			cliff: 62,
			blobs: [[622, 1625, 116, 62]],
			hills: [[622, 1605, 84, 34]],
		},
		// 5. Mints & Shapens peninsula
		{
			style: "meadow",
			cliff: 66,
			blobs: [
				[185, 1995, 195, 125],
				[390, 2035, 175, 105],
				[585, 2015, 185, 118],
			],
			hills: [
				[175, 1965, 135, 58],
				[585, 1975, 135, 58],
			],
		},
		// 6. Bruhs sunny tropical beach (bottom)
		{
			style: "beach",
			cliff: 0,
			blobs: [
				[220, 2245, 240, 105],
				[480, 2255, 235, 98],
				[180, 2335, 215, 72],
			],
			hills: [[380, 2225, 165, 42]],
		},
	],
	roads: [
		// Winding road down from BRYANT LE past Signpost toward Macroni
		[
			[385, 875, 20],
			[475, 915, 20],
			[495, 985, 20],
			[455, 1075, 20],
			[495, 1175, 20],
			[460, 1260, 20],
		],
		// West factory path down to Mints & beach
		[
			[220, 1665, 20],
			[150, 1735, 20],
			[120, 1870, 20],
			[230, 1945, 20],
			[360, 1995, 22],
			[280, 2085, 20],
			[175, 2160, 20],
		],
		// Shapens dome path
		[
			[360, 1995, 20],
			[490, 2025, 20],
			[595, 2025, 20],
		],
	],
	bridges: [
		// Hanging rope bridge linking Left Automated factory to Floating Bloxed island
		{
			kind: "rope",
			from: [358, 1624],
			to: [544, 1612],
			deckHalf: 20,
			sag: 18,
		},
	],
	props: [
		// ---- Stacked BRYANT / LE carved stone monument
		{
			id: "letters",
			sprite: "letters",
			x: 378,
			y: 744,
			scale: 1.05,
			crop: [0, 444],
		},
		{
			id: "letters2",
			sprite: "letters",
			x: 378,
			y: 856,
			scale: 1.05,
			crop: [466, 154],
		},
		{ id: "wall_t1", sprite: "wall", x: 220, y: 832, scale: 0.65 },
		{ id: "flowers_t1", sprite: "flowers", x: 545, y: 855, scale: 0.7 },

		// ---- Ogling book & wooden signpost
		{
			id: "book",
			sprite: "book",
			x: 182,
			y: 1058,
			scale: 0.78,
			landmark: "ogling",
		},
		{ id: "fence_t1", sprite: "fence", x: 342, y: 1038, scale: 0.76 },
		{ id: "fence_t2", sprite: "fence", x: 356, y: 1146, scale: 0.72 },
		{ id: "post", sprite: "post", x: 604, y: 1272, scale: 1.15 },

		// ---- Macroni pasta arch & river rocks
		{ id: "sea_t1", sprite: "sea_rock_b", x: 405, y: 1474, scale: 0.72 },
		{ id: "fence_t3", sprite: "fence", x: 106, y: 1326, scale: 0.72 },
		{
			id: "arch",
			sprite: "arch",
			x: 348,
			y: 1384,
			scale: 0.96,
			landmark: "macroni",
		},
		{ id: "bush_tm", sprite: "bush", x: 668, y: 1330, scale: 0.85 },

		// ---- Left Automated factory & floating Bloxed cubes
		{
			id: "shop",
			sprite: "shop",
			x: 174,
			y: 1680,
			scale: 0.78,
			landmark: "left",
		},
		{ id: "crates_t", sprite: "crates", x: 325, y: 1712, scale: 0.62 },
		{
			id: "cubes",
			sprite: "cubes",
			x: 622,
			y: 1618,
			scale: 0.72,
			landmark: "bloxed",
		},

		// ---- Mints tower & Shapens dome
		{
			id: "mill",
			sprite: "mill",
			x: 158,
			y: 2018,
			scale: 0.98,
			landmark: "mints",
		},
		{
			id: "dome",
			sprite: "dome",
			x: 575,
			y: 2012,
			scale: 0.82,
			landmark: "shapens",
		},
		{ id: "tree_tp1", sprite: "tree_oak", x: 365, y: 1922, scale: 0.72 },
		{ id: "flowers_tp", sprite: "flowers", x: 315, y: 2032, scale: 0.72 },
		{ id: "rock_tp1", sprite: "rock", x: 688, y: 2048, scale: 0.65 },

		// ---- Bruhs sunny beach
		{
			id: "firepit_t",
			sprite: "firepit",
			x: 384,
			y: 2236,
			scale: 0.76,
			foot: 2224,
		},
		{
			id: "palm_t",
			sprite: "palm",
			x: 658,
			y: 2260,
			scale: 0.86,
			flip: true,
			landmark: "bruhs",
		},
		{
			id: "beach_t",
			sprite: "beach",
			x: 520,
			y: 2282,
			scale: 0.74,
			landmark: "bruhs",
		},
		{ id: "rock_tb", sprite: "rock", x: 60, y: 2236, scale: 0.72 },
	],
};

export const worldMaps: Record<Kind, WorldMap> = {
	wide: wideMap,
	tall: tallMap,
};
