import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { destination, profiles, projects } from "../src/data/links.ts";
import { missingLetters, wordWidth } from "../src/world/letters.ts";

const asset = (path: string) =>
	new URL(`../src/assets/${path}`, import.meta.url);

test("every project and profile is listed once, with a safe link and an icon file", () => {
	assert.equal(projects.length, 7);
	assert.equal(profiles.length, 5);
	const links = [...projects, ...profiles].map((link) => link.href);
	assert.equal(new Set(links).size, 12);
	for (const link of links) assert.equal(new URL(link).protocol, "https:");
	for (const { icon } of projects)
		assert.ok(existsSync(asset(`projects/${icon}.svg`)), icon);
	for (const { icon } of profiles)
		assert.ok(existsSync(asset(`${icon}.svg`)), icon);
});

test("descriptions are the approved ones", () => {
	assert.deepEqual(
		Object.fromEntries(
			projects.map((project) => [project.name, project.description]),
		),
		{
			"Left Automated": "Gaming studio",
			"macroni.app": "Desktop automation",
			"bloxed.ai": "AI studio for Roblox",
			"mints.gg": "TCG collections, prices, and deals",
			Shapens: "Robotics and agents lab",
			"ogling.ai": "Manga translation",
			"bruhs.dev": "Home of bruhs.ai, Bruhs Design, and Outside",
		},
	);
});

test("only the studio's own projects belong to it", () => {
	const studio = projects
		.filter((project) => project.studio)
		.map((project) => project.id);
	assert.deepEqual(studio.sort(), ["bloxed", "left", "macroni"]);
});

test("tracking names stay as they were", () => {
	assert.equal(destination("https://www.macroni.app/"), "macroni.app");
	assert.equal(destination("https://leftautomated.com/"), "leftautomated.com");
});

test("every name can be written in pixel letters", () => {
	for (const { name } of [...projects, ...profiles]) {
		assert.deepEqual(missingLetters(name), [], name);
		assert.ok(wordWidth(name) > 0);
	}
	const alphabet = "abcdefghijklmnopqrstuvwxyz";
	assert.deepEqual(
		missingLetters(`${alphabet}${alphabet.toUpperCase()}0123456789.- `),
		[],
	);
	assert.deepEqual(missingLetters("Café"), ["é"]);
});
