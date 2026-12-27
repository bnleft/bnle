import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { projects } from "../src/data/links.ts";
import { layouts } from "../src/world/layout.ts";
import { worldMaps } from "../src/world/map.ts";

/** Changes when a name, a logo, the atlas, or a place in the world does: when the still pictures are out of date. */
export function fingerprint() {
	const atlas = new URL("../src/assets/world/atlas.json", import.meta.url);
	const hash = createHash("sha256")
		.update(JSON.stringify(layouts))
		.update(JSON.stringify(worldMaps))
		.update(readFileSync(atlas));
	for (const { name, icon, studio } of projects) {
		const logo = new URL(`../src/assets/projects/${icon}.svg`, import.meta.url);
		hash.update(JSON.stringify([name, studio])).update(readFileSync(logo));
	}
	return hash.digest("hex").slice(0, 16);
}
