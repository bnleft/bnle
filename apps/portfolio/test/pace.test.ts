import assert from "node:assert/strict";
import { test } from "node:test";
import { createPace } from "../src/world/pace.ts";

/** Pictures drawn per second, once the pace has settled, when the browser calls every `gap` seconds. */
function drawnPerSecond(gap: number) {
	const isTimeToDraw = createPace();
	let waited = 0;
	let drawn = 0;
	const seconds = 20;
	for (let time = 0; time < seconds * 2; time += gap) {
		waited += gap;
		if (!isTimeToDraw(waited)) continue;
		waited = 0;
		if (time >= seconds) drawn++;
	}
	return drawn / seconds;
}

test("a normal screen gets 60 pictures a second, a fast one hardly more", () => {
	assert.ok(Math.abs(drawnPerSecond(1 / 60) - 60) < 1);
	const fast = drawnPerSecond(1 / 120);
	assert.ok(fast > 50 && fast < 76, String(fast));
});

test("a phone that only draws 30 times a second is never cut to 15", () => {
	assert.ok(Math.abs(drawnPerSecond(1 / 30) - 30) < 1);
});

test("a struggling phone settles on a steady 30", () => {
	const isTimeToDraw = createPace();
	for (let i = 0; i < 600; i++) isTimeToDraw(1 / 36);
	assert.equal(isTimeToDraw(1 / 60), false);
	assert.equal(isTimeToDraw(2 / 60), true);
});

test("a night in the background doesn't count as being slow", () => {
	const isTimeToDraw = createPace();
	assert.equal(isTimeToDraw(9 * 3600), true);
	for (let i = 0; i < 300; i++) assert.equal(isTimeToDraw(1 / 60), true);
});
