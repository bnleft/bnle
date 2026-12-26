import assert from "node:assert/strict";
import { test } from "node:test";
import { projects } from "../src/data/links.ts";
import { type Kind, layouts } from "../src/world/layout.ts";
import { panKey, signAt, signSpots } from "../src/world/look.ts";

const press = (key: string, held: object = {}) =>
	panKey({
		key,
		metaKey: false,
		ctrlKey: false,
		altKey: false,
		shiftKey: false,
		...held,
	});

test("arrow keys look around, but never take over the browser's shortcuts", () => {
	assert.equal(press("ArrowLeft"), -1);
	assert.equal(press("ArrowRight"), 1);
	assert.equal(press("ArrowDown"), 0);
	for (const held of ["metaKey", "ctrlKey", "altKey", "shiftKey"])
		assert.equal(press("ArrowLeft", { [held]: true }), 0, held);
});

for (const kind of ["wide", "tall"] as Kind[]) {
	test(`${kind}: on a touch screen every sign gets its turn, and is on screen for it`, () => {
		const spots = signSpots(layouts[kind]);
		const seen = new Set<string>();
		for (let step = 0; step <= 1000; step++) {
			const progress = step / 1000;
			const id = signAt(spots, progress);
			seen.add(id);
			const { at } = spots.find((spot) => spot.id === id) ?? { at: 0 };
			// The part of the world a phone shows at this point of the scroll.
			const shown = 0.33;
			const start = progress * (1 - shown);
			if (step % 50 === 0 && progress > 0.4 && progress < 0.99)
				// `at` is where the sign's posts end. Its words are a little higher.
				assert.ok(
					at > start && at - 0.03 < start + shown,
					`${id} at ${progress}`,
				);
		}
		assert.equal(seen.size, projects.length);
	});
}

test("at the very end of the phone world, the last sign is the one that speaks", () => {
	assert.equal(signAt(signSpots(layouts.tall), 1), "bruhs");
});
