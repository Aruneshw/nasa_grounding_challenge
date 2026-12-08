import type {Circuit,Scenario} from './schema';
import {compile,linear} from './solver';
/** Generated from validated data only. Export is never executed/imported by this application. */
export function spice(circuit:Circuit,scenario:Scenario){
 const {circuit:c,scenario:s}=compile(circuit,scenario);
 if(s.events.some(e=>e.kind==='capacitance'))throw Error('SPICE export UNSUPPORTED for changing capacitance. Duplicate the scenario and remove prescribed capacitance-step events; the browser RC solver still supports them. No event was silently omitted.');
 const ids=Object.fromEntries(c.nodes.map((n,i)=>[n.id,`n${i+1}`])),idx=Object.fromEntries(c.nodes.map((n,i)=>[n.id,i]));
 const C=c.nodes.map((n,i)=>c.nodes.map((_,j)=>i===j?n.c*s.capacitanceScale:0));
 for(const b of c.components)if(b.kind==='capacitor'){const i=idx[b.a],j=idx[b.b];C[i][i]+=b.value;C[j][j]+=b.value;C[i][j]-=b.value;C[j][i]-=b.value;}
 const initial=s.initialMode==='charge'?linear(C,c.nodes.map(n=>n.initial*s.chargeScale)):c.nodes.map(n=>n.initial*s.chargeScale);
 const lines=['* Lunar ESD generated linear RC netlist — no imported code',
 '* Node 0 is electrostatic datum only: self capacitances, NO conductive Earth ground',
 '* No shunt/gmin resistors added. UIC initial potentials from C*v=q or explicit voltage.',
 ...c.nodes.map(n=>`* ${ids[n.id]} = ${n.id}`)];
 c.nodes.forEach((n,i)=>lines.push(`Cself${i+1} ${ids[n.id]} 0 ${n.c*s.capacitanceScale} IC=${initial[i]}`));
 function expression(id:string,initial:number,kind:'current'|'resistance'){
  let e=String(initial);
  for(const v of s.events.filter(e=>e.target===id&&e.kind===kind)){const value=kind==='resistance'?(v.value===0?0:1/v.value):v.value;e=`(time < ${v.t} ? ${e} : ${value})`;}
  return e;
 }
 c.components.forEach((b,i)=>{
  const a=ids[b.a],z=ids[b.b],j=i+1;
  if(b.kind==='capacitor')lines.push(`C${j} ${a} ${z} ${b.value} IC=${initial[idx[b.a]]-initial[idx[b.b]]}`);
  else if(b.kind==='current')lines.push(`B${j} ${a} ${z} I={${expression(b.id,b.value,'current')}}`);
  else lines.push(`B${j} ${a} ${z} I={V(${a},${z})*${expression(b.id,b.open||b.kind==='open'?0:1/b.value,'resistance')}}`);
 });
 lines.push(`.options method=gear reltol=1e-6 abstol=1e-15`,`.tran ${s.dt/2} ${s.end} 0 ${s.dt/2} UIC`,`.print tran ${c.nodes.map(n=>`V(${ids[n.id]})`).join(' ')}`,'.end');
 return lines.join('\n');
}
