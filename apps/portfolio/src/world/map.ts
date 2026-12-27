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
	/** Optional scale multiplier (defaults to 1 — keep 1 for unified 2x2 shared pixel grid!). */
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
 * Wide desktop panoramic archipelago (3840 x 1280 picture pixels, horizon at 600).
 * Every architecture & nature sprite stands at exact 1:1 on the shared 2x2 pixel grid
 * across spacious, multi-tiered coastal headlands with strictly horizontal bridges.
 */
export const wideMap: WorldMap = {
	width: 3840,
	height: 1280,
	horizon: 600,
	islands: [
		// 1. Left Automated & Bloxed tech island (west-north)
		{
			style: "meadow",
			cliff: 96,
			blobs: [
				[280, 815, 210, 96],
				[580, 825, 290, 102],
				[900, 818, 290, 102],
				[1215, 815, 200, 88],
			],
			hills: [
				[860, 785, 240, 56],
				[1220, 792, 130, 44],
			],
		},
		// 2. Southwest village & Macroni headland
		{
			style: "meadow",
			cliff: 90,
			blobs: [
				[160, 1140, 260, 150],
				[490, 1152, 310, 146],
				[830, 1106, 275, 132],
				[1065, 1106, 200, 116],
				[1155, 1192, 155, 84],
			],
			hills: [
				[820, 1040, 210, 68],
				[440, 1098, 210, 70],
			],
		},
		// 3. Central BRYANT LE monument, Mints hill, Signpost & Village island
		{
			style: "meadow",
			cliff: 88,
			blobs: [
				[1920, 780, 445, 86],
				[1645, 922, 255, 118],
				[1535, 1038, 145, 84],
				[1935, 986, 325, 142],
				[1785, 1158, 250, 130],
				[2130, 1168, 300, 134],
				[2345, 1118, 175, 106],
			],
			hills: [
				[1920, 766, 370, 54],
				[1585, 932, 170, 62],
			],
		},
		// 4. Shapens science dome island (east-center) — stepped headland overlooking a harbor cove
		{
			style: "meadow",
			cliff: 92,
			blobs: [
				[2565, 922, 215, 92],
				[2755, 940, 200, 94],
				[2720, 1004, 175, 62],
			],
			hills: [[2660, 892, 195, 62]],
		},
		// 4b. Sheltered sandy harbor cove directly behind the Shapens pier
		{
			style: "beach",
			cliff: 0,
			blobs: [[2618, 1086, 68, 26]],
		},
		// 5. Ogling giant-book cliff headland (far east-north)
		{
			style: "meadow",
			cliff: 100,
			blobs: [
				[3110, 742, 215, 68],
				[3300, 748, 150, 58],
			],
			hills: [[3110, 724, 155, 42]],
		},
		// 6. Bruhs tropical beach island (far east-south)
		{
			style: "beach",
			cliff: 0,
			blobs: [
				[3545, 985, 240, 102],
				[3675, 1065, 245, 126],
				[3490, 1105, 215, 102],
				[3735, 1178, 210, 106],
			],
			hills: [[3615, 952, 180, 52]],
		},
	],
	roads: [
		// West factory plaza road
		[
			[280, 854, 22],
			[520, 858, 24],
			[840, 856, 26],
			[1080, 844, 24],
			[1220, 836, 20],
		],
		// Southwest village road leading onto the horizontal wooden bridge
		[
			[190, 1095, 24],
			[450, 1080, 26],
			[680, 1092, 26],
			[940, 1138, 26],
			[1140, 1178, 28],
			[1290, 1178, 26],
		],
		// Central crossroads road from the wooden bridge past Mints, Signpost & Village
		[
			[1575, 1178, 26],
			[1735, 1130, 26],
			[1920, 1142, 30],
			[1920, 1228, 30],
			[2125, 1200, 26],
			[2280, 1188, 24],
		],
		// Scenic path winding past Mints up to the BRYANT LE terrace
		[
			[1735, 1130, 24],
			[1735, 1005, 22],
			[1680, 875, 22],
			[1920, 858, 24],
			[2200, 858, 22],
		],
		// Shapens dome terrace road
		[
			[2420, 995, 22],
			[2560, 984, 24],
			[2710, 978, 22],
		],
	],
	bridges: [
		// Strictly horizontal wooden bridge (angle = 0) linking Southwest & Central islands
		{
			kind: "wood",
			from: [1280, 1178],
			to: [1580, 1178],
			deckHalf: 28,
		},
	],
	props: [
		// ---- Ogling cliff headland
		{ id: "book", sprite: "book", x: 3110, y: 736, landmark: "ogling" },
		{ id: "bush_og", sprite: "bush", x: 3330, y: 752 },
		{ id: "sea_og", sprite: "sea_rock_b", x: 3420, y: 856 },

		// ---- Left Automated & Bloxed tech island
		{ id: "cap_1", sprite: "cap", x: 408, y: 780, landmark: "left" },
		{ id: "cap_2", sprite: "cap", x: 492, y: 780, landmark: "left" },
		{ id: "cap_3", sprite: "cap", x: 576, y: 780, landmark: "left" },
		{ id: "arcade", sprite: "arcade", x: 252, y: 816, landmark: "left" },
		{ id: "shop", sprite: "shop", x: 852, y: 838, landmark: "left" },
		{ id: "cubes", sprite: "cubes", x: 1238, y: 816, landmark: "bloxed" },
		{ id: "pad", sprite: "pad", x: 382, y: 874, landmark: "left" },
		{ id: "crates_l", sprite: "crates", x: 656, y: 852 },
		{ id: "bush_l1", sprite: "bush", x: 146, y: 842 },
		{ id: "sea_l1", sprite: "sea_rock_a", x: 54, y: 742 },

		// ---- Central BRYANT LE monument, Mints, Signpost & Village
		{ id: "letters", sprite: "letters", x: 1920, y: 740 },
		{ id: "wall_c1", sprite: "wall", x: 1620, y: 816 },
		{ id: "wall_c2", sprite: "wall", x: 2220, y: 818 },
		{ id: "flowers_c1", sprite: "flowers", x: 1785, y: 826 },
		{ id: "flowers_c2", sprite: "flowers", x: 2060, y: 828 },
		{ id: "tree_c1", sprite: "tree_pine", x: 1384, y: 998 },
		{ id: "tree_c2", sprite: "tree_oak", x: 2170, y: 890 },
		{ id: "mill", sprite: "mill", x: 1524, y: 1006, landmark: "mints" },
		{ id: "fence_m", sprite: "fence", x: 1412, y: 1024 },
		{ id: "house_b", sprite: "house_b", x: 2204, y: 1028 },
		{ id: "tree_c3", sprite: "tree_oak", x: 2376, y: 1084 },
		{ id: "house_a2", sprite: "house_a", x: 2280, y: 1172 },
		{ id: "fence_c", sprite: "fence", x: 2134, y: 1180 },
		{ id: "firepit_c", sprite: "firepit", x: 2394, y: 1194, foot: 1178 },
		{ id: "post", sprite: "post", x: 1920, y: 1252 },

		// ---- Southwest village & Macroni arch
		{ id: "fence_sw1", sprite: "fence", x: 830, y: 1010 },
		{ id: "arch", sprite: "arch", x: 1094, y: 1088, landmark: "macroni" },
		{ id: "tree_sw1", sprite: "tree_oak", x: 356, y: 1096 },
		{ id: "flowers_sw", sprite: "flowers", x: 644, y: 1146 },
		{ id: "house", sprite: "house_a", x: 520, y: 1174 },
		{ id: "fence_sw2", sprite: "fence", x: 242, y: 1168 },
		{ id: "tree_sw2", sprite: "tree_pine", x: 112, y: 1170 },
		{ id: "bush_sw", sprite: "bush", x: 966, y: 1206 },

		// ---- Shapens dome island & seaside harbor pier
		{ id: "dome", sprite: "dome", x: 2660, y: 944, landmark: "shapens" },
		{ id: "rock_s1", sprite: "rock", x: 2452, y: 964 },
		{ id: "rock_s2", sprite: "rock", x: 2874, y: 978 },
		{ id: "crates_s", sprite: "crates", x: 2534, y: 1036 },
		{ id: "sea_s1", sprite: "sea_rock_c", x: 3090, y: 1074 },
		{ id: "dock", sprite: "dock", x: 2618, y: 1138, foot: 1122 },
		{ id: "boat", sprite: "boat", x: 2838, y: 1160 },

		// ---- Bruhs tropical beach
		{ id: "sea_b1", sprite: "sea_rock_a", x: 3176, y: 1038 },
		{ id: "palm_1", sprite: "palm", x: 3440, y: 966, landmark: "bruhs" },
		{ id: "hut", sprite: "hut", x: 3628, y: 974, landmark: "bruhs" },
		{
			id: "palm_2",
			sprite: "palm",
			x: 3768,
			y: 996,
			flip: true,
			landmark: "bruhs",
		},
		{
			id: "beach",
			sprite: "beach",
			x: 3488,
			y: 1036,
			foot: 960,
			landmark: "bruhs",
		},
		{ id: "rock_b", sprite: "rock", x: 3726, y: 1112 },
		{ id: "bush_b", sprite: "bush", x: 3774, y: 1196 },
	],
};

/**
 * Tall mobile vertical scrolling archipelago (768 x 3240 picture pixels, horizon at 560).
 * Every building and prop uses the exact same 1:1 shared 2x2 pixel-grid sprites as desktop!
 */
export const tallMap: WorldMap = {
	width: 768,
	height: 3240,
	horizon: 560,
	islands: [
		// 1. Top BRYANT LE monument, Ogling book & Signpost headland
		{
			style: "meadow",
			cliff: 86,
			blobs: [
				[384, 830, 315, 134],
				[398, 1020, 295, 148],
				[188, 1235, 185, 118],
				[365, 1280, 175, 120],
				[590, 1280, 200, 170],
				[490, 1425, 195, 102],
			],
			hills: [
				[384, 795, 260, 70],
				[188, 1205, 125, 58],
			],
		},
		// 2. Macroni crossing ledges (west & east riverbanks)
		{
			style: "meadow",
			cliff: 82,
			blobs: [
				[148, 1678, 165, 86],
				[590, 1682, 190, 88],
			],
			hills: [[595, 1666, 125, 44]],
		},
		// 3. Left Automated factory terrace (west)
		{
			style: "meadow",
			cliff: 88,
			blobs: [
				[228, 2204, 236, 134],
				[205, 2355, 190, 110],
			],
			hills: [[220, 2168, 175, 68]],
		},
		// 4. Floating Bloxed cube sky-island (east)
		{
			style: "floating",
			cliff: 76,
			blobs: [[624, 2378, 132, 74]],
			hills: [[624, 2354, 96, 42]],
		},
		// 5. Mints & Shapens peninsula
		{
			style: "meadow",
			cliff: 84,
			blobs: [
				[168, 2796, 198, 138],
				[378, 2844, 195, 120],
				[572, 2826, 212, 138],
			],
			hills: [
				[158, 2764, 135, 64],
				[564, 2786, 165, 68],
			],
		},
		// 6. Bruhs sunny tropical beach (bottom)
		{
			style: "beach",
			cliff: 0,
			blobs: [
				[224, 3115, 250, 112],
				[516, 3124, 252, 108],
				[200, 3202, 235, 76],
			],
			hills: [[388, 3095, 180, 48]],
		},
	],
	roads: [
		// Winding road down from BRYANT LE past Signpost toward Macroni
		[
			[384, 966, 22],
			[456, 1030, 22],
			[462, 1140, 22],
			[432, 1270, 22],
			[448, 1400, 22],
			[455, 1475, 22],
		],
		// West factory plaza road curving onto the horizontal rope bridge
		[
			[236, 2228, 22],
			[218, 2318, 22],
			[276, 2372, 22],
			[346, 2372, 20],
		],
		// Mints to Shapens peninsula road
		[
			[158, 2832, 22],
			[340, 2852, 24],
			[536, 2854, 22],
		],
	],
	bridges: [
		// Strictly horizontal rope bridge (angle = 0) linking Factory terrace to Floating Bloxed island
		{
			kind: "rope",
			from: [340, 2372],
			to: [524, 2372],
			deckHalf: 22,
			sag: 18,
		},
	],
	props: [
		// ---- Stacked BRYANT / LE carved stone monument (exact 1:1 crop from 760x144 atlas)
		{
			id: "letters",
			sprite: "letters",
			x: 384,
			y: 804,
			crop: [0, 548],
		},
		{
			id: "letters2",
			sprite: "letters",
			x: 384,
			y: 936,
			crop: [592, 168],
		},
		{ id: "wall_t1", sprite: "wall", x: 184, y: 924 },
		{ id: "flowers_t1", sprite: "flowers", x: 586, y: 940 },

		// ---- Ogling book & wooden signpost
		{ id: "book", sprite: "book", x: 186, y: 1236, landmark: "ogling" },
		{ id: "fence_t1", sprite: "fence", x: 128, y: 1322 },
		{ id: "post", sprite: "post", x: 602, y: 1476 },

		// ---- Macroni pasta arch & river rocks
		{ id: "sea_t1", sprite: "sea_rock_b", x: 648, y: 1858 },
		{ id: "fence_t3", sprite: "fence", x: 102, y: 1644 },
		{ id: "arch", sprite: "arch", x: 356, y: 1696, landmark: "macroni" },
		{ id: "bush_tm", sprite: "bush", x: 682, y: 1648 },

		// ---- Left Automated factory & floating Bloxed cubes
		{ id: "shop", sprite: "shop", x: 248, y: 2222, landmark: "left" },
		{ id: "crates_t", sprite: "crates", x: 344, y: 2306 },
		{ id: "cubes", sprite: "cubes", x: 624, y: 2368, landmark: "bloxed" },

		// ---- Mints tower & Shapens dome
		{ id: "mill", sprite: "mill", x: 136, y: 2816, landmark: "mints" },
		{ id: "dome", sprite: "dome", x: 548, y: 2852, landmark: "shapens" },
		{ id: "tree_tp1", sprite: "tree_oak", x: 318, y: 2714 },
		{ id: "flowers_tp", sprite: "flowers", x: 256, y: 2756 },
		{ id: "rock_tp1", sprite: "rock", x: 726, y: 2888 },

		// ---- Bruhs sunny beach
		{ id: "firepit_t", sprite: "firepit", x: 336, y: 3102, foot: 3090 },
		{
			id: "palm_t",
			sprite: "palm",
			x: 682,
			y: 3168,
			flip: true,
			landmark: "bruhs",
		},
		{ id: "beach_t", sprite: "beach", x: 562, y: 3164, landmark: "bruhs" },
		{ id: "rock_tb", sprite: "rock", x: 58, y: 3102 },
	],
};

export const worldMaps: Record<Kind, WorldMap> = {
	wide: wideMap,
	tall: tallMap,
};
