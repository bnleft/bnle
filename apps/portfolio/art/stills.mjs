/**
 * Draws the six still pictures the page shows before the world wakes up, and to visitors who
 * asked for less motion. Run it after anything in the picture changes:
 *
 *   pnpm dev                  in one terminal
 *   node art/stills.mjs       in another, or with the address of the dev server
 */
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
import { fingerprint } from "./fingerprint.mjs";

const site = process.argv[2] ?? "http://localhost:4321";
const chrome =
	process.env.CHROME ??
	"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const limit = 120_000;

async function draw(kind, light) {
	const profile = await mkdtemp(join(tmpdir(), "stills-"));
	try {
		const { stdout } = await promisify(execFile)(
			chrome,
			[
				"--headless=new",
				"--no-first-run",
				`--user-data-dir=${profile}`,
				"--virtual-time-budget=20000",
				"--dump-dom",
				`${site}/check?${kind}&still=${light}`,
			],
			{ maxBuffer: 64 * 1024 * 1024, timeout: 45_000 },
		);
		const picture = stdout.match(
			/data-still="data:image\/png;base64,([^"]+)"/,
		)?.[1];
		if (!picture) throw new Error(`No picture of the ${kind} ${light}`);
		const image = await sharp(Buffer.from(picture, "base64"))
			.webp({
				quality: kind === "wide" ? 74 : 82,
				effort: 6,
				smartSubsample: true,
			})
			.toBuffer();
		if (image.length > limit)
			throw new Error(`${kind} ${light} is ${image.length} bytes, too big`);
		return { file: `src/assets/world/${kind}/still-${light}.webp`, image };
	} finally {
		await rm(profile, { recursive: true, force: true, maxRetries: 5 });
	}
}

const drawn = [];
for (const kind of ["wide", "tall"])
	drawn.push(
		...(await Promise.all(
			["day", "sunset", "night"].map((light) => draw(kind, light)),
		)),
	);
// Only now: the dev server reloads its pages when a picture changes.
for (const { file, image } of drawn) {
	await writeFile(new URL(`../${file}`, import.meta.url), image);
	console.log(`${file} ${image.length} bytes`);
}
// A test compares this, so out of date pictures don't go unnoticed.
await writeFile(
	new URL("../src/assets/world/stills.txt", import.meta.url),
	`${fingerprint()}\n`,
);
