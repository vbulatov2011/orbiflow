# Orbiflow

Interactive 2D orbifold flow and symmetry explorer — incompressible orbifold Navier–Stokes fluid jets, tilings, weaves, geodesics, 3D surfaces, unfolding animations, and Fenchel–Nielsen pairs-of-pants cuts, built into a zero-runtime-dependency single-file HTML app.

- **GitHub Pages:** https://yaroslavvb.github.io/orbiflow/ (simplified pairs-of-pants view: https://yaroslavvb.github.io/orbiflow/simple.html)
- **Spacesheep:** https://spacesheep.dev/@yaroslavvb/orbiflow
- **Telemetry:** https://fn-telemetry.mathornament.workers.dev/

## Repository Layout

```text
orbiflow/
├── package.json              # npm scripts and esbuild devDependency
├── AGENTS.md                 # Delivery, 60 Hz/120 Hz, and rendering invariants
├── QUALITY_GUIDELINES.md     # Five mandatory perceptual quality gates
├── data/                     # Orbifold catalogs & supported-surface fixtures
│   ├── famous-orbifolds.json
│   ├── famous-own.json
│   └── supported-surfaces.json
├── cards/                    # Surface story/history cards (*.json, links.json, BRIEF.md)
├── src/                      # Application source (ES modules, CSS, HTML templates, COI SW)
│   ├── page.js               # Main entry (frame-clock.js MUST stay first import)
│   ├── orbiflow-coi-sw.js    # Optional ?coi=1 COOP/COEP service worker for iPadOS CriOS
│   └── vendor/               # Self-contained vendored math, motion, sym, zipper & folding modules
├── tools/                    # Build pipeline, browser checks, perceptual audit, and perf harnesses
│   ├── build.mjs             # Unified single-file HTML bundler (esbuild, no MathJax)
│   ├── lib/                  # Shared esbuild & Playwright resolvers
│   ├── check.mjs             # Full headless Chrome end-to-end verification suite
│   ├── jitter-120hz-check.mjs
│   ├── perceptual-audit.mjs
│   └── perf/                 # Desktop, Safari, iOS, Android, stepped-cost & fleet benchmarks
├── test/                     # Node built-in unit tests (node --test)
└── docs/                     # Canonical built output served by GitHub Pages
    ├── index.html
    ├── simple.html
    ├── orbiflow-coi-sw.js
    ├── simple.png
    └── .nojekyll
```

## Requirements

- **Node.js >= 20** (ESM, `node:test`, zero runtime npm dependencies)
- **esbuild** for bundling (`npm install` or cached `npx` esbuild)
- **Playwright + Google Chrome** for browser verification (`check.mjs`, `test:120hz`, `audit:perceptual`, `perf:desktop`) — resolved via `PLAYWRIGHT_MJS`, local `node_modules/playwright`, or `~/.cache/codex-runtimes/...`

## Common Commands

```bash
# Build canonical docs/{index.html,simple.html,orbiflow-coi-sw.js}
npm run build

# Fast incremental single-file build for perf branches (default: /tmp/orbiflow-app.html)
npm run build:app -- --out /tmp/orbiflow-app.html

# Unit tests (pure Node, no browser needed)
npm test

# End-to-end browser verification suite (supports --filter <substr>, --list, --jobs <n>, --url <url>)
npm run check

# 120 Hz smoothness, layout-thrash, and CriOS COOP audit
npm run test:120hz

# Five perceptual quality gates (analytic Jacobian sweep, live Metal audit, live telemetry)
npm run audit:perceptual -- --analytic --live --telemetry

# Performance benchmarks
npm run perf:desktop
npm run perf:safari -- --trace core
npm run perf:safari:stepped -- --trace all
npm run perf:ios
npm run perf:android
```

## Runtime Console API

The page exposes `window.orbiflow` (with a compatibility alias `window.fn = window.orbiflow`) for inspection, scripted gestures, sync/fidelity meters, and perf traces (`window.orbiflow.state()`, `window.orbiflow.sync.get()`, `window.orbiflow.fidelity`, `window.orbiflow.perf`, `window.orbiflow.skipLog`).

## Deployment

Pushes to `main` touching `docs/**` deploy automatically via `.github/workflows/pages.yml` (`docs/.nojekyll` disables Jekyll). See [AGENTS.md](AGENTS.md) for full delivery, Spacesheep mirroring, and performance invariants.
