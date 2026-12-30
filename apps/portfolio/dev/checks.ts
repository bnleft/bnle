import { type World, startWorld } from "@/world/engine";
import { BOARD_HEIGHT, type Kind, layouts } from "@/world/layout";
import type { RobotKind } from "@/world/robots";
import { stillTimes } from "@/world/stills";

/** One o'clock in the afternoon in spring: high sun, everybody awake. */
const NOON = stillTimes.day;

/**
 * Plays through everything the world can do and says what works.
 *
 * `/check` runs the shape the window has. `/check?wide` and `/check?tall` ask for one, and
 * `/check?still=night` draws a still picture instead.
 */
export async function runChecks() {
	const query = new URLSearchParams(location.search);
	const kind: Kind = query.has("tall")
		? "tall"
		: query.has("wide")
			? "wide"
			: matchMedia("(max-aspect-ratio: 9 / 10)").matches
				? "tall"
				: "wide";
	const only = query.get("only")?.split(",");
	const root = document.querySelector<HTMLElement>("[data-world]");
	const results = document.querySelector<HTMLElement>("#results");
	const canvas = root?.querySelector("canvas");
	const stage = root?.querySelector<HTMLElement>("[data-stage]");
	const say = root?.querySelector<HTMLElement>("[data-say]");
	if (!root || !results || !canvas || !stage || !say)
		throw new Error("The check page is missing its world");

	const lines: string[] = [];
	const write = (line: string) => {
		lines.push(line);
		results.textContent = lines.join("\n");
		console.log(line);
	};
	const check = (name: string, passed: boolean, detail: unknown = "") =>
		write(`${passed ? "PASS" : "FAIL"} ${kind}: ${name} ${detail}`.trimEnd());

	const fresh = async (
		startTime?: number,
		omitSun = false,
		omitRoaming = false,
	) => {
		const stop = new AbortController();
		const world = await startWorld({
			kind,
			canvas,
			stage,
			say,
			startTime,
			omitSun,
			omitRoaming,
			signal: stop.signal,
		});
		world.inspect.drawEverything(true);
		world.inspect.setTime(NOON);
		root.classList.add("alive");
		return { world, stop };
	};
	const still = query.get("still") as keyof typeof stillTimes | null;
	if (still) {
		const isOg = query.has("og");
		const { world } = await fresh(0, !isOg, !isOg);
		world.inspect.setTime(stillTimes[still]);
		for (let i = 0; i < 40; i++) world.frame(1 / 20);
		if (!isOg) {
			// Keep only stationary bruhs in the still picture so roaming ones never ghost when the live canvas fades in.
			const { scenery, residents } = world.inspect;
			const stationary = new Set(["napper", "reader", "lounger", "camper"]);
			const clear = residents.bruhs.filter(
				(one) =>
					stationary.has(one.role) &&
					!scenery.signs.some(
						(sign) =>
							one.y >= sign.y &&
							one.y < sign.y + 60 &&
							Math.abs(one.x - sign.x) < sign.width + 30,
					),
			);
			residents.bruhs.splice(0, residents.bruhs.length, ...clear);
		}
		world.frame(0);
		root.dataset["still"] = canvas.toDataURL("image/png");
		results.remove();
		write("still ready");
		return;
	}

	const layout = layouts[kind];
	type Tools = {
		world: World;
		run: (seconds: number) => void;
		tap: (x: number, y: number) => void;
	};
	const suite: Record<string, (tools: Tools) => void> = {
		time({ world, run }) {
			const { inspect } = world;
			run(0.1);
			check("one in the afternoon is day", inspect.scene.sky.light === "day");
			world.toggleSun();
			run(0.5);
			check(
				"poking the sun runs the clock forward",
				say.classList.contains("clock") && /[AP]M$/.test(say.textContent ?? ""),
				say.textContent,
			);
			run(6);
			check("and it ends up night", inspect.scene.sky.light === "night");
			world.toggleSun();
			run(8);
			check(
				"poking it again comes back to now",
				inspect.scene.sky.light === "day" && world.hourShift() === 0,
			);
		},
		sleep({ world, run }) {
			const { residents, setTime } = world.inspect;
			const walkers = residents.bruhs.filter((one) => one.role === "walker");
			walkers.forEach((one, i) => {
				one.nature = i % 2 ? 0.9 : 0.5;
			});
			setTime(stillTimes.night);
			run(3);
			const asleep = walkers.filter((one) => one.asleep).length;
			check(
				"some bruhs sleep at night",
				asleep > 0 && asleep < walkers.length,
				`${asleep} of ${walkers.length}`,
			);
			setTime(NOON);
			run(1.5);
			check(
				"and are awake by day",
				walkers.every((one) => !one.asleep),
			);
		},
		robots({ world, run, tap }) {
			const { robots, residents } = world.inspect;
			for (const wanted of ["studio", "lab", "dog"] as RobotKind[]) {
				let word = "";
				for (let i = 0; i < 60 && !word; i++) {
					run(0.4);
					const alone = robots.heads.find(
						(head) =>
							head.kind === wanted &&
							!robots.heads.some(
								(other) =>
									other !== head &&
									other.kind !== wanted &&
									Math.hypot(other.x - head.x, other.y - head.y) < 45,
							) &&
							!residents.bruhs.some((one) => {
								const at = residents.middleOf(one);
								return Math.hypot(at.x - head.x, at.y - head.y) < 50;
							}),
					);
					if (!alone) continue;
					say.textContent = "";
					tap(alone.x, alone.y);
					word = say.textContent ?? "";
				}
				check(`a ${wanted} robot talks`, word.length > 1, word);
			}
		},
		bruhs({ world, run, tap }) {
			const { residents, scene } = world.inspect;
			const napper = residents.bruhs.find((one) => one.role === "napper");
			if (!napper) return check("somebody naps", false);
			const at = residents.middleOf(napper);
			tap(at.x, at.y);
			check(
				"a poked bruh stares and answers",
				napper.stare > 0 && say.classList.contains("on"),
				say.textContent,
			);
			for (let i = 0; i < 4; i++) tap(at.x, at.y);
			check(
				"five pokes and everybody stares",
				residents.bruhs.every((one) => one.stare > 2),
				say.textContent,
			);
			run(0.1);
			check("and the ground shakes", stage.style.transform !== "");
			run(1);
			check("then it stops", stage.style.transform === "" && scene.lean < 0.01);
			// Verify archRoller and sailor never vanish or teleport across their turnarounds.
			let jumped = false;
			const watched = residents.bruhs.filter(
				(one) => one.role === "archRoller" || one.role === "sailor",
			);
			let prev = watched.map((one) => [one.x, one.y]);
			for (let step = 0; step < 60; step++) {
				run(0.25);
				watched.forEach((one, idx) => {
					const [px, py] = prev[idx] ?? [one.x, one.y];
					if (residents.hidden(one) || Math.hypot(one.x - px, one.y - py) > 90)
						jumped = true;
				});
				prev = watched.map((one) => [one.x, one.y]);
			}
			check("arch roller and sailor stay visible without teleporting", !jumped);
		},
		water({ world, run, tap }) {
			const [x, y] = kind === "wide" ? [3000, 940] : [60, 1520];
			// Clear everyone away from the spot first.
			for (const one of world.inspect.residents.bruhs) one.x = -500;
			world.inspect.robots.heads.length = 0;
			tap(x, y);
			const { wave } = world.inspect.terrain.count();
			check("tapped water splashes", wave > 2, wave.toFixed(1));
			if (kind !== "wide") {
				// Safari shows the page behind its toolbar, below the window's own height.
				world.inspect.drawEverything(false);
				run(0.1);
				const box = stage.getBoundingClientRect();
				const shown =
					((window.innerHeight + 100 - box.top) / box.height) *
					world.inspect.scene.height;
				const { bottom } = world.inspect.scene;
				check(
					"the part behind the phone's toolbar is drawn",
					shown < world.inspect.scene.height && bottom >= shown,
					`${bottom} of ${shown.toFixed(0)} rows`,
				);
				return;
			}
			// Splash at the far right, then look where it can't be seen.
			tap(3540, 740);
			run(0.1);
			world.inspect.drawEverything(false);
			run(4);
			const { right } = world.inspect.scene;
			const later = world.inspect.terrain.count().wave;
			check(
				"a splash out of sight doesn't grow",
				right < 1750 && later < 8,
				`${later.toFixed(1)}, columns up to ${right}`,
			);
		},
		digging({ world, run, tap }) {
			const [x, y] = kind === "wide" ? [1700, 960] : [520, 980];
			world.inspect.robots.heads.length = 0;
			for (const one of world.inspect.residents.bruhs) {
				one.x = -500;
				one.path = [
					[-500, y],
					[-499, y],
				];
			}
			tap(x, y);
			const { missing } = world.inspect.terrain.count();
			check("tapped ground breaks", missing > 30, `${missing} pixels`);
			// Travel time depends on the robot's starting position. Observe the
			// repair after dispatch, before the eight-second automatic fallback.
			run(1.5);
			let arrived = false;
			for (let i = 0; i < 60; i++) {
				run(0.1);
				if (world.inspect.scenery.repairing()) arrived = true;
			}
			check("the jetpack robot comes", arrived);
			run(5.5);
			const left = world.inspect.terrain.count().missing;
			check("and puts every pixel back", left === 0, `${left} missing`);
		},
		billboard({ world, run, tap }) {
			world.inspect.robots.heads.length = 0;
			for (const one of world.inspect.residents.bruhs) one.x = -500;
			const [x, y] = layout.billboardTap.at;
			tap(x, y);
			run(1.2);
			check(
				"poking the studio logo tips the world left",
				world.inspect.scene.lean > 0.7 &&
					stage.style.transform.includes("rotate(-"),
			);
		},
		weather({ world, run, tap }) {
			const { sky, residents } = world.inspect;
			residents.bruhs.length = 0;
			world.inspect.robots.heads.length = 0;
			let cloud: [number, number] | null = null;
			for (let y = 60; y < layout.horizon * 0.8 && !cloud; y += 20)
				for (let x = 30; x < layout.width && !cloud; x += 20) {
					world.inspect.robots.heads.length = 0;
					tap(x, y);
					if (sky.raining()) cloud = [x, y];
				}
			check("a tapped cloud rains", cloud !== null, cloud ?? "");
			if (!cloud) return;
			tap(...cloud);
			tap(...cloud);
			const falling = residents.falling();
			check("three times and it rains bruhs", falling > 20, falling);
			run(10);
			check("they don't pile up", residents.falling() === 0);
		},
		idle({ world, run }) {
			const seen = new Set<number>();
			for (let i = 0; i < 20; i++) {
				run(1);
				seen.add(world.inspect.scene.camera);
			}
			check(
				"the view stands still until someone looks around",
				seen.size === 1 && seen.has(0),
				`${seen.size} places`,
			);
			run(20);
			const { inspect } = world;
			check(
				"the sun nods off, but stays up",
				inspect.idle() > 16 && inspect.scene.sky.light === "day",
			);
		},
		card({ world, tap }) {
			for (const one of world.inspect.residents.bruhs) one.x = -500;
			world.inspect.robots.heads.length = 0;
			const x =
				layout.buried[0] +
				world.inspect.scene.depth.shift(
					layout.buried[1],
					world.inspect.scene.camera,
				) *
					2;
			tap(x, layout.buried[1]);
			const early = world.inspect.scenery.cardShowing();
			tap(x, layout.buried[1]);
			check(
				"the buried card takes two taps",
				!early && world.inspect.scenery.cardShowing(),
			);
		},
		depth({ world, run }) {
			const { scene, terrain, residents } = world.inspect;
			const context = canvas.getContext("2d");
			const house = terrain.things
				.filter((thing) => thing.name === (kind === "wide" ? "house" : "mill"))
				.pop();
			const bruh = residents.bruhs.find((one) => one.role === "walker");
			if (!context || !house || !bruh)
				return check("there is a house and a walker", false);
			residents.bruhs.splice(0, residents.bruhs.length, bruh);
			const facePixels = (foot: number) => {
				const x = (house.x + house.width / 2) * 2;
				Object.assign(bruh, {
					path: [
						[x, foot],
						[x + 1, foot],
					],
					progress: 0,
					wait: 99,
					x,
					y: foot,
					hop: 0,
				});
				world.frame(1 / 60);
				const { data } = context.getImageData(
					house.x,
					house.y + Math.round(house.height * 0.3),
					house.width,
					Math.round(house.height * 0.65),
				);
				let count = 0;
				for (let i = 0; i < data.length; i += 4)
					if (
						Math.abs((data[i] ?? 0) - 250) < 4 &&
						Math.abs((data[i + 1] ?? 0) - 218) < 4 &&
						Math.abs((data[i + 2] ?? 0) - 94) < 4
					)
						count++;
				return count;
			};
			run(0.5);
			const behind = facePixels(house.foot - 20);
			const inFront = facePixels(house.foot + 6);
			check(
				"a building hides who is behind it, not who is in front",
				inFront > 35 && behind < inFront * 0.25,
				`${behind} and ${inFront} pixels of face`,
			);
			const { depth } = scene;
			const slides = [layout.horizon + 20, layout.height - 20].map((y) =>
				Math.abs(depth.shift(y, 200)),
			);
			check(
				"far things slide with the view",
				(slides[0] ?? 0) > (slides[1] ?? 0),
				slides,
			);
		},
		grounding({ world }) {
			const { terrain } = world.inspect;
			for (const [index, path] of [
				...layout.walks,
				...layout.couriers,
				layout.patrol,
			].entries()) {
				let wet = 0;
				for (let i = 1; i < path.length; i++) {
					const [x, y] = path[i - 1] ?? [0, 0];
					const [endX, endY] = path[i] ?? [0, 0];
					const steps = Math.max(
						1,
						Math.ceil(Math.hypot(endX - x, endY - y) / 2),
					);
					for (let step = 0; step <= steps; step++) {
						const t = step / steps;
						if (
							terrain.isWater(
								Math.round((x + (endX - x) * t) / 2),
								Math.round((y + (endY - y) * t) / 2),
							)
						)
							wet++;
					}
				}
				check(`ground route ${index + 1} stays out of water`, wet === 0);
			}
			if (kind === "wide") {
				for (const id of ["fence_m", "arch"]) {
					const prop = terrain.objectAt(id);
					if (!prop) {
						check(`found ${id}`, false);
						continue;
					}
					const row = prop.foot / 2;
					let wet = 0;
					for (let x = 0; x < prop.width; x++) {
						const pixel = prop.original[(row - prop.y) * prop.width + x] ?? 0;
						if (pixel >>> 24 > 128 && terrain.isWater(prop.x + x, row)) wet++;
					}
					check(`${id} rests on its bank`, wet === 0, wet);
				}
			}
		},
		links({ world, run }) {
			const shape = matchMedia("(max-aspect-ratio: 9 / 10)").matches
				? "tall"
				: "wide";
			if (shape !== kind) return write(`SKIP ${kind}: links need its shape`);
			for (const offset of kind === "wide" ? [-300, 0, 300] : [0]) {
				world.pan(offset);
				run(1);
				const box = stage.getBoundingClientRect();
				const scale = box.width / (layout.width / 2);
				const { scene, scenery, terrain } = world.inspect;
				const off = scenery.signs.map((sign) => {
					const link = stage
						.querySelector(`[data-sign="${sign.id}"]`)
						?.getBoundingClientRect();
					if (!link) return Number.POSITIVE_INFINITY;
					const middle = (link.left + link.width / 2 - box.left) / scale;
					const bottom = (link.bottom - box.top) / scale;
					return Math.max(
						Math.abs(
							middle - sign.x / 2 - scene.depth.shift(sign.y, scene.camera),
						),
						Math.abs(bottom - sign.y / 2),
					);
				});
				check(
					`links sit on their signs at ${offset}`,
					Math.max(...off) < 3,
					`${Math.max(...off).toFixed(2)} pixels off`,
				);
				const post = terrain.things.find((thing) => thing.name === "post");
				const planks = [...stage.querySelectorAll("[data-plank]")];
				const slide = scene.depth.shift(post?.foot ?? 0, scene.camera);
				const inside = planks.every((plank) => {
					const { left, right, top, bottom } = plank.getBoundingClientRect();
					const [from, to] = [
						(left - box.left) / scale,
						(right - box.left) / scale,
					];
					return (
						post !== undefined &&
						from > post.x + slide - 4 &&
						to < post.x + post.width + slide + 4 &&
						(top - box.top) / scale > post.y - 4 &&
						(bottom - box.top) / scale < post.y + post.height
					);
				});
				check(`planks sit on the signpost at ${offset}`, inside);
			}
		},
		edges({ world, run }) {
			if (kind !== "wide") return;
			const context = canvas.getContext("2d");
			if (!context) return;
			for (const offset of [-318, 318]) {
				world.pan(offset);
				run(2);
				const reach = 60;
				const from = offset < 0 ? canvas.width - reach : 0;
				const { data } = context.getImageData(from, 0, reach, 180);
				let worst = 0;
				for (let x = 1; x < reach; x++) {
					let jumps = 0;
					for (let y = 0; y < 180; y++) {
						const [here, before] = [
							(y * reach + x) * 4,
							(y * reach + x - 1) * 4,
						];
						const change = [0, 1, 2].reduce(
							(sum, c) =>
								sum + Math.abs((data[here + c] ?? 0) - (data[before + c] ?? 0)),
							0,
						);
						if (change > 60) jumps++;
					}
					worst = Math.max(worst, jumps);
				}
				check(
					`no visible cut at the edge at ${offset}`,
					worst < 45,
					`${worst} of 180 rows jump`,
				);
			}
		},
		cover({ world, run }) {
			const context = canvas.getContext("2d");
			if (!context) return;
			world.inspect.residents.bruhs.length = 0;
			for (const offset of kind === "wide" ? [-318, 318] : [0]) {
				world.pan(offset);
				run(2);
				const { scene, scenery } = world.inspect;
				// Leaves are green, and the right end of a board never is.
				const share = scenery.signs.map((sign) => {
					const right =
						sign.x / 2 +
						sign.width / 2 +
						scene.depth.shift(sign.y, scene.camera);
					const columns = Math.round(sign.width / 4);
					const { data } = context.getImageData(
						Math.round(right) - columns,
						Math.round(sign.y / 2 - sign.height) + 1,
						columns,
						BOARD_HEIGHT - 2,
					);
					let green = 0;
					for (let i = 0; i < data.length; i += 4)
						if ((data[i + 1] ?? 0) > (data[i] ?? 0) + 8) green++;
					return green / (data.length / 4);
				});
				check(
					`no leaves over a sign at ${offset}`,
					Math.max(...share) < 0.12,
					share.map((part) => part.toFixed(2)).join(" "),
				);
			}
		},
		peek({ world, run }) {
			const { foreground } = world.inspect;
			foreground.peekNow();
			let highest = 0;
			for (let i = 0; i < 30; i++) {
				run(0.05);
				highest = Math.max(highest, foreground.raised());
			}
			check("a bruh peeks in close up", highest > 0.9);
		},
		speed({ world }) {
			const { inspect } = world;
			inspect.drawEverything(false);
			const measure = (times: number, work: () => void) => {
				const start = performance.now();
				for (let i = 0; i < times; i++) work();
				return (performance.now() - start) / times;
			};
			measure(30, () => world.frame(1 / 60));
			const frame = measure(120, () => world.frame(1 / 60));
			let day = 0;
			const light = measure(20, () => {
				day = 1 - day / 2;
				inspect.terrain.relight({ day, sunset: 1 - day, night: 0 });
			});
			check(
				"a frame is quick enough",
				frame < 12,
				`${frame.toFixed(1)} ms, new light ${light.toFixed(1)} ms`,
			);
		},
	};

	for (const [name, play] of Object.entries(suite)) {
		if (only && !only.includes(name)) continue;
		const { world, stop } = await fresh();
		const run = (seconds: number) => {
			for (let i = 0; i < seconds * 20; i++) world.frame(1 / 20);
		};
		try {
			play({ world, run, tap: world.inspect.tap });
		} catch (problem) {
			check(name, false, problem);
		}
		stop.abort();
		await new Promise((next) => setTimeout(next));
	}
	const { world } = await fresh();
	world.run();
	write("done");
}
