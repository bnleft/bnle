import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fingerprint } from "../art/fingerprint.mjs";
import { profiles, projects } from "../src/data/links.ts";
import { depthOf } from "../src/world/depth.ts";
import { type Kind, layouts, signSize } from "../src/world/layout.ts";

type Box = {
	name: string;
	left: number;
	right: number;
	top: number;
	bottom: number;
};
const kinds: Kind[] = ["wide", "tall"];
const apart = (a: Box, b: Box) =>
	a.right <= b.left ||
	b.right <= a.left ||
	a.bottom <= b.top ||
	b.bottom <= a.top;

function signs(kind: Kind, camera = 0): Box[] {
	const layout = layouts[kind];
	const { shift } = depthOf(layout);
	return projects.map(({ id, name }) => {
		const [x, y] = layout.signs[id];
		const { width, height } = signSize(name);
		const middle = x / 2 + shift(y, camera);
		return {
			name,
			left: middle - width / 2,
			right: middle + width / 2,
			top: y / 2 - height,
			bottom: y / 2,
		};
	});
}

import { worldMaps } from "../src/world/map.ts";

function object(kind: Kind, wanted: string, camera = 0): Box {
	const atlas = JSON.parse(
		readFileSync(
			new URL("../src/assets/world/atlas.json", import.meta.url),
			"utf8",
		),
	) as Record<string, [number, number, number, number, number]>;
	const prop = worldMaps[kind].props.find((p) => p.id === wanted);
	assert.ok(prop, `missing prop ${wanted} in ${kind}`);
	const [, , sw, sh, sfoot] = atlas[prop.sprite];
	const scale = prop.scale ?? 1;
	const [, cropW] = prop.crop ?? [0, sw];
	const width = Math.max(1, Math.round(cropW * scale));
	const height = Math.max(1, Math.round(sh * scale));
	const foot = (prop.foot ?? prop.y) * 2;
	const x = Math.round(prop.x - width / 2);
	const y = Math.round(prop.y - Math.round(sfoot * scale));
	const left = x + depthOf(layouts[kind]).shift(foot, camera);
	return {
		name: prop.id,
		left,
		right: left + width,
		top: y,
		bottom: y + height,
	};
}
const signpost = (kind: Kind, camera = 0) => object(kind, "post", camera);

for (const kind of kinds) {
	const layout = layouts[kind];
	const [width, height] = [layout.width / 2, layout.height / 2];

	test(`${kind}: signs keep clear of each other and of the signpost, wherever the view is`, () => {
		for (const camera of kind === "wide" ? [-430, 0, 430] : [-12, 0, 12]) {
			const boxes = [...signs(kind, camera), signpost(kind, camera)];
			boxes.forEach((a, i) => {
				for (const b of boxes.slice(i + 1))
					assert.ok(apart(a, b), `${a.name} touches ${b.name}`);
			});
		}
	});

	test(`${kind}: every sign and plank is inside the picture`, () => {
		for (const box of [...signs(kind), signpost(kind)]) {
			assert.ok(
				box.left >= 0 &&
					box.right <= width &&
					box.top >= 0 &&
					box.bottom <= height,
				box.name,
			);
		}
	});

	test(`${kind}: one plank for each profile`, () =>
		assert.equal(layout.planks.length, profiles.length));
}

/** How far apart planks are on screen, and how tall a sign's link is, with 8 px of extra reach on each side. */
const pitch = (kind: Kind, scale: number) => {
	const ys = layouts[kind].planks.map(([, y]) => y);
	return (((ys[ys.length - 1] ?? 0) - (ys[0] ?? 0)) / (ys.length - 1)) * scale;
};
const signHeight = (scale: number) =>
	signSize("Shapens").height * 2 * scale + 16;

test("links are big enough for a finger at every size", () => {
	const tall = (window: number) => window / layouts.tall.width;
	assert.ok(pitch("tall", tall(390)) >= 36);
	assert.ok(pitch("tall", tall(320)) >= 29.5);
	assert.ok(pitch("wide", 640 / layouts.wide.height) >= 36);
	assert.ok(signHeight(tall(360)) >= 44);
	assert.ok(signHeight(tall(320)) >= 40);
	assert.ok(signHeight(640 / layouts.wide.height) >= 44);
});

test("near things move less with the view, and look bigger", () => {
	for (const kind of kinds) {
		const layout = layouts[kind];
		const depth = depthOf(layout);
		const [far, close] = [layout.horizon + 20, layout.height - 20];
		assert.ok(
			Math.abs(depth.shift(far, 200)) > Math.abs(depth.shift(close, 200)),
		);
		assert.ok(depth.radius(far) < depth.radius(close));
		assert.ok(depth.size(far) < depth.size(close));
	}
});

test("the still pictures show the names, logos and places of today", () => {
	const drawn = readFileSync(
		new URL("../src/assets/world/stills.txt", import.meta.url),
		"utf8",
	);
	assert.equal(
		drawn.trim(),
		fingerprint(),
		"With `pnpm dev` running, run: node art/stills.mjs",
	);
});

test("wide: nothing stands in front of the name", () => {
	const { windmill, ladder, letterTops } = layouts.wide;
	const name = object("wide", "letters");
	const wheel = {
		name: "windmill",
		left: (windmill.at[0] - windmill.radius * 2) / 2,
		right: (windmill.at[0] + windmill.radius * 2) / 2,
		top: windmill.at[1] / 2 - windmill.radius,
		bottom: windmill.at[1] / 2 + windmill.radius,
	};
	for (const box of [
		wheel,
		object("wide", "mill"),
		object("wide", "post"),
		...signs("wide"),
	])
		assert.ok(apart(name, box), `${box.name} covers the name`);
	assert.ok(ladder.foot < letterTops.foot, "the polishing robot is behind it");
});

test("wide: a laptop opens on the central monument, signpost, and core landmarks", () => {
	const { width, height } = layouts.wide;
	// A 16:10 laptop with the browser's own bars at the top shows the grand central panorama;
	// outer islands (Left Automated factory, Ogling cliff, Bruhs beach) invite panning.
	const half = ((height / 2) * 1.7) / 2;
	const [from, to] = [width / 4 - half, width / 4 + half];
	const boxes = [
		...signs("wide").filter(({ name }) =>
			["bloxed.dev", "mints.dev", "Shapens"].includes(name),
		),
		...["letters", "post", "mill", "arch", "cubes", "dome"].map((name) =>
			object("wide", name),
		),
	];
	for (const { name, left, right } of boxes)
		assert.ok(left >= from + 2 && right <= to - 2, `${name} is cut off`);
});

test("people are small next to buildings", () => {
	for (const [kind, building] of [
		["wide", "house"],
		["tall", "mill"],
	] as const) {
		const { bottom, top } = object(kind, building);
		const { radius } = depthOf(layouts[kind]);
		assert.ok(radius(bottom * 2) * 2 < (bottom - top) * 0.72, kind);
	}
});

test("wide: the bruh on the arch rolls past the macroni sign, not over it", () => {
	const { arch } = layouts.wide;
	const sign = signs("wide").find(({ name }) => name === "macroni.app");
	const reach = depthOf(layouts.wide).radius(arch.foot);
	assert.ok(sign && sign.right <= (arch.x - arch.width) / 2 - reach);
});
