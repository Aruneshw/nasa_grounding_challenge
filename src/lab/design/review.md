# Lab design review — repaired workbench

Direction: keep the existing slate/cyan data-terminal language and Arial, but make the circuit itself the first-class object. The supplied `lap.jpeg` supplies the four tabs and work-pane idea; the repaired editor uses a real electrical graph with separate physical and schematic layouts.

Primary question: What happens when this explicitly wired suit region touches the lander?
Signature element: the shared cursor linking the wired graph, solved current dots, voltage/charge readings and the production suit viewport.

Screens inspected: Build desktop (1600), solved physical (1600), solved schematic (1600), knee section (1600), Compare (1600), tablet (820) and phone (390).

Repair review:
- Palette drag now lands at the pointer, including at non-unit zoom.
- Parts have separate body and pin targets. New parts expose amber unconnected pins until wired.
- Physical and schematic placements are independent; the graph and routed wire endpoints are shared.
- Wire selection opens a real inspector (resistance and electrical endpoints); no selection reset when a wire is probed.
- Solved conventional-current dots reverse with sign and disappear on open/near-zero branches. The caption states they are not electron speed.
- Stale traces are hidden from plots and 3D playback; layout moves alone do not invalidate physics.
- The production viewport supplies the suit assets, detail selection, section cuts and framing; the lander is explicitly a proxy.
- Compare keeps all four runs and labels matched charge versus matched voltage, with formatted times instead of raw floating-point noise.

Corrections after screenshot inspection:
- Added a local canvas scroll wrapper on phones instead of shrinking a 1120×680 schematic to unreadable text.
- Capped the desktop scenario column so an expanded Research inspector does not create a large blank gutter before the traces.
- Formatted comparison crossing/staying times to three decimals.
- Added pointer-release coordinates for touch wiring, because touch pointer events are implicitly captured by the start pin.

Phone: four named tabs remain; panels stack; the page has no horizontal document overflow. The canvas scrolls inside its own panel and zoom/pan remain available. Fine wiring still works better with a larger device.

The lander is an explicitly labelled proxy, not an imported flight asset. All chart values originate from the worker. No reference-image curves or measured-data claims were introduced.
