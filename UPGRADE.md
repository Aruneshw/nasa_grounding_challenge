# EVA visualization upgrade — observed delivery

Run from this directory:

```bash
bash start-lunarlab.sh
```

Windows entry points remain `Start-LunarLab.cmd` and `Start-LunarLab.ps1`.
Open **http://127.0.0.1:4173** (the launcher reports an alternate port if occupied).

## New default

The opening example computes its baseline in the CPU worker. Assembly now opens **fully assembled**: the explosion amount is zero, the selected physical instance drives the detail scene and camera, and the full-suit context pane never explodes. Three mutually exclusive modes are available: **Assembled** (default), **Section cut** (local plane with wall/cavity caps and labels) and **Break apart / Exploded** (opt-in, assembly-specific directions, one-click **Reassemble**). Tree selection is a fresh selection and always opens assembled; a breadcrumb or detail-mesh pick inside the same detail family may restore that family's camera and explosion state. Generic bolt inspection still shows its plate, washer and independent neighbor, with bolt-specific contacts rather than an unrelated arm bond.

**Surface charge** presents front/back views at identical scale and time. Select a patch in the tree or click it, then scrub the shared time control. Blue/neutral/orange encodes signed Q/A; unmodeled surfaces are hatched. The visor loses its metallic gold material in analysis mode. The symmetric ±20 µC/m² scale stays fixed across runs; values beyond the limits saturate, while the inspector reports the full value. Potential is a separate V overlay.

Use the Displayed result selector for baseline versus modified. Event timeline and network editors retain editable currents, charge impulses, capacitance/area, connectivity and times.

Demo project: `public/demo/surface-charge-v2.json`.
Full baseline time series, including charge-density columns: `public/demo/surface-charge-v2.csv`.
Generate both with `node --import tsx scripts/upgrade-demo.ts`.

## Part-specific inspection

Clicking any installed instance now opens an inspection resolved from the same package and stable instance ID; the detail geometry, pane title, breadcrumb, inspector, electrical contacts and selection-specific plot change together. A late load cannot replace a newer selection because the resolver and asset remount use the latest selected ID.

- **Left/right knee and limb selections:** a dedicated garment assembly keeps the selected knee between its adjacent thigh and shin (arm: shoulder, upper arm, elbow and forearm), with outer fabric, insulation, bladder and liner layers, seams, knee pad and joint discs. The selected assembly is framed with its neighbours; the opposite side is never substituted.
- **Backpack:** opens a casing with the cover moved aside and pickable oxygen, fan, impeller, cooling and electrical modules. The internal fan is selectable by raycast, not only from the tree.
- **Helmet / torso / joints / limbs:** the detail viewport shows the selected assembly opened or sectioned while the full suit remains visible for context. The torso uses the same waist bridge as the exterior.
- **Glove / fingers / cuff / wrist:** the wrist keeps the existing Apollo A7LB-inspired assembly; fingertip and palm selections show fabric, insulation, pressure-bladder and liner layers.
- **Boots:** sole, forefoot, heel and upper separate into inspectable layers; the right boot opens the right instance and keeps its own notes and contacts.
- **Hardware and panels:** generic bolts open a head/washer, mating face and threaded-shank cross-section; backpack panels expose an outer face, ribs and fasteners.
- **Surface patches:** visor, helmet frame and unmodeled skin patches are explicitly labelled layer sections.

Explode, section, isolate, transparent and reset act on the open assembly with part-specific directions, and the anchored label follows the selected instance. Breadcrumb navigation restores the parent assembly's camera and explosion position. **Locate on suit** highlights the nearest enclosing exterior instance (for example, the backpack when a fan module is selected).

Generic interiors are labelled **“Generic demonstration interior · not verified Apollo hardware.”** Parts without a mapped electrical node state **“No electrical mapping”** instead of selecting an unrelated contact. The wrist remains a drawing-based, illustrative reconstruction, not verified flight hardware.

### Root causes fixed

- **Background-coloured waist opening:** the torso and leg garment tubes were open-ended and the torso tube ended above the pelvis, so the scene background showed through the junction even though the tube ends nominally overlapped. The fix caps the torso, arm and leg ends and adds a pelvis bridge plus waistband/seam to both the exterior and the torso detail. No parts were merged or scaled into each other; separate instance IDs are unchanged.
- **Stale “Wrist disconnect · exploded assembly” detail:** the detail asset was built once from the wrist and only the pane title was recomputed from the current selection. The detail scene is now rebuilt from the resolved package and instance ID on every selection, and selection resets explosion to zero unless the same family is being restored through a breadcrumb. The exploded wrist therefore cannot remain mounted after selecting the knee or backpack.
- **Section through a shell:** the previous fixed z-clip had no caps or draggable offset. Section is now a local, reversible plane on the selected detail assembly, with concentric wall/insulation/bladder/liner caps, a dark cavity and explicit labels. Caps and hatching are illustrative, not measured wall thickness.

## Asset provenance

- **Original illustrative EVA exterior v2:** `src/evaGeometry.ts`, `buildExterior`. Project-original lofted garment meshes, sewn panels, folds, backpack, chest fittings, boot soles/tread, straps, shaped visor and articulated fingers. MIT under `LICENSE`. Units: metres; approximate two-metre silhouette. Generic design, not an authenticated Apollo exterior.
- **Separate wrist reconstruction:** `buildWrist` in the same file. Apollo A7LB-inspired arrangement informed by NASA JSC-17651, https://ntrs.nasa.gov/citations/20090015239. Project-original mesh; MIT. Twelve balls, dimensions and spacing are illustrative. Generic fastener plate is explicitly a test fixture, not Apollo flight hardware.
- Fabric bump and unknown-data hatch are deterministically generated locally. No remote textures, scans or image-backed viewport figures. No third-party EVA mesh was bundled; redistribution rights for the earlier museum reference remain unverified.
- The normal production bundle contains both builders. Offline worker simulation was exercised after browser networking was disabled. Catalog entries retain their individual evidence/reference-only status.

## Electrical interpretation

`src/surfaces.ts` defines stable patch IDs and assumed areas. Additional exterior patch capacitance is 45 pF/m², with a 0.3 pF floor. These capacitances are **additional** to the historical internal 200 pF benchmark. The existing index-pad node retains its 10 pF benchmark capacitance. All are explicitly illustrative.

Charge is the solver's capacitance-matrix result, including any mutual capacitance: Q = C V. Surface density is Q divided by the stored modeled node area. It is not voltage renamed as density. The CSV, inspector and overlay use this same calculation, with the displayed run's input snapshot.

Events include regolith contact/separation, prescribed boot charge, tool grip/release, prescribed glove separation charge, visor photoemission, electron collection on selected garment regions, and collector engagement at **6 s**. These are prescribed illustrative sources, not a predictive material/dust/plasma model. Opposite contact charge is recorded on tool/regolith; fixed regolith represents a reservoir.

Captured index-pad values, area 0.0015 m²:

| Time | Charge | Density |
|---|---:|---:|
| 3.99 s | −3.833812… nC | −2.5559 µC/m² |
| 4.00 s, post-event | −33.842383… nC | −22.5616 µC/m² |

At the exact event boundary the pre/post jump is **−30 nC**. The 3.99 s screenshot includes the preceding integration step, so subtracting the two screenshot readings also includes that step's leakage.

Opening only `ball-03-inner` in the saved v2 example changes pre-touch fingertip residual from **−3713.785363 V** to **−3716.629999 V**, a **−2.844636 V** difference. Other branches remain intact. The small difference is retained without amplification.

## Fresh captures

All are from the running production application, not composites or reference images:

1. `test-results/upgrade-1-assembly.png` — opening Assembly, 1920×1080.
2. `test-results/upgrade-2-bolt.png` — exact generic bolt, seating plate, unselected neighbor.
3. `test-results/upgrade-3-charge.png` — front/back charge, selected pad, hatch and signed legend.
4. `test-results/upgrade-4-before.png` and `upgrade-4-after.png` — same cameras and limits around release.

Additional layout capture: `test-results/upgrade-1366.png`.

Part-specific inspection captures from the real UI sequence:

- `test-results/interior-backpack.png` — backpack cover moved aside, modules exposed.
- `test-results/interior-pack-back.png` — rear panel layer section with ribs and fasteners.
- `test-results/interior-helmet.png` — helmet shell, visor and liner.
- `test-results/interior-left-boot.png` — left boot separated sole, forefoot, heel and upper.
- `test-results/interior-tip.png` — fingertip fabric/insulation/bladder/liner layers.
- `test-results/interior-wrist.png` — Apollo-inspired wrist assembly.
- `test-results/interior-ball-03.png` — selected bearing ball in its race context.

Four same-resolution (1920×1080) inspection captures:

- `test-results/inspection-A-assembled-suit.png` — whole suit assembled in three-quarter context; waist and knees visible with no background gap.
- `test-results/inspection-B-left-knee.png` — left knee selected and assembled; tree, inspector and chart agree, with adjacent thigh and shin.
- `test-results/inspection-C-left-knee-section.png` — the same knee and camera in Section, showing wall layers, cavity and local cut-plane labels.
- `test-results/inspection-D-backpack-after-wrist-explode.png` — backpack selected immediately after exploding the wrist; the wrist is fully removed and the backpack is assembled.

## Observed tests

- Production TypeScript/Vite build passed.
- `npm test`: **16 passed**, including event charge, CSV density agreement, serialized result roundtrip, and independent bearing paths.
- `node tests/advanced-workflow.mjs`: **7 groups passed**, including individual contact edit, sensitivity sweep, module element/template forms, event edits, undo/redo, glTF import/relink and graphics settings.
- `node tests/upgrade.mjs`: opening baseline, independent orbit, explosion, moving projected leader, event readouts, selected bolt, 1366 layout and offline simulation passed; no uncaught browser exceptions.
- `node tests/interiors.mjs`: backpack fan raycast (using the projected detail-scene centre), context helmet raycast, rapid backpack→helmet→right-boot selection, breadcrumb camera/explode restore, backpack→rear panel→backpack→fan→impeller, helmet→visor, left boot→heel, right elbow, fingertip, wrist→ball-03, visor/fingertip layer labels and generic bolt cross-section passed. Simulation time was preserved.
- `node tests/inspection-modes.mjs`: assembled launch default and zero explosion; whole-suit capture; left-knee tree/inspector/chart agreement with thigh/shin context and no wrist IDs; section plane and layer labels at the same camera; ten explode/reassemble cycles with assembled transforms within 1e-3; exploded wrist → assembled knee; rapid wrist→knee→backpack final-selection wins; wrist fully removed before the backpack capture; simulation time, charge, density and contact unchanged. Passed.
- `node tests/workflow.mjs` and `node tests/advanced-workflow.mjs`: full control coverage and seven advanced groups passed, including Section/Explode toggles, save/reopen, CPU fallback and responsive layout.
- `node tests/interaction.mjs`: exact-instance raycast, surface note, two-point modeled measurement, annotation retention across reassembly/explosion and WebGL context-loss fallback passed.
- `node --import tsx scripts/inspection-coverage.ts && node tests/inspection-coverage.mjs`: **168 installed instances, 0 resolver errors**; every tree instance checked for title/inspector agreement, contact membership, wrong-side nodes and wrist-specific label leakage. Non-wrist assemblies now carry their own labels, so the check looks for wrist-only label text rather than any labels.
- The context-camera regression compares the actual context camera position/target before and after wrist orbit and explosion; the inspection test additionally compares the detail-camera position/target and explosion amount before and after breadcrumb navigation.
- Chrome reported **ANGLE Vulkan SwiftShader software rendering**. A 20-step automated orbit plus settling took approximately **5.87 s** at 1920×1080 in this headless software environment. This is interaction-test wall time, not a hardware FPS benchmark. Rendering is demand-driven; reduced mesh/pixel-ratio controls remain available.
- Linux normal launcher exercised. Native Windows, Intel/Mesa and RTX 3050 hardware paths were **not exercised** here. Browser-selected hardware is not overridden by the application.

## Scope and remaining limitations

The reconstructed geometry is substantially more detailed than the original primitive model, but remains an engineering illustration rather than photoreal scanned flight hardware. Closely spaced white garment panels and simplified finger joints remain visible approximations. Surface analysis is patch-average, not a continuous field solution. Section caps, wall-layer bands and hatching are illustrative; the UI explicitly states that volume and mass properties are unavailable because these are open illustrative surfaces, not closed solids. Generic interiors are demonstrative; they are not verified Apollo internal layouts, and the reference-only catalog packages (A7L, EMU, xEMU, Orlan-MKS) have no installed instances, so their interiors remain exterior-only by design.

The front/back analysis view is fixed for synchronized inspection; wrist detail is reached by switching back to Assembly rather than a third inset. The complete historical browser suite has not been revalidated against every changed label/layout; the fresh upgrade and advanced suites above are the current observed results. Earlier `VERIFICATION.md` describes the v1 milestone, not blanket certification of the upgrade.
