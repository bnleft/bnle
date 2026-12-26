# bryantleft.com

One page: a living pixel world by the sea, in Bryant's US Central time. The projects are signs in it, and the social profiles hang on a signpost.

```bash
pnpm dev      # http://localhost:4321
pnpm check    # lint, format and unit tests
pnpm build
```

- **Change a project or profile:** `src/data/links.ts`. Where a sign stands is in `src/world/layout.ts`. Then redraw the still pictures, as below. A test reminds you.
- **Check the world:** with `pnpm dev` running, open `/check?wide` and `/check?tall`. Every line should say PASS. This page is not in the build.
- **After changing how the world looks:** `node art/stills.mjs` redraws the still pictures. Visitors see those while the world loads, or when they asked for less motion.
- **New artwork:** see [`art/README.md`](art/README.md).
