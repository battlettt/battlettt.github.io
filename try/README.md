# Try-it-here demos

`try.js` draws the dialogs. Each engine is built from the project's own source, so the demo gives the same answers as the real tool:

- `smishield.engine.js`, `smishield.model.json`: smishield `src/` bundled with esbuild, and `docs/model.json`
- `scout.engine.js`, `scout.catalog.json`: model-scout `app.js` (pure functions only, `document` hidden) and `catalog.json`
- `playlist.engine.js`, `playlist.sample.json`: playlist-analyzer `docs/app.js` up to its UI section, and `examples/mixed-bag.json`
- `company.engine.js`: fake-company-in-a-box `packages/engine/src/generate.ts` bundled with esbuild
- Desk Orbit has no engine here: the dialog shows `print-lab/desk-orbit/index.html`, a copy of the project's `software/demo/index.html`
- `warden.rules.json`: plugin-warden `LINE_RULES` exported from Python

Rebuild a file when its project changes.
