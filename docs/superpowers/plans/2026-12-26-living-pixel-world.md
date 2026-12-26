# Living Pixel World Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the bryantleft.com home page with the living pixel world, keeping every link, visit tracking and accessibility.

**Architecture:** Astro renders a complete page: heading, links and a still picture of the world. A plain TypeScript canvas engine in `src/world/` then draws the living version over the still. Scripts in `art/` cut the painted scenes into layers.

**Tech Stack:** Astro 5.11, TypeScript, Canvas 2D, Tailwind 4 through `@bruhs/theme`, Biome 1.9.4, Node's test runner, Python with Pillow, NumPy and SciPy for artwork only.

**Spec:** `docs/superpowers/specs/2026-12-26-living-pixel-world-design.md`

## Global Constraints

- No new runtime library. No change of web framework.
- Artwork for one world at most 700 KB. Engine code at most 30 KB compressed. Only the matching world's artwork is downloaded.
- Clock is `America/Chicago` for every visitor. Latitude 36.
- Below a 9:10 window shape: tall world (378 × 1194 picture pixels). Otherwise: wide world (992 × 378), never under 640 px high.
- Signs at least 44 px tall to tap at 360 px and up, 40 px at 320. Planks at least 36 px apart at 390 px and in the wide world at 640 px high, about 30 px at 320.
- Links keep `target="_blank"`, `rel="noopener noreferrer"`, `data-link-type`, `data-destination` and the "Outbound click" event.
- Black signs only for Left Automated, macroni.app and bloxed.ai. Bruhs never have limbs. No floating cards.
- Text positions, sizes and artwork use world units: picture pixels × 2.
- `pnpm check:portfolio` passes at every commit.

## Review Focus

1. The window crosses 9:10 while the world is still loading: only the newest world may start (Task 6).
2. An artwork file fails to download: the still and all links stay usable, and no error reaches the visitor (Task 6).
3. A tab left in the background for hours: on return the clock is right and nothing jumps or piles up (Task 4, `frame` caps its time step).
4. A new project whose name uses a letter with no pixel shape: the check fails and names the letter (Task 2).
5. A visitor presses arrow keys while focus is on a link or uses the browser's own shortcuts (Cmd+Left): the page must not pan on modified keys (Task 6).

## File Structure

| File (in `apps/portfolio/`) | Responsibility |
|---|---|
| `art/source/`, `art/prompts/` | painted scenes, object maps, the briefs that made them |
| `art/scenes.py`, `art/layers.py`, `art/build.sh`, `art/README.md` | one command: sources → `src/assets/world/` |
| `src/assets/world/{wide,tall}/` | `{sky,cloud,ground,objects}-{day,sunset,night}.webp`, `materials.png`, `objects.png`, `still-*.webp` |
| `src/assets/world/objects.json`, `plants.{webp,json}` | object names, foot lines and boxes; close-up plants |
| `src/data/links.ts` | projects and profiles |
| `src/world/clock.ts` | Central time, sun height, moon phase, which light |
| `src/world/layout.ts` | where everything stands, one object per world |
| `src/world/letters.ts` | pixel letters |
| `src/world/logo.ts` | the studio face's measurements, used by billboard and robots |
| `src/world/depth.ts` | nearness, sideways shift, sizes |
| `src/world/brush.ts` | pixel drawing with offset and scale |
| `src/world/terrain.ts` | sheets, light blending, water, grass, digging and repair |
| `src/world/residents.ts`, `robots.ts` | bruhs; the two robot kinds and the dog |
| `src/world/scenery.ts`, `sky.ts` | machines, signs, fire, lamps; sky, sun, moon, clouds, rain |
| `src/world/engine.ts` | start-up, frame order, taps, the handle the page uses |
| `src/world/view.ts` | panning, world choice, touch descriptions, pause, tracking |
| `src/components/World.astro` | the page's markup and styles |
| `dev/check.astro` | development-only check page at `/check` |
| `test/*.test.ts` | automatic checks |

---

### Task 1: Artwork pipeline with the bigger signpost

**Files:** Create `art/*` as above, `src/assets/world/**`. Test: `art/build.sh` prints sizes and fails over 700 KB.

**Interfaces — Produces:** the asset files named above. `objects.json` is `{wide: Entry[], tall: Entry[]}` with `Entry = [name, foot, x, y, w, h]`, `foot` in world units, the rest in picture pixels. Object numbers in `objects.png` are index + 1, stored × 5. `materials.png` stores material × 30 (0 sky, 2 water, 3 grass, 4 solid, 5 sand).

- [ ] Rework the two scripts to read `art/source/<name>.jpg`, write intermediates to `art/.build/` (ignored by git) and final files to `src/assets/world/`. Drop the old logo stamping: the billboard stays blank black.
- [ ] Enlarge the signpost cut-out about its foot: tall × 1.55, foot at 1290; wide × 1.45, foot at 746, pole trimmed so its top stays below the stone letters' foot line. Object order must still follow foot lines.
- [ ] Run `art/build.sh`. Expected: `wide` and `tall` totals under 700 KB, and a composite of all layers matches the painted scene except around the signpost. Look at both.
- [ ] Commit.

### Task 2: Links, logos and letters

**Files:** Create `src/data/links.ts`, `src/world/letters.ts`, `test/links.test.ts`. Modify `src/assets/projects/` (add `leftautomated.svg`, replace `bloxed.svg`), `package.json`, `biome.json`, `.github/workflows/ci.yml` (Node 24), root `package.json` engines.

**Interfaces — Produces:**
- `type Project = { id: ProjectId; name: string; href: string; description: string; icon: string; studio?: "left" }`, `projects: Project[]`, `profiles: { name; href; icon }[]`, `destination(href: string): string` (host without `www.`).
- `wordWidth(text: string): number`, `drawWord(draw: (x, y) => void, text, x, y): void`, `missingLetters(text): string[]`.

- [ ] Write tests: exactly 7 projects and 5 profiles, unique `https:` links, every icon file exists, `missingLetters(name)` is empty for every name, `missingLetters("é")` is `["é"]`, a–z, A–Z, 0–9, `.` and `-` are all covered, only `left`, `macroni` and `bloxed` belong to the studio. Descriptions equal the spec's table.
- [ ] Run `pnpm test`, see it fail, implement, see it pass. `check` becomes `biome check --write && bruhs-theme-lint src && node --test`.
- [ ] Commit.

### Task 3: Clock, layout and depth

**Files:** Create `src/world/clock.ts`, `layout.ts`, `depth.ts`, `test/clock.test.ts`, `test/layout.test.ts`.

**Interfaces — Produces:**
- `centralTime(now: Date): { hour: number; dayOfYear: number; utcOffset: number }`; `skyAt(now: Date, shift?: number): { hour: number; altitude: number; phase: number }`; `lightAt(altitude): { day: number; sunset: number; night: number }` summing to 1; `lightName(now: Date): "day" | "sunset" | "night"`, self-contained so its source can run inline before first paint; `clockText(hour): string`.
- `type Layout`, `wide: Layout`, `tall: Layout`, `layouts: Record<Kind, Layout>`, `type Kind = "wide" | "tall"`.
- `depthOf(layout): { near(y), shift(y, camera), radius(y), size(y) }`.

- [ ] Clock tests: `2026-07-01T18:00Z` is 13:00; `2026-12-26T18:00Z` is 12:00; one minute either side of the 2027 spring and autumn changes is right; noon is day and midnight is night on the 21st of every month; sunrise on 21 June falls 5:15–6:30 and on 21 December 6:45–7:45; `lightName` agrees with the largest part of `lightAt` for every hour of the year sampled.
- [ ] Layout tests, both worlds: no two signs overlap, no sign overlaps the signpost, every sign lies inside the picture, plank pitch and sign height meet the Global Constraints at each named width, each project has one sign and each profile one plank.
- [ ] Port the prototype's final positions (resolve its patches; no patching at runtime). Implement, pass, commit.

### Task 4: The engine

**Files:** Create the remaining `src/world/*.ts` except `view.ts`, plus `src/world/tsconfig.json` relaxing index checks for pixel loops.

**Interfaces — Consumes:** Tasks 1–3. **Produces:** `startWorld(options: { canvas: HTMLCanvasElement; stage: HTMLElement; say: HTMLElement; kind: Kind; hourShift?: number; signal: AbortSignal }): Promise<World>` with `World = { frame(seconds): void; draw(): void; run(): void; pause(): void; stop(): void; pan(offset: number): void; point(id: ProjectId | null): void; toggleSun(): void; hourShift(): number; inspect: Inspect }`. `Inspect` exposes what the check page reads: residents, objects, signs, counts, and setters for hour and camera.

- [ ] Port the prototype's `engine6.js` behaviour by responsibility into the files above. Behaviour and drawing stay the same except where the spec differs.
- [ ] `frame` caps its step at 50 ms. When the average drawn frame interval passes 24 ms for two seconds, draw every other frame.
- [ ] Type-check with `tsc --noEmit`, no errors. Commit.

### Task 5: Check page and still pictures

**Files:** Create `dev/check.astro`, `art/stills.mjs`. Modify `astro.config.mjs` (inject `/check` in `dev` only).

- [ ] Port every prototype check, each logging `PASS`/`FAIL`: clock, sun tap and back, sleep, each robot kind, water, dig and repair, billboard, cloud rain, bruh rain, idle sun, buried card, hidden behind and in front, size by nearness, far slides less than near, links on signs at both pan ends, taps find shifted objects, close-up bruh, edge columns show no cut, frame time. Run for both worlds.
- [ ] Draw the six stills from the engine at a fixed calm moment (13:00, 18:30 in spring, 23:00) and save them as WebP, each under 120 KB.
- [ ] All checks pass; `pnpm build` output has no `/check`. Commit.

### Task 6: The page

**Files:** Create `src/components/World.astro`, `src/world/view.ts`, `test/view.test.ts`, `src/assets/fonts/jersey-15.woff2` and its licence. Modify `src/pages/index.astro`, `src/layouts/BaseLayout.astro`. Delete nothing the page still needs.

**Interfaces — Produces:** `focusSign(signs: {id; x; y}[], progress: {x: number; y: number}, view: {width; height}): ProjectId | null` (pure), `panKey(event: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey">): -1 | 0 | 1` (pure), `startView(root: HTMLElement): void`.

- [ ] Tests: `panKey` is 0 for any modified arrow; `focusSign` returns every sign at some scroll position in both worlds, including the last one at the very end.
- [ ] Markup: `h1` "Bryant Le", a list of 7 project links, `nav` "Social profiles" with 5 links, sun button, two arrow buttons, pause button, `aria-hidden` canvas. CSS alone positions links for each world, so they work before and without JavaScript.
- [ ] Light is picked by an inline script made from `lightName`; without JavaScript the day still shows.
- [ ] `startView`: starts the world when `prefers-reduced-motion` is off, aborts an unfinished start on swap, keeps the hour shift across swaps, fades the canvas in after its first frame, and leaves the still on any error. With reduced motion: still only, light refreshed each minute, sun button switches between day and night.
- [ ] Tracking code moves over unchanged. Favicon fallback code goes away with the remote icons.
- [ ] `pnpm check:portfolio` and `pnpm build` pass. Commit.

### Task 7: Prove it

- [ ] Look at the built page at 320, 390, 768 tall, 844 × 390, 1024 × 768, 1440 × 900 and 3440 × 1200, in day, sunset and night.
- [ ] JavaScript off, reduced motion on, one artwork file blocked, swap while loading, keyboard only.
- [ ] Measure download sizes against the limits.
- [ ] Update `README`/`CLAUDE.md` notes that no longer hold. One fresh reviewer reads the whole branch. Fix what they find. Commit.
- [ ] Hand over: real phones and other browsers need Bryant, through a preview link once pushing is approved.
