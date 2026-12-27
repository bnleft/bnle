# The living pixel world: a new bryantleft.com

Status: draft for Bryant's approval. Nothing here is built into the site yet.

Working prototype (throwaway): https://claude.ai/artifact/LKYDhznLhG9msxZS88acxE

## What this is and why

bryantleft.com is a tidy list of links today. Bryant wants it to be much more creative and artistic: a place that feels alive, not a page about projects.

The new home page is one pixel-art seaside world. The deadpan Bruhs face is the sun, the name stands on a hill in stone letters, each project is a landmark with a sign planted next to it, and the social links hang on a wooden signpost. Robots and bruhs live there and go about their day. Everything can be poked.

It has two jobs, in this order when they clash:

1. A visitor can find out who Bryant is and reach any project or profile.
2. A visitor remembers the place and wants to show it to someone.

## Goals

- The world replaces the current home page at the same address.
- All 7 project links and all 5 profile links work with a mouse, a finger, a keyboard and a screen reader.
- The world follows real US Central time.
- It runs smoothly on an ordinary phone.
- Changing a logo, a link or a description means changing one file.

## Not part of this work

- Extra pages, a blog, a CMS or a contact form.
- Sound.
- Anything shared between visitors or saved between visits.
- Weather that follows real weather.
- Reworking the other pages Bryant owns, or `@bruhs/theme`.

## What it must never become

- **A game you must play to reach a link.** Links are visible without solving, waiting or discovering anything.
- **A page with a picture behind it.** No floating cards, panels, menus or headers over the world.
- **A world that invents brands.** Signs and landmarks use the real logos.
- **Bruhs with arms or legs.** They are only ever the round face.

## The world

The prototype is the reference for how everything looks and moves. If this document and the prototype disagree, this document wins.

### Places

| Landmark | Sign | What shows on hover or focus | Link |
|---|---|---|---|
| Brick studio with the logo billboard, arcade cabinet, charging docks | Left Automated (black) | Gaming studio | leftautomated.com |
| Macaroni arch over the water | macroni.app (black) | Desktop automation | www.macroni.app |
| Floating green cubes | bloxed.ai (black) | AI studio for Roblox | bloxed.ai |
| Peppermint windmill | mints.gg (wood) | TCG collections, prices, and deals | mints.gg |
| Observatory dome | Shapens (wood) | Robotics and agents lab | shapens.com |
| Giant open book with eyes | ogling.ai (wood) | Manga translation | ogling.ai |
| Beach hut | bruhs.dev (wood) | Home of bruhs.ai, Bruhs Design, and Outside | bruhs.dev |

- Left Automated is the umbrella for macroni.app and bloxed.ai. The three share black signs, and nothing else uses black.
- Shapens is its own lab. Ogling and Mints stand alone.
- The signpost holds GitHub, LinkedIn, X, Kaggle and Hugging Face, each with its icon.
- The tall world for phones is a simpler painting of the same place. It has no arcade cabinet, charging docks or beach hut; the bruhs.dev sign stands on the beach by a campfire instead. No new objects are painted for it.
- Only signs and planks are links. Tapping a building plays with the world and never leaves the page. Pointing at a building lights up its sign's description.

### Residents

- **Left Automated robots:** black, wearing the studio's logo as a face (cream eye, red eye, cream mouth).
- **Shapens robots:** white with a cyan visor, plus a robot dog.
- **Bruhs:** round, yellow, no limbs. They roll, hop, nap, sunbathe, read, sit by the campfire and ride a boat.

### Time

The clock is `America/Chicago`, for every visitor, with daylight saving handled. The sun rises and sets at roughly the real times for the season, at latitude 36. At night the moon takes its place with the same face and the real phase, windows light up, stars and fireflies come out, and about half of the bruhs out walking fall asleep.

Sunrise uses the sunset artwork.

### Depth

- Everything has a foot line. Characters pass behind what stands in front of them and shrink with distance.
- Near things slide further than far things as the view moves, and the view sways slightly so the layers never sit still.
- Past the edges of the picture, sky and ground continue as a mirror image, so panning never shows a cut.

### Things to find

| Do this | This happens |
|---|---|
| Tap the sun or moon | Time runs forward 12 hours; tap again to return to now |
| Tap a bruh | It stares and says "bruh." Five taps on the same one and everybody stares and the ground shakes |
| Tap a robot or the dog | It says something |
| Tap the ground | A hole. A Shapens robot flies over and repairs it |
| Tap near the buried spot twice | A card comes out of the sand |
| Tap the water | Ripples and splashes |
| Tap a cloud | Rain. Three clouds quickly and it rains bruhs |
| Tap the studio's billboard | It glitches and the whole world tips to the left |
| Tap empty sky | A shooting star |
| Type `bruh` or `left` | Bruh rain, or the tip |
| Do nothing for a while | The sun nods off |

### Desktop and phone

- **Wide screens:** the world is wider than the window and fills its height. It opens centred on the name. You move with the arrow buttons at the edges, the wheel or trackpad, or the arrow keys. Tabbing to a sign brings it into view.
- **Tall screens:** a separate, tall version of the same world that scrolls like a normal page.
- **Any touch screen, in either world:** the description of the sign nearest the middle of the screen shows by itself, because there is no hover. (The prototype does this only in the tall world.)
- **Short windows, such as a phone held sideways:** the wide world is never drawn less than 640 px high, so it scrolls down as well as sideways instead of shrinking until nothing can be read. (New.)
- **Very wide windows, beyond the world's own shape:** the world fits the width and scrolls down a little.
- The choice depends on the window's shape: narrower than 9:10 gets the tall world. Turning a phone or resizing across that line swaps worlds and keeps the same time and light. (The prototype chooses once, when it loads.)

## Ways to build it

Astro stays in all three; the question is what runs the world inside the page.

| | What it means | For | Against |
|---|---|---|---|
| **A. Our own small canvas module, in TypeScript** | Rework the prototype's engine into typed files inside the site | Already proven to look and move right; about 22 KB of code to download; no new library | We maintain our own drawing code |
| B. A 2D game library (Phaser or PixiJS) | Rebuild the world on a library's sprites and layers | Familiar tools, runs on the graphics chip | A much larger download, and the parts that make this special (every pixel of water, grass and ground reacting) still have to be written by hand |
| C. React with a canvas inside | Make the page a React app | Common way to structure interactive pages | Adds a library that helps with forms and lists, not with drawing pixels |

**Recommended: A.** Bryant asked whether the web framework has to change, and it doesn't. This is still his call to confirm by approving this document.

## How it is put together

### Files

Everything is inside `apps/portfolio/`.

```
src/data/links.ts            projects and profiles: name, link, description, icon, owner, landmark
src/components/World.astro   heading, links, sun button, arrows, pause button, still picture, canvas
src/world/                   the engine: one file each for clock, light, layout, depth and camera,
                             water and ground, residents, signs, things to find, and start-up
src/assets/world/            finished artwork the site downloads (wide/ and tall/)
src/assets/projects/         the real logos
art/                         artwork sources and the scripts that cut them up; never sent to visitors
src/pages/index.astro        becomes a thin page around World.astro
```

The prototype's engine is a guide, not code to paste in. It is a single dense file with positions patched in several places. In the site, positions live in one readable layout file per world, and each part above can be read on its own.

### One place for each fact

- `links.ts` feeds the HTML links, the painted signs and the descriptions.
- Each logo is one SVG in `src/assets/projects/`. The sign icon, the billboard and the robots' faces all follow from it. The billboard and robots draw the face from a few measurements (eye and mouth positions) kept in one spot next to the logo reference, because they move; if the logo changes shape, that spot changes too.
- Copy the current logos in: `leftautomated-logo.svg` from the Left Automated repo's `resources/` folder (new to this site), and the live bloxed.ai icon, which is newer than the `bloxed.svg` in this repo.
- **Change from today:** the site now loads project icons from each project's own website, with a copy as backup. The new site uses only its own copies, because the canvas can't read pixels from other sites safely. When a project's logo changes, its file here has to be replaced.
- Sign letters are hand-drawn pixel shapes and today cover only the letters in the current names. The site needs a complete set of letters, digits, `.` and `-`, so a new project can't come out blank.

### Real page underneath

- The HTML arrives with the heading "Bryant Le", every link, and the descriptions as real text. The canvas is decoration on top, hidden from screen readers.
- Links are positioned over their painted signs and stay there as the view moves.
- **Before the world is ready:** a still picture of the world with signs painted in, in the matching light (day, sunset or night). The living version fades in over it.
- **Without JavaScript, or if the world fails to start:** the daytime still picture and all links stay and work.
- **With reduced motion switched on:** the still world in the right light for the time, updated each minute. No sway, no characters moving, no tipping, shaking or falling bruhs. The sun button switches the light at once, and hovering still shows descriptions. (The prototype only draws one frame here, so this is new work.)
- A small pause button in the same pixel style as the arrows stops all movement, for anyone who finds it distracting. (New.)

### Links and visits

- Links keep `target="_blank"`, `rel="noopener noreferrer"`, `data-link-type` and `data-destination`, and the existing Vercel "Outbound click" tracking for normal and middle clicks. Destination names stay as they are, so history continues; Left Automated is recorded as `leftautomated.com`.
- Page visits, sitemap, favicon, title and meta description stay.

### Look and code rules

- The world has its own colours and the pixel font Jersey 15 (free licence, include the licence file). It is cut down to the letters needed: about 6 KB.
- `pnpm check:portfolio` must pass, including the Bruhs theme lint. The world's own colours live in its stylesheet and engine files rather than as Tailwind classes; any exception to the lint is marked on its line with the reason.

## Limits to stay within

| | Limit | Prototype today |
|---|---|---|
| Artwork, one world only | 700 KB | 509 KB wide, 631 KB tall |
| Engine code, compressed | 30 KB | 22 KB |
| Links usable | from the first paint, before artwork arrives | not yet |
| One drawn frame on a laptop | 12 ms | about 6 to 12 ms on a busy Mac |
| Phone | steady 30 frames a second or better on a three-year-old phone | not measured |

- Only the matching world's artwork is downloaded.
- Drawing stops when the tab is hidden or the world is off screen, and only the rows on screen are simulated.
- If frames are regularly too slow, the engine drops to half the frame rate before it stutters.

## Sizes for fingers and eyes

- Every sign: at least 44 px tall to tap at 360 px wide and up, and at least 40 px at 320.
- Signpost planks are too close together today: about 24 px apart on a 390 px phone and about 19 px at 320. Make the signpost about one and a half times bigger in the tall world, which gives at least 36 px at 390 and about 30 px at 320. In the wide world, planks need at least 36 px at its smallest height of 640 px.
- The signpost is part of the painting, so this means repainting the ground around it. It may cover scenery and the path may move, but it may not cover another sign or the name.
- Descriptions never leave the screen; long ones wrap to two lines on phones.
- Text on signs, planks and descriptions reads clearly in day, sunset and night light.

## Artwork

- The scenes were made with an image generator, then cut into ground, objects, sky, clouds and foreground plants by scripts, in three lights each.
- Bring the finished scenes, cut-out maps and scripts into `apps/portfolio/art/`, tidied so one command rebuilds everything in `src/assets/world/`. The sources are about 20 MB as PNG; store them as lossless WebP to shrink that.
- **They currently sit in a temporary folder on Bryant's Mac that a restart can clear. Copying them is the first step of the build.** The finished, cut-up artwork is also inside the prototype, so a loss would cost the sources, not the look.

## How we know it works

The site has no tests today. Add only what this needs:

- **Automatic checks, no new library** (Node's built-in test runner, run by `pnpm check:portfolio` so the existing GitHub check covers them; that job names no Node version today, so set one that can run TypeScript directly): Central time across daylight saving changes, day and night at known dates, every project and profile present once with a valid link and logo, every letter in every name drawable, and signs neither overlapping nor leaving the picture in either world.
- **A development-only check page** that replays the prototype's checks: each thing to find, depth order, links sitting on their signs at both ends of the pan, no visible cut at the edges, and frame time.
- **By hand before launch:**
  - a real iPhone and a real Android phone, through a Vercel preview link
  - Safari, Chrome and Firefox
  - keyboard only, and VoiceOver
  - reduced motion on, JavaScript off, and a slow connection
  - widths 320, 390, 768 (tall and wide), 1440 and 1920

It goes live only after Bryant has seen the preview on his own phone. Work happens on a branch, and undoing it is reverting that one merge.

## Left to the builder

- How the engine is split inside `src/world/`, and names of things.
- Exact still-picture format and how the light is picked before first paint.
- Whether the slow-device fallback also drops small effects.
- Exact positions, as long as the size and overlap rules hold.

## Calls made while writing this, for Bryant to check

1. Descriptions follow the current site, except Shapens, which becomes "Robotics and agents lab".
2. Project icons come from this repo and no longer from each project's website.
3. There is a small pause button on screen.
4. Sunrise reuses the sunset artwork.
5. On a laptop, the opening view is centred on the name, so the beach on the right and part of the studio on the left need a pan.
6. The signpost gets bigger, most of all on phones, and the ground around it is repainted to fit.
7. The phone world keeps its simpler painting, without the arcade, docks and beach hut.
8. A phone held sideways gets the wide world at a readable size, scrolling both ways.

## Changes after the first build (2026-12-26)

Bryant asked for a check with Gemini and Nano Banana 3, approved four changes, and asked for buildings to be bigger next to the characters.

1. **Scale:** the wide world has 1.5 times as many pixels each way (1488 by 567). Characters keep their detail and are about a third smaller next to buildings. The tall world keeps its size, which was already right.
2. **The name:** bigger, brighter stone letters in the wide world, with nothing in front of them. The windmill moved down the hill, and the polishing robot stands behind the letters.
3. **The opening view:** on a 16:10 laptop every sign except bruhs.dev is whole, and so are the studio, cubes, arch, dome and book. This replaces point 5 above; only the beach needs a pan.
4. **Characters:** softer outlines, more shading and shadows on the ground. Bruhs turn around instead of piling up.
5. **Light:** land, buildings and characters change with the hour, not only the sky. The sun and moon have beams.
