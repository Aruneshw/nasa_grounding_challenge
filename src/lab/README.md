# Lunar ESD Testing Lab — editable circuit workbench

This is the additive `/lab.html` lab. The original simulator at `/` keeps its existing scene, solver, data, selection and storage. The lab reuses the production `Viewport` component read-only through `Scene.tsx`; it does not import or modify the original page CSS or state.

## Run locally

From `/media/aruneshwaran/ssd/nasa`:

```sh
npm run build
bash start-lunarlab.sh --no-open
```

- Original simulator (unchanged): <http://127.0.0.1:4173/>
- Repaired lab: <http://127.0.0.1:4173/lab.html>
- Developer server: `npm run dev -- --port 5173`, then `/lab.html`
- Doctor: `node src/lab/doctor.mjs`

Tests (the browser tests expect the built server above to be listening on 4173):

```sh
node --import tsx --test src/lab/tests/physics.test.ts
node --import tsx --test src/lab/tests/repair-workspace.test.ts
node src/lab/tests/repair-browser.mjs
npm test
node tests/interiors.mjs
node tests/inspection-modes.mjs
node tests/upgrade.mjs
node tests/workflow.mjs
sha256sum -c src/lab/evidence/repair/original-hashes.txt
```

Evidence from the repair run is under `src/lab/evidence/repair/`: `before.png`, the recorded baseline failure, and `after-workbench.png`, `after-solved-physical.png`, `after-solved-schematic.png`, `after-knee-section.png`, `after-comparison.png`, `after-comparison-voltage.png`, `after-tablet.png`, `after-mobile.png` and `browser-result.json`. The browser run uses headless Chrome; that is not a claim of native Windows/RTX or physical-touchscreen verification.

## Use the workbench

1. Open `/lab.html`. The working example is concept C: bus bonds plus a dedicated equalizer.
2. In **Physical workbench**, drag a component from the palette onto the canvas (mouse or touch). Components have a draggable body and two distinct `a`/`b` pin targets. Drag between pins, or tap one pin, add right-angle bends on blank canvas, and tap the destination pin.
3. Use **Schematic** for the same electrical graph with an independent placement/route layout. Moving or rotating a part does not change the graph. Wires preserve their electrical endpoints and own routed waypoints per view.
4. Select a wire to edit its finite resistance, reconnect it, or delete it. Select a component to edit its value, terminal assignment or open/finite state. Undo/redo covers electrical and layout edits.
5. Run **Run simulation**, then scrub the shared time cursor, step events, play at 0.1×–1×, or click either plot. Conventional-current dots are driven only by the solved branch current: they reverse with sign and disappear below 1 pA or on an open branch. Dots indicate conventional current, not electron speed. Voltage and node charge are separate readings.
6. Use **Test** for scenario timing and faults. Research controls (faults, provenance, uncertainty, step sensitivity, solver settings, bounded sweeps, snapshots and CSV) are revealed by **Research / Advanced**. Any topology, component-value or scenario edit marks existing traces **STALE**; STALE results never feed the 3D overlay, animation or normal plots. Layout-only moves do not invalidate physics.
7. Compare A/B/C/D with the same scenario. **Matched signed initial charge** and **Matched initial voltage** are labeled separately; the latter changes charge and energy. D's capacitor is explicitly between `bus` and `lander`, with separate stages/destination in the seed explanation. No concept is preselected as a winner.
8. Save uses `lunar-esd-lab-v2`. Version-1 lab data is read as a fallback and is left in place; the first v2 save does not destroy it. Stored run inputs are validated and rerun; stored traces are never trusted as measurements. Export circuit JSON, view SVG, generated SPICE, solver netlist, probe CSV, comparison report and exact run.

The lander/handle is a labeled **proxy** drawing because no detailed lander asset is installed. The suit geometry, part registry, detail builders, orbit/selection and section-cut machinery come from the production viewport.

## Reproduce the capacitor comparison

1. Open `/lab.html`; concept C is the working example.
2. Select **glove** in Mapped terminal (or click the suit/terminal in 3D). Select branches by clicking their symbols.
3. Click **Run simulation**, scrub the time cursor and enable **Solved voltage**.
4. Click **Run A/B/C/D comparison**. All four use the current scenario. Curves come from the worker, not the reference image.
5. Compare pre-touch glove−lander voltage, peak conductive branch current, the time staying below the team-authored threshold, and the dt/2 peak difference. Read the peak branch and time.
6. In Test → Edit scenario, choose **Matched initial voltage**. This resets seed initial states across concepts; charge/energy then differ. Run A/B/C/D again. D is not hard-coded to win. In the bundled test both matched-charge and matched-voltage D have more pre-touch residual magnitude than C.
7. Export the comparison, trace CSV, exact run and generated SPICE.

All numerical inputs are synthetic illustrations, not measured lunar values. The 1,000 V comparison threshold is an editable screening criterion, **not a safety threshold**. NASA's challenge page is context only:
https://www.nasa.gov/directorates/stmd/prizes-challenges-crowdsourcing-program/center-of-excellence-for-collaborative-innovation-coeci/lunar-grounding-challenge/

`lap.jpeg` supplied the three-pane Build layout and Build/Formula/Test/Compare navigation. `labui.png` was inspected as a reference depiction. Neither supplies numerical traces or measured material/heatmap data.

## Changed files and isolation

Everything below lives under `src/lab/` plus the additive HTML entry. The only original file modified is `vite.config.ts`, whose additive `build.rollupOptions.input` registers both `index.html` and `lab.html`.

- New root file: `lab.html`.
- Repair implementation: `workspace.ts`, rewritten `Editor.tsx`, rewritten `Scene.tsx`, `repair.css`, `spice.ts`, `schema.ts`, `solver.ts`, `storage.ts`, `seeds.ts`, `main.tsx`, `Chart.tsx`, `backend.ts`, `worker.ts`, `formulas.ts`, `extensions.ts`.
- Repaired tests: `tests/repair-workspace.test.ts`, `tests/repair-browser.mjs`; `tests/physics.test.ts` remains, and the obsolete `tests/browser.mjs` is now a compatibility entry point that forwards to the repair acceptance suite.
- Evidence and design records: `evidence/repair/` and `design/`.

`Scene.tsx` imports `Viewport`, `newProject` and `partsFor` read-only, maps lab terminals to suit regions, and builds its own project/parts/sample props. It does not import the original stylesheet or write original storage. Geometry and material instances stay inside the production viewport; the lab only supplies selection, section and solved-potential props.

Rollback: remove the `input` field from Vite configuration, remove `lab.html` and `src/lab/`, and rebuild. Do not remove original project data or local storage. The original entry remains functional.

## Data model and editor contracts

`Editor.tsx` → `workspace.ts` graph/layout helpers → `schema.ts` bounded types/validation → `solver.ts` canonical compilation → `backend.ts` worker boundary → `Run` snapshots + metrics → `Chart.tsx`, `Scene.tsx`, storage and exports.

- A circuit has 2–24 terminals and up to 96 components. Every component has two distinct electrical ports `a`/`b`; terminals are explicit junctions. Every component value and wire has a bounded finite resistance/capacitance. There are no hidden ideal shorts or implicit grounds.
- A new editor part creates private pin nodes `<id>-a`/`<id>-b` with an explicitly labeled editable 1 pF self capacitance. Those pins must be wired before a run; amber rings and the result state show unconnected pins. Preset components keep their legacy pin-to-terminal leads, which are rendered as logical leads without changing old physics.
- `workspace` version 2 is optional. It stores independent `physical` and `schematic` placements (`x`, `y`, `rotation`), and explicit connections (`from`, `to`, finite `resistance`, per-view orthogonal waypoints). Older version-1 circuits without a workspace remain valid and get a derived workspace when edited.
- The graph is one electrical graph. Moving a part only edits placement. Reconnecting/removing changes endpoints; deleting a part removes its incident wires. Electrical fingerprints exclude layout so a move does not invalidate a solved run.
- Undo/redo is project-level for circuit/scenario edits; layout drags are committed on pointer-up. Pointer capture and inverse SVG CTM keep mouse/touch coordinates correct under zoom and canvas scroll.
- Formula mode is data-only: choose a supported equation, leave exactly one value blank, enter numbers with compatible units, preview a topology-labeled candidate and apply it to a copy. No expression is executed.
- Templates are flat, data-only assemblies with named terminals. Hierarchical expressions, scripts and arbitrary imported netlists are rejected.

## Solver and animation

The worker solves `C dv/dt + G v = I` with finite positive self capacitances, mutual-capacitance stamps and backward Euler. Charge initialization solves `C v = q`; voltage initialization computes `q` from the matrix. They are alternatives, never both. Current sources remove charge at `a` and add it at `b`; self capacitances refer to the mathematical electrostatic datum, not conductive Earth.

Explicit wires are lowered as finite 1 Ω branches between their pin nodes. They are **not** ideal merged SPICE nodes. Their two endpoint pin capacitances and the finite resistance are explicit editable approximations; stiff wires can require smaller steps and produce energy/charge warnings. The browser animation uses only solved branch current and its sign. `open`/near-zero branches show no flow.

Finite switching splits integration at events and records pre/post snapshots. Capacitor current at an event instant is UNSUPPORTED rather than a fabricated zero. Backward Euler dissipates energy; the run reports energy residual and charge balance and warns when either exceeds the configured relative scale. A dt and dt/2 integration reports relative peak difference; >2% is a warning, not proof of convergence. The thesis is screening, not arc inception, fields, plasma, thermal or flight/human safety.

Threshold metrics are glove−lander over `[0, touch]`; first crossing and “stayed below until touch” remain separate. Peak is the largest absolute conductive branch current over `[0, end]`, including initial bonding and later events, with the exact branch and time. `NOT RUN`, `FAILED`, `NOT REACHED`, `UNSUPPORTED` and **STALE** are explicit. There are no PASS/safe badges.

Generated SPICE is produced from validated data only, for static-capacitance RC and finite/resistance/current event schedules. It is not executed or imported by the application. Changing-capacitance scenarios are rejected explicitly rather than silently omitting C-step events. Native ngspice is not installed, so generated SPICE has not been run against ngspice here.

Limits: 24 terminals, 96 components, 128 events, 12,000 requested steps (24,000 refined), 12 s per numerical pass, 30 s worker timeout, 12 MB import, 40 stored runs, bounded wire waypoints. Imported traces are discarded and recomputed from validated inputs. Browser quota errors are surfaced.

## Future adapters

A separately validated field workflow can supply a provenance-bearing capacitance matrix with geometry version, terminal order and uncertainty. Validate symmetry, positive definiteness and units before use; do not label it as the current RC visualization. For ngspice, implement `SolverAdapter` behind a local service accepting only validated typed graphs, emit whitelisted syntax, use an isolated process with time/memory limits, and disable shell/control scripts. The adapter is optional and must not affect `/` or the RC-worker fallback.
