import assert from "node:assert/strict";
import { test } from "node:test";
import { projects } from "../src/data/links.ts";
import { moonShadowPath } from "../src/world/depth.ts";
import { type Kind, layouts } from "../src/world/layout.ts";
import { openView, panKey, signAt, signSpots } from "../src/world/look.ts";
import { seeded } from "../src/world/scene.ts";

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

test("openView works on its own, centering on a fresh visit and restoring scroll on reload", () => {
	const run = (
		saved: string | null,
		tall: boolean,
		innerHeight = 844,
		height = tall ? 1230 : 760,
	) => {
		const scrolled: number[] = [];
		const edge: Record<string, string> = {};
		const vars: Record<string, string> = {};
		const history = { scrollRestoration: "auto" };
		const view = {
			scrollWidth: 2000,
			clientWidth: 1000,
			scrollLeft: 0,
			getBoundingClientRect: () => ({
				width: tall ? 390 : 2000,
				height,
			}),
		};
		const fn = new Function(
			"view",
			"matchMedia",
			"sessionStorage",
			"history",
			"window",
			"document",
			`(${openView.toString()})(view)`,
		);
		fn(
			view,
			() => ({ matches: tall }),
			{ getItem: () => saved },
			history,
			{
				innerHeight,
				scrollTo: (_x: number, y: number) => scrolled.push(y),
			},
			{
				documentElement: {
					dataset: edge,
					style: {
						setProperty: (k: string, v: string) => {
							vars[k] = v;
						},
					},
				},
			},
		);
		return {
			scrollLeft: view.scrollLeft,
			scrollY: scrolled[0],
			edge: edge["edge"],
			orbX: vars["--orb-x"],
			restoration: history.scrollRestoration,
		};
	};
	// A narrow landscape viewport still uses the panorama. The name and
	// every profile must fit at its shortest supported height.
	const phone = run(null, false, 320, 640).scrollY ?? -1;
	assert.ok(phone > 0 && phone <= 302 && phone + 320 >= 603.5);
	const tablet = run(null, true, 1024, 3240).scrollY ?? -1;
	assert.ok(tablet <= 668 && tablet + 1024 >= 1452);
	assert.equal(run(null, true, 844, 1645).scrollY, 0);
	assert.deepEqual(run(null, false), {
		scrollLeft: 500,
		scrollY: 0,
		edge: undefined,
		orbX: undefined,
		restoration: "auto",
	});
	assert.deepEqual(
		run(JSON.stringify({ kind: "wide", mid: 0.2, y: 40 }), false),
		{
			scrollLeft: 200,
			scrollY: 40,
			edge: "",
			orbX: "-4.335cqw",
			restoration: "manual",
		},
	);
	assert.deepEqual(
		run(JSON.stringify({ kind: "tall", mid: 0.5, y: 420 }), true),
		{
			scrollLeft: 500,
			scrollY: 420,
			edge: "bottom",
			orbX: undefined,
			restoration: "manual",
		},
	);
	// Saved position for the other orientation falls back to opening on the name.
	assert.deepEqual(
		run(JSON.stringify({ kind: "tall", mid: 0.5, y: 420 }), false),
		{
			scrollLeft: 500,
			scrollY: 0,
			edge: undefined,
			orbX: undefined,
			restoration: "auto",
		},
	);
});

test("moonShadowPath works on its own across lunar phases", () => {
	const alone = new Function("p", `return (${moonShadowPath.toString()})(p)`);
	assert.equal(alone(0), "M0-100A100 100 0 0 0 0 100A100.0 100 0 0 0 0-100Z");
	assert.equal(alone(0.5), "M0-100A100 100 0 0 1 0 100A100.0 100 0 0 0 0-100Z");
});

test("seeded produces identical sequences across reloads", () => {
	const a = seeded(505);
	const b = seeded(505);
	const listA = Array.from({ length: 10 }, () => a());
	const listB = Array.from({ length: 10 }, () => b());
	assert.deepEqual(listA, listB);
	assert.ok(listA.every((n) => n >= 0 && n < 1));
});
