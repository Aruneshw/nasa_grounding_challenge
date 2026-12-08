# Lunar wrist • parallel-path experiment

Package: Apollo A7LB v1.0
Variant: Apollo 16 LMP Charles Duke EV wrist study; handedness not established
Selection: ball-03

## Baseline
Residual fingertip immediately before touch: -1287.3761335053152 V
Peak |suit-interface current| before touch: 0.00010007937165855163 A
Signed charge transferred across interface before touch: -0.000019994544369399342 C
Settled within tolerance until touch: Not reached
Tolerance: 100 V, supplied by Demo designer (not NASA)
Interface boundary: device-interface (torso → collector)

## Modified
Residual fingertip immediately before touch: -1439.6451026300676 V
Peak |suit-interface current| before touch: 0.00010007932986615207 A
Signed charge transferred across interface before touch: -0.0000199915287840167 C
Settled within tolerance until touch: Not reached
Tolerance: 100 V, supplied by Demo designer (not NASA)
Interface boundary: device-interface (torso → collector)

## Exact changes (baseline to modified input)
[
  {
    "path": "network.edges.11.open",
    "after": true
  }
]

## Command/edit history
Only ball-03-inner opened; all parallel paths retained.

## Evidence and uncertainties
JSC-17651, Fig. 27 (printed p.29), Fig. 30 (p.33), pp.31–34. Documented architecture, illustrative dimensions/count. Left placement is a local modeling choice. Electrical network is an assumed sensitivity model, not as-built flight data.
Source: https://ntrs.nasa.gov/citations/20090015239
All R and patch C are assumed; suit total 200 pF supplied by challenge.
12 bearing balls and their layout are illustrative; exact count and tolerances unknown.
All local geometry is illustrative or reconstructed; no original CAD is bundled. The 12-ball count, dimensions, contact resistances, capacitance distribution and area estimates are assumed. Sources do not establish electrical continuity. Internal suit pressure, mechanical contact pressure, and electrical resistance are different quantities. Pressure maps, vacuum/dust arcs and endurance are unassessed.

## Requirements
Mass: unassessed kg; designer-supplied, requirement <20 kg
Power: unassessed W; designer-supplied, available ≤40 W
Unassessed: four EVAs over ten days
Current target ≤0.0002 A; maximum 0.001 A; duration ≤30 s measured from engagement using declared tolerance. Passing the circuit calculation does not establish arc or hardware safety.

## Solver
SI, environment reference 0 V. Positive current a→b, positive charge injection raises potential. Backward Euler charge balance with event-aligned steps, fixed-reference and mutual capacitance stamps. Stored exact run inputs and full results in project JSON; CSV includes all branch currents. dt=0.01 s.

## Notes


## References
Generic lunar EVA: Local procedural geometry
Apollo A7L: https://access.si.edu/object/nasm_A19730040000
Apollo A7LB: https://ntrs.nasa.gov/citations/20090015239
Shuttle / ISS EMU: https://www.nasa.gov/wp-content/uploads/2015/07/2019_07_ea_emu.pdf
xEMU: https://ntrs.nasa.gov/citations/20240000686
Orlan-MKS: https://humans-in-space.jaxa.jp/glossary/detail/000166.html
Challenge: https://work.crowdplat.com/challenge/lunar-grounding-challenge
Tribocharging context: https://ntrs.nasa.gov/citations/20120012578
