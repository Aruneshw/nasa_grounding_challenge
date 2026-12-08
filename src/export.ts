import type {Project} from './model';
import {packages} from './model';
import type {Result} from './physics';
export function download(name:string,data:string,type='application/json'){
 const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function csv(r:Result){
 const nodes=r.network.nodes.map(n=>n.id),edges=r.network.edges.map(e=>e.id);
  const patches=r.network.nodes.filter(n=>n.area&&n.area>0);
  return [['time_s','event_side',...nodes.map(n=>`${n}_V_environment`),...nodes.map(n=>`${n}_charge_C`),...patches.map(n=>`${n.id}_density_C_per_m2`),...edges.map(e=>`${e}_current_A_a_to_b`),...edges.map(e=>`${e}_delta_V_a_minus_b`),'suit_interface_A','transferred_C'].join(','),
  ...r.samples.map(s=>[s.t,s.side,...nodes.map(n=>s.v[n]),...nodes.map(n=>s.q[n]),...patches.map(n=>s.q[n.id]/n.area!),...edges.map(e=>s.i[e]),...edges.map(e=>s.dv[e]),s.interface,s.transfer].join(','))].join('\n');
}
export function report(p:Project){
 const pkg=[...packages,...p.customPackages].find(x=>x.id===p.packageId);
 const stats=(r?:Result)=>r?`Residual fingertip immediately before touch: ${r.residual} V\nPeak |suit-interface current| before touch: ${r.peak} A\nSigned charge transferred across interface before touch: ${r.transfer} C\nSettled within tolerance until touch: ${r.completion===null?'Not reached':r.completion+' s (absolute simulation time)'}\nTolerance: ${r.network.tolerance} V, supplied by ${r.network.toleranceBy}\nInterface boundary: ${r.network.edges.filter(e=>e.interface).map(e=>`${e.id} (${e.a} → ${e.b})`).join(', ')}`:'Not run.';
 return `# ${p.name}\n\nPackage: ${pkg?.name} v${p.packageVersion}\nVariant: ${pkg?.variant}\nSelection: ${p.selected}\n\n## Baseline\n${stats(p.runs.baseline)}\n\n## Modified\n${stats(p.runs.modified)}\n\n## Exact changes (baseline to modified input)\n${JSON.stringify(networkDiff(p.baseline,p.network),null,2)}\n\n## Command/edit history\n${p.changes.join('\n')}\n\n## Evidence and uncertainties\n${pkg?.description}\nSource: ${pkg?.source}\n${p.assumptions.join('\n')}\nAll local geometry is illustrative or reconstructed; no original CAD is bundled. The 12-ball count, dimensions, contact resistances, capacitance distribution and area estimates are assumed. Sources do not establish electrical continuity. Internal suit pressure, mechanical contact pressure, and electrical resistance are different quantities. Pressure maps, vacuum/dust arcs and endurance are unassessed.\n\n## Requirements\nMass: ${p.mass??'unassessed'} kg; designer-supplied, requirement <20 kg\nPower: ${p.power??'unassessed'} W; designer-supplied, available ≤40 W\n${p.endurance}\nCurrent target ≤0.0002 A; maximum 0.001 A; duration ≤30 s measured from engagement using declared tolerance. Passing the circuit calculation does not establish arc or hardware safety.\n\n## Solver\nSI, environment reference 0 V. Positive current a→b, positive charge injection raises potential. Backward Euler charge balance with event-aligned steps, fixed-reference and mutual capacitance stamps. Stored exact run inputs and full results in project JSON; CSV includes all branch currents. dt=${p.network.dt} s.\n\n## Notes\n${p.notes.map(n=>`${n.part} / ${n.name} at local ${n.point}: ${n.text}`).join('\n')}\n\n## References\n${packages.map(x=>`${x.name}: ${x.source}`).join('\n')}\nChallenge: https://work.crowdplat.com/challenge/lunar-grounding-challenge\nTribocharging context: https://ntrs.nasa.gov/citations/20120012578\n`;
}
export function networkDiff(a:unknown,b:unknown,path='network'): {path:string;before:unknown;after:unknown}[]{
 if(JSON.stringify(a)===JSON.stringify(b))return[];
 if(a&&b&&typeof a==='object'&&typeof b==='object'){
  return [...new Set([...Object.keys(a),...Object.keys(b)])].flatMap(k=>networkDiff((a as any)[k],(b as any)[k],`${path}.${k}`));
 }return[{path,before:a,after:b}];
}
