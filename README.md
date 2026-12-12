# Racing Line Simulator

A web tool for racing drivers to experiment with racing lines (entries, apexes and exits) and learn the most efficient way through a corner.

It is a static React + Vite + TypeScript app with no backend. It installs as a PWA and works offline trackside after the first visit.

Live site: **https://racing-line-simulator.pages.dev**

## Develop

```sh
npm install
npm run dev            # local dev server
npm run build          # production build into dist/
npm run preview        # serve the production build locally
```

## Checks

Every pull request runs these in GitHub Actions (`.github/workflows/ci.yml`). Run them locally before pushing:

```sh
npm run lint           # oxlint: file/function size limits, import rules, required doc comments
npm run typecheck      # TypeScript strict type check
npm test               # Vitest unit, property (fast-check) and component tests
npm run test:coverage  # same, with the 90% line coverage gate on src/core
npm run test:e2e       # Playwright on phone portrait, phone landscape, tablet and desktop
npm run size           # initial download must stay under 500 KB gzipped (run after build)
npm run docs           # HTML API docs from doc comments, into api-docs/ (see tools/api-docs)
npm run check          # everything above except E2E, in order
```

The first time you run E2E tests locally, install the browser with `npx playwright install chromium`.

## Hosting

Hosted on **Cloudflare Pages**, connected to this GitHub repo.

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Framework preset | React (Vite) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Node version | from `.nvmrc` |

- Every merge to `main` publishes to the live site.
- Every pull request gets its own preview link, posted on the pull request by Cloudflare.
- The page footer shows the branch and commit it was built from, so you can tell which version you are looking at.
- A custom domain can be added later in the Cloudflare dashboard (Pages project > Custom domains) without changing any code.
