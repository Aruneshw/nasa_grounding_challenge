# Observed verification — 2026-12-02

## Environment actually exercised

- **Parrot Security 7.4 (echo), Debian 13.6**, Linux.
- Node **22.23.4**, npm **10.9.9**.
- Chromium via installed Google Chrome, headless Playwright.
- Reported graphics: **ANGLE / Vulkan / SwiftShader Device (Subzero), software renderer**.
- CPU-only mode, low mesh detail, reduced pixel ratio and texture limit, and actual `WEBGL_lose_context` fallback were exercised.
- **Not exercised:** RTX 3050 hardware acceleration, integrated GPU drivers, native Windows, a separate stock Debian installation. PowerShell was not available on PATH; the Windows launchers are supplied but not runtime-verified.
- Browser automatically chooses acceleration. The application does not install drivers or require a cloud service.

## Numerical and data tests

`npm test`: **14 passed, 0 failed**.

1. Analytical 200 pF / 1 GΩ / 100.1 kV benchmark.
2. Isolated patch charge retention.
3. Connected floating capacitor charge conservation and weighted equilibrium.
4. One bearing contact opened; eleven remaining paths conduct.
5. Whole wrist opening isolates glove only without an alternate path.
6. Exact non-grid event boundary and pre/post readings.
7. Bonded segmented 200 pF reproduces whole-suit RC.
8. Deterministic renderer-independent solver replay.
9. Mutual capacitance and injected charge.
10. Invalid units, endpoints, capacitance and tolerance attribution.
11. Distinct physical fastener instances with a shared definition.
12. Command grammar, ambiguity resolution and no text evaluation.
13. Full project/result roundtrip; CSV includes every branch with units.
14. Asset hierarchy/instance validation and reusable module remapping (covered across the two test files).

The named list groups some related assertions; the runner's exact 14 test cases are in `tests/*.test.ts`.

### Analytical RC

| Quantity | Observed / analytical |
|---|---:|
| Initial charge-difference magnitude | 20.02 µC |
| Initial current magnitude | 100.1 µA |
| Time constant | 0.2 s |
| Maximum voltage-curve error, dt=0.0001 s | 9.2043 V, <0.01% of initial difference |
| Final error at 1 s, dt=0.0001 s | −0.84333 V |
| Final error at 1 s, dt=0.00005 s | −0.42160 V |

Backward Euler is first order; halving the step approximately halves error. It is stable, not exact.

### Complete default scenario convergence

| dt (s) | Fingertip residual immediately before 8 s touch (V relative to lander) |
|---:|---:|
| 0.0200 | −1311.8362 |
| 0.0100 | −1287.3761 |
| 0.0050 | −1275.2223 |
| 0.0025 | −1269.1645 |

Successive differences decrease approximately by a factor of two. The 0.01 s default is an interactive-demo tradeoff; refine dt for precision studies. Animation never enters the solver. Determinism and playback were tested; distinct physical-monitor refresh-rate configurations were not benchmarked.

### Defining acceptance experiment

Bundled `public/demo/one-ball-open.json`:

- Baseline residual: **−1287.3761 V**.
- Open **only `ball-03-inner`**: **−1439.6451 V**.
- Difference: **−152.2690 V**.
- Other contacts are unchanged, including `ball-03-outer`.
- The eleven remaining inner bearing paths carry calculated current.
- Default peak suit-interface current: approximately **100.0794 µA**, below the 200 µA design target in this circuit model.
- Signed pre-touch transfer: approximately **−19.9945 µC**, torso → collector orientation. Negative sign means conventional charge flows in the opposite direction.
- The **100 V designer-declared tolerance is not reached before first touch** in the default scenario.

This is an assumed-resistance sensitivity experiment. It does not identify Apollo flight resistances or certify a device.

## Browser workflow tests

`npm run test:ui`: **12 workflow groups passed**, no uncaught page exceptions, no external requests.

- Apollo selection, individual bearing ball, source evidence.
- Single-contact resistance edit.
- Surface note.
- Text concept preview, inactive collector, port and resistor definition.
- Baseline/modified curves and CSV/report/PNG downloads.
- Project export, reopen, exact complete numerical-result reproduction.
- Section, explode, transparency, isolation, visibility, orthographic view, overlays and playback.
- Generic identical fasteners retain independent notes across reload.
- CPU fallback.
- Missing optional suit asset/reference record.
- Offline simulation after page load, with browser network disabled.
- Layout widths 1440, 768, 390 without horizontal page overflow.

`node tests/advanced-workflow.mjs`: **7 groups passed**:

- UI-level defining acceptance: only one bearing interface opened, all other inputs retained.
- Five-point sensitivity sweep.
- Capacitor, switch, bounded current, sensor and module-template import.
- Event-time/per-step charge editing.
- Undo/redo (a duplicate-history issue found during testing was fixed).
- Self-contained glTF units, hierarchy, instance mapping, notes, missing asset and relink.
- Low graphics settings.

`node tests/interaction.mjs`: **4 groups passed**:

- Raycast-clicked fastener surface with instance-specific annotation and bidirectional selection.
- Two raycast surface picks produce known-scale modeled distance.
- Annotation survives reassembly/explosion.
- Actual WebGL context loss, followed by successful CPU simulation.

Artifacts: `test-results/*.json`, CSV, Markdown report, PNG screenshots and saved/reopened projects.

## Launcher

`node tests/launcher.mjs`: passed on Parrot.

- Fresh dependency setup in `/tmp/opencode/Lunar Lab launcher space test`.
- Lockfile-pinned install without symlinks.
- Existing application at 4173 and foreign test server at 4174 preserved.
- New instance chose 4175 and passed readiness.
- Second launch reused the healthy matching instance.
- SIGTERM stopped only its own server; both original and foreign servers remained healthy.

Evidence: `test-results/launcher.txt`.

## Visual review

Matches the supplied concept's panel arrangement: left package/tree, central 3D assembly, right evidence/contact inspector, lower contacts and comparison chart.

- Automated inspection at 1440/768/390: **0 failures**, one accepted row-height warning because the assembly sidebar intentionally spans the workbench and lower panel.
- Lint: **0 failures**; retained warnings correspond to required ball instance numbers, a physical shadow event, and shadows only on actual modal/mobile overlays.
- All final inspector screenshot sheets were opened and reviewed.
- Art direction: data-terminal, seed 2049754058; supplied image takes precedence for slate colors, selected-row treatment and labeled sidebar.
- No external photographs were fetched into the application. Geometry is original procedural illustration/reconstruction.
- Visual self-review: layout 8/10, evidence/readability 8/10, geometry fidelity 4/10, overall 6.5/10. The procedural suit is visibly simplified and does **not** equal the photoreal reference image. Phone mode is a stacked secondary layout; desktop is the primary workbench.

## Remaining limits

- This is a runnable **lumped-network engineering simulator**, not a full electrostatic field, plasma, arc, thermal or mechanical-pressure solver.
- Apollo geometry is architecturally informed but dimensionally illustrative. Named catalog packages other than A7LB remain reference-only.
- Internal suit pressure and local contact pressure are shown as unknown, independently of electrical resistance.
- Source glTF hierarchy is preserved and inspectable; arbitrary CAD hierarchy reparenting and geometric mesh splitting are not implemented.
- Surface regions store local point/radius/label; they do not automatically create solved patch areas or circuit elements.
- Bounded current sources are prescribed constant currents validated against a chosen bound, not nonlinear active-controller models.
- Imported external-resource and compressed glTF need conversion to embedded, uncompressed GLB.
- No claim that every possible input combination or imported asset is tested. Windows and physical GPU paths remain unverified.
