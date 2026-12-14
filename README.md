# Racing Line Simulator

A web tool for racing drivers to experiment with racing lines (entries, apexes and exits) and learn the most efficient way through a corner.

It is a static React + Vite + TypeScript app with no backend. It installs as a PWA and works offline trackside after the first visit.

Live site: **https://racing-line-simulator.pages.dev**

- Requirements and plan: [Racing Line Simulator: Requirements and Plan](https://docs.google.com/document/d/1AIlZYEjW07tTlM65ehOj4SpvQZB-m4hGiKMxdCIfgbU/edit)
- Task tracker: [project tracker sheet](https://docs.google.com/spreadsheets/d/1BDr05COBBJ1oBBJ7eISdLcp7ycWeyZgWCrwU2cgBBCg/edit)

## Module map

The code is split by category (NFR-11). Each category has one entry point (`index.ts`) and one typed contract (`contract.ts`). Code in another category imports only the entry point, through its alias, so any implementation can be swapped without touching its callers (NFR-12). Lint enforces both rules.

| Folder | Alias | What lives here | Contract |
| --- | --- | --- | --- |
| `src/core/units` | `@core/units` | SI unit types and angle helpers | (shared types) |
| `src/core/contract` | `@core/contract` | The one contract every physics component implements | `PhysicsComponent<Input, Output>` |
| `src/core/geometry` | `@core/geometry` | Track spec (or raw samples) in; sampled centreline with slope, cross-slope profile, vertical curvature and grip per sample, edges and corners out (TRK, SIM-6) | `TrackGeometryBuilder` |
| `src/core/vehicle` | `@core/vehicle` | Car types and baselines loaded from `presets/vehicles.json` (CAR) | `VehicleParams` |
| `src/core/line` | `@core/line` | Racing line through the track: default placement points, and the path solver that finds the least-bend line through them (LINE) | `LineGenerator` |
| `src/core/solver` | `@core/solver` | Speed, time, G, pedals and steering along a line: point mass, quasi-steady-state sweeps, samples every 0.1 m, named start and finish mode (SIM, SIM-8) | `SpeedSolver` |
| `src/core/grip` | `@core/grip` | Swappable tyre grip models; v1 is the friction circle with downforce (SIM-7) | `GripModel` |
| `src/core/scoring` | `@core/scoring` | Run summary for the outcomes strip (SCORE-1); run versus optimal from M4 | `RunSummary`, `Scorer` |
| `src/render` | `@render` | SVG drawing layers for the track view, and the one projection every tap, drag and on-map button converts through (VIZ, VIZ-9) | `LayerProps<Data>`, `Projection` |
| `src/ui` | `@ui` | Editor controls and panels | `ControlProps<Value>` |
| `src/storage` | `@storage` | The one storage interface every save goes through, the versioned save format, the on-device implementation, and stored images such as background photos, referenced from saves by asset id (PREF-2, PREF-8, TRK-9, TRK-13) | `ScenarioStorage` |
| `src/state` | `@state` | The single serializable scenario store (track, selection, units) and hooks that derive geometry and the line | `ScenarioState` |

Rules of the road:

- `src/core` is pure TypeScript: no React, DOM, rendering, UI or state imports (NFR-10). All units inside it are SI.
- The line, solver, scoring and run drawing read only sampled track geometry; element references are optional labels (NFR-14). A lint rule keeps the element list inside geometry, state and the editor UI, and `src/core/solver/raw-samples.test.ts` runs them on raw samples.
- Solver golden files live in `src/core/solver/__golden__/`. If a change moves them on purpose, update them with `npx vitest run -u src/core/solver/golden.test.ts` and say why in the pull request (NFR-6).
- Taps, drags, hit tests and on-map buttons convert between screen and track positions only through a `Projection` (VIZ-9), never through the 2D view transform, so a 3D camera can replace the top-down view. Every projection passes `describeProjectionContract`.
- Saves go only through a `ScenarioStorage` (PREF-8), never straight to local storage, so cloud saves can be added in v2. Every storage passes `describeStorageContract`. Saves carry a format version (TRK-9): when the saved shape changes, raise `SAVE_FORMAT_VERSION`, add an upgrade step in `src/storage/format.ts`, and add a frozen fixture for the new version beside `src/storage/__fixtures__/scenario-v1.json`.
- App files (`.rlsim`, TRK-19) wrap the same versioned saves in an envelope with its own version (`APP_FILE_VERSION` in `src/storage/app-file.ts`); a frozen fixture sits beside the save fixture. Built-in scenario presets are `.rlsim` files in `presets/scenarios/`, bundled at build time; see `presets/README.md`.
- Every physics component passes the shared contract suite (`describePhysicsContract`) plus its category's own suite.
- Files stay under 250 lines and functions under 50 (NFR-11).
- Every function, interface and type has a doc comment covering purpose, inputs, outputs and units, and every function body is commented step by step (NFR-13).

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
npm run test:perf      # NFR-1 timing checks (*.perf.ts), run without coverage so timings are real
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
