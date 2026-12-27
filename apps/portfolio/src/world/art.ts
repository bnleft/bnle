import tallObjects from "@/assets/world/tall/objects.json";
import tallPlants from "@/assets/world/tall/plants.json";
import wideObjects from "@/assets/world/wide/objects.json";
import widePlants from "@/assets/world/wide/plants.json";
import { type ProjectId, profiles, projects } from "@/data/links";
import type { Light } from "./clock";
import type { Kind } from "./layout";

const pictures = import.meta.glob<string>(
	"../assets/world/{wide,tall}/{sky,cloud,ground,objects,materials,plants}*.{webp,png}",
	{
		eager: true,
		query: "?url",
		import: "default",
	},
);
const logos = import.meta.glob<string>("../assets/projects/*.svg", {
	eager: true,
	query: "?raw",
	import: "default",
});
const profileLogos = import.meta.glob<string>(
	"../assets/{github,linkedin,x,kaggle,huggingface}.svg",
	{
		eager: true,
		query: "?raw",
		import: "default",
	},
);

/** Firefox won't draw a logo on a canvas unless the file says how big it is, and most of ours don't. */
function svgUrl(source: string | undefined) {
	if (!source) return undefined;
	const tag = source.match(/<svg[^>]*>/)?.[0] ?? "";
	const sized = /\swidth=/.test(tag)
		? source
		: source.replace("<svg", '<svg width="64" height="64"');
	return `data:image/svg+xml,${encodeURIComponent(sized)}`;
}
const logoUrl = (icon: string) =>
	svgUrl(logos[`../assets/projects/${icon}.svg`]);
const profileUrl = (icon: string) =>
	svgUrl(profileLogos[`../assets/${icon}.svg`]);

/** Name, foot line in world units, then place, size and place on the object sheet in picture pixels. */
type ObjectRow = [
	name: string,
	foot: number,
	x: number,
	y: number,
	width: number,
	height: number,
	sheetX: number,
	sheetY: number,
];

export type Lit = Record<Light, HTMLImageElement>;
export type Art = {
	sky: Lit;
	cloud: Lit;
	ground: Lit;
	objects: Lit;
	materials: HTMLImageElement;
	objectNumbers: HTMLImageElement;
	objectTable: ObjectRow[];
	plants: {
		sheet: HTMLImageElement;
		height: number;
		cuts: [x: number, width: number][];
	};
	icons: Record<ProjectId, HTMLImageElement>;
	profileIcons: Record<string, HTMLImageElement>;
};

async function load(url: string | undefined, signal: AbortSignal) {
	if (!url) throw new Error("A picture of the world is missing");
	const image = new Image();
	image.src = url;
	try {
		await image.decode();
	} catch (problem) {
		// Some browsers can show an SVG but not decode it ahead of time.
		if (!image.complete || !image.naturalWidth) throw problem;
	}
	signal.throwIfAborted();
	return image;
}

/** Fetch everything one world needs. Rejects if any of it fails, so the world never starts half drawn. */
export async function loadArt(kind: Kind, signal: AbortSignal): Promise<Art> {
	const picture = (file: string) =>
		load(pictures[`../assets/world/${kind}/${file}`], signal);
	const lit = async (layer: string): Promise<Lit> => {
		const [day, sunset, night] = await Promise.all([
			picture(`${layer}-day.webp`),
			picture(`${layer}-sunset.webp`),
			picture(`${layer}-night.webp`),
		]);
		return { day, sunset, night };
	};
	const [
		sky,
		cloud,
		ground,
		objects,
		materials,
		objectNumbers,
		sheet,
		...loadedIcons
	] = await Promise.all([
		lit("sky"),
		lit("cloud"),
		lit("ground"),
		lit("objects"),
		picture("materials.png"),
		picture("objects.png"),
		picture("plants.webp"),
		...projects.map((project) => load(logoUrl(project.icon), signal)),
		...profiles.map((profile) => load(profileUrl(profile.icon), signal)),
	]);
	const icon = loadedIcons.slice(0, projects.length);
	const profileIcon = loadedIcons.slice(projects.length);
	const plantTable = kind === "wide" ? widePlants : tallPlants;
	return {
		sky,
		cloud,
		ground,
		objects,
		materials,
		objectNumbers,
		objectTable: (kind === "wide" ? wideObjects : tallObjects) as ObjectRow[],
		plants: {
			sheet,
			height: plantTable.height,
			cuts: plantTable.plants as [number, number][],
		},
		icons: Object.fromEntries(
			projects.map((project, i) => [project.id, icon[i]]),
		) as Record<ProjectId, HTMLImageElement>,
		profileIcons: Object.fromEntries(
			profiles.map((profile, i) => [profile.icon, profileIcon[i]]),
		) as Record<string, HTMLImageElement>,
	};
}
