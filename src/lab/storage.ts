import {parseProject,validateCircuit,validateScenario,type Project,type Run,type Circuit,type Scenario} from './schema';
import {electrical} from './workspace';
export const KEY='lunar-esd-lab-v2';
const stored=()=>localStorage.getItem(KEY)??localStorage.getItem('lunar-esd-lab-v1');
export function save(p:Project){localStorage.setItem(KEY,JSON.stringify(p));}
export function load():Project|null{
 const raw=stored();if(!raw)return null;
 const p=parseProject(raw);
 // Saved inputs are restored; results are reproducibly regenerated, never accepted as trusted measurements.
 return p;
}
export function savedRunInputs():{circuit:Circuit;scenario:Scenario}[]{
 const raw=stored();if(!raw||raw.length>12_000_000)return [];
 const p=JSON.parse(raw);if(!Array.isArray(p.runs)||p.runs.length>40)return [];
 return p.runs.map((r:Run)=>{validateCircuit(r.circuit);validateScenario(r.scenario,r.circuit);return {circuit:r.circuit,scenario:r.scenario};});
}
export function download(name:string,text:string,type='application/json'){
 const u=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
export function csv(r:Run){
 const ns=r.circuit.nodes.map(n=>n.id),bs=electrical(r.circuit).components.map(b=>b.id);
 return ['t_s,side,'+ns.map(n=>`${n}_V`).join(',')+','+ns.map(n=>`${n}_C`).join(',')+','+bs.map(b=>`${b}_A`).join(',')+',energy_J',...r.samples.map(s=>[s.t,s.side,...ns.map(n=>s.v[n]),...ns.map(n=>s.q[n]),...bs.map(b=>s.i[b]??'UNSUPPORTED'),s.energy].join(','))].join('\n');
}
export function terminalReport(c:Circuit){return c.nodes.map(n=>`${n.id} (${n.name}): ${n.regions.join(', ')||'No physical mapping'}\n${c.components.filter(b=>b.a===n.id||b.b===n.id).map(b=>`  ${b.id}.${b.a===n.id?'a':'b'} [electrical] ${b.kind}`).join('\n')}\n${n.material}\nSource: ${n.evidence.source}`).join('\n\n');}
export function report(runs:Run[]){
 return '# Lunar ESD concept comparison\n\nLinear RC screening; no flight or human safety determination.\n\n'+runs.map(r=>`## ${r.circuit.name}\n${r.status}${r.error?': '+r.error:''}\n\n${r.circuit.explanation}\n\nScenario: ${r.scenario.name}; ${r.scenario.initialMode} initial conditions. Threshold ${r.scenario.threshold} V by ${r.scenario.thresholdBy}.\n\nMetrics (glove−lander, pre-touch ${r.scenario.touch} s):\n${JSON.stringify(r.metrics,(_,v)=>typeof v==='number'&&!Number.isFinite(v)?'UNSUPPORTED':v,2)}\nnull crossing time means NOT REACHED. Peak: conductive branches over [0, ${r.scenario.end}] seconds, including event instants.\n\nSolver: ${JSON.stringify(r.solver)}\n\n${r.warnings.join('\n')}\n\nInputs/source:\n${JSON.stringify({circuit:r.circuit,scenario:r.scenario},null,2)}`).join('\n\n');
}
