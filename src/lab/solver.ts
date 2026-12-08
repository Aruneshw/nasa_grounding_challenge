import {type Circuit,type Scenario,type Run,type Snapshot,validateCircuit,validateScenario} from './schema';
import {electrical,dangling} from './workspace';
export const SOLVER='lab-linear-rc';
export function linear(matrix:number[][],rhs:number[]){
 const a=matrix.map((r,i)=>[...r,rhs[i]]),n=rhs.length;
 for(let k=0;k<n;k++){
  let p=k;for(let i=k+1;i<n;i++)if(Math.abs(a[i][k])>Math.abs(a[p][k]))p=i;
  if(!Number.isFinite(a[p][k])||Math.abs(a[p][k])<1e-25)throw Error('Singular/ill-posed capacitance matrix; no hidden grounding path added');
  [a[p],a[k]]=[a[k],a[p]];
  for(let i=k+1;i<n;i++){const f=a[i][k]/a[k][k];for(let j=k;j<=n;j++)a[i][j]-=f*a[k][j];}
 }
 const x=Array(n).fill(0);for(let i=n-1;i>=0;i--){x[i]=(a[i][n]-a[i].slice(i+1,n).reduce((s,v,j)=>s+v*x[j+i+1],0))/a[i][i];}
 if(x.some(v=>!Number.isFinite(v)||Math.abs(v)>1e12))throw Error('Non-finite or out-of-range solution');
 return x as number[];
}
export function compile(circuit:Circuit,scenario:Scenario){
 validateCircuit(circuit);validateScenario(scenario,circuit);
 const missing=dangling(circuit);if(missing.length)throw Error(`Unconnected pins: ${missing.join(', ')}`);
 circuit=electrical(circuit);
 // Canonical ordering makes compilation independent of editor array order.
 return {circuit:{...structuredClone(circuit),nodes:structuredClone(circuit.nodes).sort((a,b)=>a.id.localeCompare(b.id)),components:structuredClone(circuit.components).sort((a,b)=>a.id.localeCompare(b.id))},scenario:{...structuredClone(scenario),events:structuredClone(scenario.events).sort((a,b)=>a.t-b.t||a.id.localeCompare(b.id))}};
}
function integrate(circuit:Circuit,scenario:Scenario,dt:number){
 const {circuit:c,scenario:s}=compile(circuit,scenario),n=c.nodes.length,idx=Object.fromEntries(c.nodes.map((x,i)=>[x.id,i]));
 const stamp=(a:number[][],i:number,j:number,v:number)=>{a[i][i]+=v;a[j][j]+=v;a[i][j]-=v;a[j][i]-=v;};
 const matrix=()=>{
  const a=c.nodes.map((x,i)=>c.nodes.map((_,j)=>i===j?x.c*s.capacitanceScale:0));
  for(const b of c.components)if(b.kind==='capacitor')stamp(a,idx[b.a],idx[b.b],b.value);
  return a;
 };
 let C=matrix();const mul=(a:number[][],v:number[])=>a.map(r=>r.reduce((z,x,j)=>z+x*v[j],0));
 let v=s.initialMode==='charge'?linear(C,c.nodes.map(x=>x.initial*s.chargeScale)):c.nodes.map(x=>x.initial*s.chargeScale);
 let t=0,ei=0,dissipation=0,sourceWork=0,capWork=0;const samples:Snapshot[]=[];
 const energy=(v:number[])=>mul(C,v).reduce((z,q,i)=>z+.5*q*v[i],0);
 function snap(side:'pre'|'post',old?:number[],h?:number){
  const i:Record<string,number>={},caps:Snapshot['capacitors']={};
  for(const b of c.components){
   const d=v[idx[b.a]]-v[idx[b.b]];
   if(b.kind==='capacitor'){caps[b.id]={voltage:d,energy:.5*b.value*d*d};if(old&&h)i[b.id]=b.value*(d-old[idx[b.a]]+old[idx[b.b]])/h;}
   else i[b.id]=b.kind==='current'?b.value:b.open||b.kind==='open'?0:d/b.value;
  }
   samples.push({t,side,v:Object.fromEntries(c.nodes.map((x,j)=>[x.id,v[j]])),q:Object.fromEntries(c.nodes.map((x,j)=>[x.id,mul(C,v)[j]])),i,energy:energy(v),capacitors:caps,open:Object.fromEntries(c.components.map(b=>[b.id,b.open||b.kind==='open']))});
 }
 function apply(){
  while(ei<s.events.length&&Math.abs(s.events[ei].t-t)<1e-10){
   const e=s.events[ei++],b=c.components.find(b=>b.id===e.target);
   if(e.kind==='resistance'&&b){b.open=e.value===0;if(e.value)b.value=e.value;}
   if(e.kind==='current'&&b)b.value=e.value;
   if(e.kind==='capacitance'){
    const q=mul(C,v),before=energy(v),node=c.nodes.find(n=>n.id===e.target);
    if(node)node.c=e.value/s.capacitanceScale;else if(b)b.value=e.value;
    C=matrix();v=linear(C,q);capWork+=energy(v)-before;
   }
  }
 }
 snap('pre');const initialEnergy=energy(v),initialQ=mul(C,v).reduce((a,b)=>a+b,0);
 apply();snap('post');
 const start=performance.now();
 while(t<s.end-1e-12){
  if(performance.now()-start>12000)throw Error('Solver exceeded 12-second computation budget');
  let next=Math.min(t+dt,s.end,s.events[ei]?.t??Infinity);
  if(t<s.touch-1e-12)next=Math.min(next,s.touch);
  if(s.events[ei]&&Math.abs(next-s.events[ei].t)<1e-10)next=s.events[ei].t;
  if(Math.abs(next-s.touch)<1e-10)next=s.touch;
  const h=next-t;if(h<=1e-12){t=next;apply();snap('post');continue;}
  const old=v.slice(),a=C.map(r=>r.map(v=>v/h)),rhs=mul(C,old).map(v=>v/h);
  for(const b of c.components){
   const j=idx[b.a],k=idx[b.b];
   if(b.kind==='current'){rhs[j]-=b.value;rhs[k]+=b.value;}
   else if(b.kind!=='capacitor'&&b.kind!=='open'&&!b.open)stamp(a,j,k,1/b.value);
  }
  v=linear(a,rhs);t=next;
  for(const b of c.components){const d=v[idx[b.a]]-v[idx[b.b]];if(b.kind==='current')sourceWork-=d*b.value*h;else if(b.kind!=='capacitor'&&b.kind!=='open'&&!b.open)dissipation+=d*d/b.value*h;}
  snap('pre',old,h);if(ei<s.events.length&&Math.abs(s.events[ei].t-t)<1e-10){apply();snap('post');}
 }
 const finalQ=mul(C,v).reduce((a,b)=>a+b,0);
  return {samples,chargeBalanceError:finalQ-initialQ,energyResidual:energy(v)-initialEnergy+dissipation-sourceWork-capWork,energyScale:Math.max(initialEnergy,Math.abs(sourceWork),Math.abs(capWork),1e-30)};
}
function peak(samples:Snapshot[],c:Circuit){
 const conductive=new Set(electrical(c).components.filter(b=>!['capacitor','current','open'].includes(b.kind)).map(b=>b.id));
 let value=0,at=0,branch='none';
 for(const s of samples)for(const [id,i] of Object.entries(s.i))if(conductive.has(id)&&Math.abs(i)>value){value=Math.abs(i);at=s.t;branch=id;}
 return {value,at,branch};
}
export function solve(c:Circuit,s:Scenario):Run{
 const base={version:1 as const,id:`run-${Date.now()}-${c.id}`,created:new Date().toISOString(),circuit:structuredClone(c),scenario:structuredClone(s),solver:{id:SOLVER,version:'1.0.0',dt:s.dt,refinedDt:s.dt/2,relativePeakDifference:0,pivotTolerance:1e-25,seed:null},samples:[] as Snapshot[],warnings:['Linear lumped RC screening, not arc inception or flight/human safety validation.','Self capacitances are electrostatic coupling to a mathematical 0 V datum, not conductive Earth ground.','All sources transfer charge between two explicit nodes; closed-system charge is redistributed.','Backward Euler numerically dissipates energy; capacitor current at event instants is UNSUPPORTED.']};
 try{
  const coarse=integrate(c,s,s.dt),fine=integrate(c,s,s.dt/2),p=peak(fine.samples,c),pc=peak(coarse.samples,c);
  const relativePeakDifference=Math.abs(p.value-pc.value)/Math.max(p.value,1e-30);
  const dv=(x:Snapshot)=>x.v.glove-x.v.lander;
  const before=fine.samples.filter(x=>x.t<=s.touch+1e-10&&!(Math.abs(x.t-s.touch)<1e-10&&x.side==='post'));
  let lastOutside=-1;before.forEach((x,i)=>{if(Math.abs(dv(x))>s.threshold)lastOutside=i;});
  const warning=[...base.warnings];
  if(!c.nodes.some(n=>n.id==='glove')||!c.nodes.some(n=>n.id==='lander'))warning.push('Touch metrics UNSUPPORTED: named glove and lander terminals required.');
  if(relativePeakDifference>.02)warning.push('Peak step sensitivity exceeds 2%; refine dt before interpreting the peak.');
  if(Math.abs(fine.energyResidual)/fine.energyScale>.02)warning.push(`Energy balance residual ${(100*Math.abs(fine.energyResidual)/fine.energyScale).toFixed(2)}% of modeled energy scale exceeds 2%; numerical dissipation is significant. Refine dt. Peak agreement alone is not convergence.`);
  const chargeScale=Math.max(1e-30,...Object.values(fine.samples[0].q).map(Math.abs));
  if(Math.abs(fine.chargeBalanceError)/chargeScale>1e-6)warning.push('Charge balance drift exceeds 1 ppm of initial node-charge scale; stiff finite wires may require larger modeled resistance or finer steps.');
  if(s.events.some(e=>e.kind==='capacitance'))warning.push('Approach uses explicit C steps conserving charge; mechanical work from changing C is accounted, no electric field calculated.');
  return {...base,status:'COMPLETE',samples:fine.samples,warnings:warning,solver:{...base.solver,relativePeakDifference},metrics:{preTouch:dv(before.at(-1)!),peak:p.value,peakAt:p.at,peakBranch:p.branch,firstCrossing:before.find(x=>Math.abs(dv(x))<=s.threshold)?.t??null,staysBelow:before[lastOutside+1]?.t??null,chargeBalanceError:fine.chargeBalanceError,energyResidual:fine.energyResidual}};
 }catch(e){return {...base,status:'FAILED',error:String(e)};}
}
export function netlist(c:Circuit,s:Scenario){
 const v=compile(c,s);
 return JSON.stringify({format:'lunar-esd-compiled-rc',version:1,units:'SI',reference:'Mathematical electrostatic datum; no conductive reservoir',...v},null,2);
}
