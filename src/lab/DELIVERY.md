# Delivery — repaired Lunar ESD Testing Lab

## Entry points and run commands

- Original simulator: <http://127.0.0.1:4173/> (unchanged behaviour).
- Repaired lab: <http://127.0.0.1:4173/lab.html>.
- Build: `npm run build` from `/media/aruneshwaran/ssd/nasa`.
- Serve: `bash start-lunarlab.sh --no-open`.
- Physics: `node --import tsx --test src/lab/tests/physics.test.ts`.
- Graph/wire/SPICE: `node --import tsx --test src/lab/tests/repair-workspace.test.ts`.
- Browser acceptance (server must already be running): `node src/lab/tests/repair-browser.mjs`.
- Original regression: `npm test`, `node tests/interiors.mjs`, `node tests/inspection-modes.mjs`, `node tests/upgrade.mjs`, `node tests/workflow.mjs`, `sha256sum -c src/lab/evidence/repair/original-hashes.txt`.

## Reproduced failures before the repair

`evidence/repair/before.png` and `reproduction.json` record the live `/lab.html` before changes:

- Added capacitor: **0** distinct pin targets.
- Physical-view controls: **0**.
- Rotation controls: **0**.
- Added component retained private `<id>-a` / `<id>-b` names but offered no way to wire them.
- The lab scene used a low-detail local build (`buildExterior(..., 0)`) rather than the production `Viewport`; no independent physical/schematic layouts, wire bends, reconnect, solved-current animation or stale-result handling.

## Changed files

- Additive original change: `vite.config.ts` registers `lab.html` alongside `index.html`.
- New root entry: `lab.html`.
- Repair implementation under `src/lab/`:
  - `workspace.ts` — workspace version 2, pin graph, placements, explicit connections, lowering, electrical fingerprints.
  - `Editor.tsx` — physical/schematic canvas, artwork/symbols, palette drag, body/pin targets, routing, reconnect, rotate, delete, pointer capture, zoom/pan, SVG export, solved-current animation.
  - `Scene.tsx` — isolated adapter over the production `Viewport`; mapped terminals, real suit detail builders, section/explode/frame controls and solved-potential overlay.
  - `repair.css` — scoped circuit-first layout, production viewport sizing, mobile/tablet workbench scroll and research visibility.
  - `main.tsx` — repair orchestration, research controls, history, stale invalidation, probes/playback, wire inspector, exports, formula templates.
  - `schema.ts`, `solver.ts`, `storage.ts`, `seeds.ts`, `spice.ts`, `Chart.tsx` — bounded workspace validation, explicit-wire lowering, warning metrics, v2/v1 storage, generated SPICE and unsynchronised-sample gaps.
  - `tests/repair-workspace.test.ts`, `tests/repair-browser.mjs` — new repair acceptance; `tests/browser.mjs` now forwards to the repaired suite instead of asserting the replaced controls.
  - `README.md`, `DELIVERY.md`, `design/review.md` — this documentation.
- Evidence: `src/lab/evidence/repair/` (`before.png`, `reproduction.json`, `original-*.txt`, `unit-tests.txt`, post-repair screenshots and `browser-result.json`).
- No dependency, lockfile, original solver, original scene, original CSS, original storage or original test changes.

The lab imports `Viewport`, `newProject` and `partsFor` read-only. It creates its own project/parts/sample props and does not write original storage. The lander/handle remains an explicitly labelled proxy because no detailed lander asset is installed.

## Actual verification results

### Build

`npm run build` passes TypeScript and Vite. The existing three.js large-chunk warning remains.

### Physics and graph tests

- Original lab physics suite: **7/7 pass**. Covers analytic two-body RC, effective capacitance, isolated patch charge, mutual-capacitance charge conservation, finite switching, malformed imports, formula units and deterministic repeated A/B/C/D.
- Repair graph suite: **5/5 pass**:
  1. Pin connections survive placement/rotation; independent layouts; reconnect/delete changes physics.
  2. Validation rejects absent pins and malformed placements.
  3. Generated SPICE is data-only; changing-C export is explicitly rejected.
  4. A finite 1 Ω-wire RC follows the two-capacitor analytic decay within **1.5%** at one time constant and conserves charge to the asserted tolerance.
  5. Open branch current is exactly zero; current-source sign reversal appears in solved samples.
- Capture: `evidence/repair/unit-tests.txt` (12 test groups total).

### Browser acceptance (headless Chrome/SwiftShader)

`repair-browser.mjs` passed all 22 checks, including:

- Mouse palette drag; five pin-to-pin wires; right-angle waypoint; wire probe selection; editable wire resistance; reconnect; delete; undo.
- Private-pin copy without duplicating original wires.
- Move after wiring, rotation, and shared graph across independent physical/schematic placements.
- Undo/redo; screen-to-canvas move, insertion and bend at non-unit zoom.
- Finite switch trace; animated direction at the shared cursor; reopened branch stops flow; stale edits hide animation.
- Generated SPICE download for a static-C scenario.
- v2 save/reload restores inputs; an edited saved run remains **STALE**; v1 fallback is read and preserved when v2 is written.
- Chromium touch emulation: palette drag, pin taps and pin-to-pin touch drag.
- Production `Viewport` knee geometry, mapped `leftjoint`, section plane and offset.
- Real A/B/C/D worker comparison, plus a separate matched-voltage rerun that changes the D result rather than only the label.
- Formula solve plus explicitly labelled resistive template.
- Bounded two-run sweep.
- Fault event seeded behind Research.
- Tablet and mobile layouts: no page-level horizontal overflow; only the canvas scrolls locally.

Capture: `evidence/repair/browser-result.json`, `after-workbench.png`, `after-solved-physical.png`, `after-solved-schematic.png`, `after-knee-section.png`, `after-comparison.png`, `after-comparison-voltage.png`, `after-tablet.png`, `after-mobile.png`.

### Original simulator regressions

- `npm test`: **16/16 pass**.
- `tests/interiors.mjs`: pass.
- `tests/inspection-modes.mjs`: pass.
- `tests/upgrade.mjs`: pass (heatmap/upgrade workflow).
- `tests/workflow.mjs`: pass, including save/reopen, exports, section/explosion/transparency/isolation/orthographic, responsive layout and offline/CPU fallback.
- `sha256sum -c src/lab/evidence/repair/original-hashes.txt`: all captured original source and public demo files **OK**.

Captures: `original-unit.txt`, `original-interiors.txt`, `original-inspection.txt`, `original-heatmap.txt`, `original-workflow.txt`, `original-integrity.txt`.

### Example comparison values (synthetic, not safety evidence)

Bundled matched-charge, pre-touch glove−lander:

| Concept | Voltage |
|---|---:|
| A no mitigation | −4.167 × 10⁴ V |
| B frame tether | −3.818 × 10⁴ V |
| C bus + resistor | −3.155 × 10⁻² V |
| D bus + capacitor + resistor | −6.225 × 10² V |

Matched-voltage D is −4.155 × 10³ V versus C −3.471 × 10⁻² V. D is not hard-coded to win. All seed values are synthetic illustrations; the 1,000 V criterion is editable and is not a safety threshold.

## Explicit gaps / unverified

- Native **ngspice is absent**. Generated SPICE is validated/exported but has not been run against ngspice. The browser RC worker is the only executed backend.
- Explicit wires are finite 1 Ω branches with explicit 1 pF lead capacitances, not ideal merged nodes. Very stiff wire/capacitance combinations can require smaller steps; the solver warns on charge/energy residual and peak step sensitivity.
- Physical touchscreen hardware was not tested. Touch verification uses Chromium CDP touch emulation, not a physical device.
- Native Windows, Intel/Mesa and RTX 3050 rendering were not tested. Browser evidence uses headless Chrome/SwiftShader.
- Sustained arcs, fields, plasma/sheath, dielectric breakdown, thermal effects and human/flight safety are not modelled.
- The lander is a labelled proxy; insulating-region equipotential assumptions remain approximations.
- Generated SPICE does not support prescribed capacitance-step scenarios; export rejects them explicitly rather than dropping events.

No claim of NASA approval, flight readiness, measured lunar data or human safety is made.
