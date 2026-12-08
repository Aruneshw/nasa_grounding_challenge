# Lunar Suit Charge Lab

**Visualization upgrade:** see [UPGRADE.md](UPGRADE.md) for the new two-camera Assembly, front/back Surface Charge view, current demo, screenshots, asset provenance and fresh tests. Its scenario uses collector engagement at 6 s; historical benchmark descriptions below refer to the original example.

Local TypeScript / React / Three.js engineering workbench with a CPU Web Worker solver. The panel layout follows the supplied `ui.png`. Geometry is a procedural engineering reconstruction, **not the photoreal scan/CAD shown in the concept image**.

## Launch

Prerequisite: **Node.js 22+ with npm**, a current browser, and write permission in this folder. Internet is needed for the first dependency installation only. No administrator privileges or GPU downloads are required.

**Windows:** double-click `Start-LunarLab.cmd`, or:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ".\Start-LunarLab.ps1"
```

**Parrot / Debian-based Linux:**

```bash
cd "/media/aruneshwaran/ssd/nasa"
bash start-lunarlab.sh
```

The launcher installs from `package-lock.json` when needed, builds if `dist/` is absent, checks readiness, and opens `http://127.0.0.1:4173`. It tries ports 4173–4193, reuses only a healthy instance from this project directory, and Ctrl+C closes only its own server. `--no-open` suppresses the browser; `--build` rebuilds changed source. PowerShell equivalents: `-NoOpen -Build`.

The SSD filesystem here does not allow dependency symlinks, so no `node_modules/.bin` is created. Every npm script invokes the Node entry point directly (`node node_modules/vite/bin/vite.js …`) instead of relying on bin links.

```bash
npm ci --no-audit --no-fund
npm run build
npm run start:desktop -- --no-open
```

## Deploy (container / PaaS)

`npm start` runs `scripts/serve.mjs`, a production static server for `dist/`. It binds `0.0.0.0:$PORT` (default 8080), accepts any `Host` header (safe behind a reverse proxy), serves hashed `/assets/*` as immutable, and exposes `/healthz`. It is distinct from `scripts/launch.mjs`, the loopback-only desktop launcher behind `npm run start:desktop` and the `Start-LunarLab` / `start-lunarlab.sh` scripts.

`npm run build` produces a bundle from `vite` alone, so it also works when the host installs with `npm ci --omit=dev` (Vite is a runtime dependency for this reason). `npm run typecheck` / `npm run build:full` add the TypeScript check and require the dev dependencies.

`dist/` is a standalone offline browser bundle; dependencies are needed for development/rebuilding. Keep launchers and `scripts/launch.mjs` with it. Browser `file://` is not supported because module workers require the local HTTP origin.

## Inspecting and testing a component

Click any part in the Component tree; the right-hand **Component inspector** explains it.

- **Guided / Expert** toggle in the inspector header. Guided (default) adds plain-language help and hides long evidence text; Expert shows the raw view.
- The **selection card** says what the part is, what its electrical role is in this model, what the model cannot tell you, and what to try next.
- The **breadcrumb** (`In suit › glove › wrist › bearing`) navigates up the assembly without hunting in the tree.
- **Test this component** runs five instant checks against the current network: continuity to a fixed reference, the current a 1 V test would drive, the R·C settling time, the best case with every contact closed, and which contacts are open. Values show as Ω/pF/s, not raw SI exponents.
- **Run full model** solves the whole suit with the current inputs; the results appear under Experiment results.

The instant checks read the network **as configured** — scheduled events are not applied, capacitors are open at DC, and every resistance is an assumption. They describe the model, not a bench measurement. `npm run test:inspector` covers the guided card, the bench, the breadcrumb, the mode toggle and unmapped parts.

## What opens

| Package | Included capability |
|---|---|
| Generic lunar EVA | Complete illustrative suit: torso, helmet, backpack, arms, legs, boots, gloves, fingertip/heel patches and two independent bolts |
| Apollo A7LB | Apollo 16 LMP wrist architecture reconstruction on the explicitly generic carrier; cuff, inner/outer races, 12 individually selectable balls, 12 spacers, seal |
| Apollo A7L | Armstrong Apollo 11 exterior-scan reference; asset not bundled |
| Shuttle / ISS EMU | NASA reference record, no verified 3D/electrical flight model |
| xEMU | DVT ground-test reference record, no verified 3D/electrical flight model |
| Orlan-MKS | JAXA reference record, no verified 3D/electrical flight model |

Catalog selection changes the mechanical package; **the editable experiment network remains a generic lunar engineering scenario** until explicitly edited. Opening an EMU/Orlan reference does not establish its lunar electrical behavior.

Package manifests and instance records: `public/packages/`. Primary-source evidence, scale, units, usage limits and unknowns: `public/packages/evidence.json`. Add a reference package using the `+` beside Suit packages and a manifest shaped like the bundled JSON.

## Part-specific inspection

Selecting any installed instance opens a detail view for that exact package and instance ID. The same click updates the detail geometry, pane title, breadcrumb, inspector, electrical contacts and selection-specific plot. Assembly opens fully assembled with the explosion amount at zero; the full-suit context stays assembled permanently.

- **Assembled / Section cut / Break apart** are mutually exclusive. Section uses a local draggable plane through the selected detail assembly, with illustrative wall layers, cavity caps and labels. Break apart is opt-in, uses assembly-specific directions and offers one-click **Reassemble**. Tree selection resets to assembled; a breadcrumb or detail-mesh pick in the same family may restore its camera and explosion state.
- The backpack opens with its cover moved aside and oxygen, fan, impeller, cooling and electrical modules selectable inside.
- A left/right knee opens between its adjacent thigh and shin (arm: shoulder, upper arm, elbow and forearm) with outer fabric, insulation, bladder and liner layers, seams and joint details.
- Helmet, torso, joints, limbs, gloves, boots, hardware and surface panels open their own interior or layer section; the full suit stays visible in the context pane with the selected assembly highlighted.
- Explode, section, isolate, transparent and reset act on the open assembly. Breadcrumb navigation returns to a parent assembly with its camera and explosion position restored.
- Generic interiors are labelled illustrative, not verified Apollo hardware. Parts without an electrical node state **No electrical mapping**; no unrelated wrist contact is substituted. Volume/mass properties are unavailable for these open illustrative surfaces.
- Reference-only catalog packages have no installed instances, so no interior is invented for them.

## First experiment

1. Open **Apollo A7LB**. Select **Left EVA glove → Wrist disconnect → Rotation bearing → Bearing ball 03**.
2. **Run baseline**. In the inspector choose `ball-03-inner`. Change its assumed resistance, or **Open contact**. `ball-03-outer` and the other eleven paths remain independent.
3. Type a note, enable **Pin surface**, and click the part. Notes store the physical instance ID and local coordinates. `Save note` is a form alternative at the current picked location; without a pick the local origin is used.
4. In **Concept modules**, type `Add a central collector at the backpack.` Preview and apply. This creates an **inactive** concept. The form editor adds a port and governing resistors, capacitors, initially-open switches, bounded constant current sources, or non-loading sensors.
5. **Run modified**. Playback scrubs both result curves on shared axes. **Experiment results** includes exact input differences, residual voltage, peak current, transferred charge, tolerance and a selected-contact sensitivity sweep.
6. Export project JSON, CSV, Markdown report, or labeled viewport PNG. **Open** restores exact parameters, notes, modules, selection and saved results.

The bundled completed experiment is `public/demo/one-ball-open.json`; its report is `public/demo/experiment.md`. Open the JSON with the project's Open button.

### Supported local commands

```text
Add a central collector at the backpack.
Connect the left cuff to the collector through 100 megohms.
Open the left wrist contact at 8 seconds.
Open ball-03-inner at 8 seconds.
Measure glove fingertip voltage relative to the handrail.
```

Names never execute code. Ambiguous endpoints return candidate stable IDs; prefix an ID with `@` to select it explicitly, for example `@collector` or `@module-1:port-1`. The shipped `collector` electrical node is the demo device, distinct from a newly named inactive concept. A module needs its own ports/elements. Templates can be exported/imported with remapped local IDs.

## View and imports

Drag to orbit, right-drag to pan, wheel to zoom. Tree selection frames the same instance; overlapping ray hits offer a pick list. Toolbar: section plane, explode/reassemble, surface pinning and two-point measurement. Lower controls: perspective/orthographic, hide/show, isolation, transparency, reset and locate-on-carrier.

Dimensions are available for **known local design scale** on generic parts, not uncalibrated Apollo geometry. This is model measurement, not flight metrology. Sectioning is a geometric clipping plane, not a stress or pressure solution.

Self-contained GLB/glTF import supports units, Y-up/Z-up axes, preserved source hierarchy, per-instance labels and shared definition metadata. One mesh can receive several labeled note regions; these remain patches, not manufactured components. External-resource glTF and decoder-dependent compressed files are rejected with an actionable error; export an embedded, uncompressed GLB. Maximum asset size is 60 MB. Mesh traversal IDs are stable for the same file; a re-export with reordered meshes needs remapping.

JSON saves embed imported assets; lightweight browser autosave omits their bytes and saved runs. Reimport the same filename to relink missing bytes without losing notes. The mapping editor preserves the source hierarchy; it does not provide CAD reparenting or geometric mesh splitting. Region radius is annotation metadata; it does not automatically create a new circuit node or alter capacitance.

Settings reduce mesh detail, imported texture size and pixel ratio. Renderer identity is shown when the browser exposes it. CPU/2D mode and graphics-context-loss fallback preserve the tree, solver, plots and bearing circuit diagram. Only the active bundled package is instantiated; no catalog scans or maximum-resolution suit packages are downloaded.

## Physics

SI units: capacitance F, resistance Ω, current A, voltage V, charge C, time s, geometry m. Environment is 0 V. Positive conventional current flows edge **a → b**. Positive injected current/charge raises the node's positive charge.

For capacitances to the environment:

```text
C_i dV_i/dt = I_external,i + Σ_j (V_j − V_i)/R_ij
```

The solver stamps mutual capacitances into a symmetric capacitance matrix and uses backward Euler:

```text
(C/h + G) V_next = C V_previous/h + I
```

Fixed-voltage nodes replace their matrix rows with fixed boundary equations and represent explicit reservoirs. A floating node has positive capacitance to the environment but no imposed voltage: it can retain charge. A floating collector redistributes charge; connecting it to the fixed lander supplies a reservoir. Charge impulses solve `C ΔV = ΔQ`, with fixed-node constraints. No massless algebraic nodes are supported; give every dynamic node a positive capacitance.

Events split integration steps exactly and retain pre/post samples. Simulation never uses animation-frame time. Open contacts have zero conductive current but can retain ΔV. CSV exports each node's charge and voltage, every branch current and ΔV, the signed interface aggregate and cumulative transferred charge. Transfer uses backward-Euler endpoint quadrature consistently with charge balance.

The benchmark suit segments sum to **200 pF**, excluding the separate 5 pF collector and fixed lander. Defaults: −100 kV suit, +100 V lander, collector engagement at 2 s, first touch at 8 s, 100 V residual tolerance supplied by the demo designer—not NASA. `completion` is the first sampled time after which residual remains within tolerance until first touch. Event edits can extend the scenario; end time must include all events. Interface current is the signed sum of explicitly marked edges (default `device-interface`, torso → collector), not the handrail-touch current or every internal bearing branch.

Current ≤0.2 mA target, 1.0 mA maximum, and ≤30 s duration are reported against the declared tolerance. Mass (<20 kg) and lander power (≤40 W) are designer inputs. Four EVAs over ten days, mechanical pressure behavior, dust-contact laws, vacuum arcing, thermal endurance and hardware qualification are **unassessed**.

Potential/charge colors are uniform lumped patch averages, not a solved continuous field. Missing area or electrical mapping is gray/unknown. Current arrows show conventional direction; signed readings and open-contact ΔV remain available in contacts/modules.

## Evidence limits

NASA JSC-17651 Fig.27 (printed p.29/PDF p.36), Fig.30 (p.33/PDF p.40), and pp.31–34 establish wrist architecture, ball bearings, Teflon spacers, anodized aluminum, Krytox lubrication, interleaved seals and an approximately 2 mm race trench. **They do not establish the twelve-ball count, exact modeled dimensions, contact resistance or local mechanical pressure.** Eight balls sampled for microscopy is not a total count. Left placement is a modeling choice; source handedness is not established here.

The Smithsonian object endpoint returned HTTP 403 during research; its asset-specific redistribution terms were not verified. No museum scan or source figure is redistributed. Exterior scans cannot establish buried hardware or electrical continuity. All bundled geometry is project-original, illustrative or reconstructed.

## Verification

```bash
npm test
npm run test:ui
node tests/advanced-workflow.mjs
node tests/interiors.mjs
node --import tsx scripts/inspection-coverage.ts
node tests/inspection-coverage.mjs
node tests/interaction.mjs
node tests/launcher.mjs
```

Browser tests use `/usr/bin/google-chrome`; `tests/workflow.mjs` accepts `CHROME_PATH` and `LUNAR_URL`. Run the launcher first. Launcher tests use a separate directory containing spaces and an owned foreign test server.

Observed results and limitations: **[VERIFICATION.md](VERIFICATION.md)**. Source modules: `src/physics.ts` (renderer-independent solver), `src/model.ts` (packages/instances/demo), `src/commands.ts` (safe grammar), `src/Viewport.tsx`, `src/main.tsx`. Generated standalone bundle: `dist/`. Full test artifacts: `test-results/`.
