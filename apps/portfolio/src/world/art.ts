import atlasMeta from "@/assets/world/atlas.json";
import atlasUrl from "@/assets/world/atlas.webp?url";
import { type ProjectId, projects } from "@/data/links";
import type { Kind } from "./layout";

const logos = import.meta.glob<string>("../assets/projects/*.svg", {
	eager: true,
	query: "?raw",
	import: "default",
});

/** Firefox won't draw a logo on a canvas unless the file says how big it is, and most of ours don't. */
function logoUrl(icon: string) {
	const source = logos[`../assets/projects/${icon}.svg`];
	if (!source) return undefined;
	const tag = source.match(/<svg[^>]*>/)?.[0] ?? "";
	const sized = /\swidth=/.test(tag)
		? source
		: source.replace("<svg", '<svg width="64" height="64"');
	return `data:image/svg+xml,${encodeURIComponent(sized)}`;
}

export type SpriteName = keyof typeof atlasMeta;
/** Atlas rectangle: x, y, width, height, and foot Y offset from top in picture pixels. */
export type AtlasRect = readonly [
	x: number,
	y: number,
	width: number,
	height: number,
	foot: number,
];

export type Art = {
	atlas: HTMLImageElement;
	sprites: Record<SpriteName, AtlasRect>;
	icons: Record<ProjectId, HTMLImageElement>;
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

/** Fetch the shared modular pixel-art sprite atlas and project icons. */
export async function loadArt(_kind: Kind, signal: AbortSignal): Promise<Art> {
	const [atlas, ...icon] = await Promise.all([
		load(atlasUrl, signal),
		...projects.map((project) => load(logoUrl(project.icon), signal)),
	]);
	return {
		atlas,
		sprites: atlasMeta as unknown as Record<SpriteName, AtlasRect>,
		icons: Object.fromEntries(
			projects.map((project, i) => [project.id, icon[i]]),
		) as Record<ProjectId, HTMLImageElement>,
	};
}
