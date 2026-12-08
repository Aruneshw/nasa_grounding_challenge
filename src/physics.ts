/** SI throughout. Positive current flows a -> b. Positive injected current adds positive charge.
 * V relative to the environment at 0 V. Fixed nodes act as infinite charge reservoirs.
 * Backward Euler: (C/h + G)V[n+1] = C V[n]/h + I + fixed-boundary terms.
 * C includes positive mutual capacitances as Laplacian stamps. Events split steps exactly.
 */
export type Node = { id:string; c:number; v:number; fixed?:number; area?:number; evidence:string };
export type Edge = { id:string; a:string; b:string; kind:'resistor'|'switch'|'capacitor'|'current'|'sensor'; value:number; open?:boolean; interface?:boolean; evidence:string };
export type Event = { id:string; t:number; kind:'contact'|'current'|'charge'|'marker'; target:string; value:number; label:string };
export type Network = { nodes:Node[]; edges:Edge[]; events:Event[]; dt:number; end:number; touch:number; tolerance:number; toleranceBy:string };
export type Sample = { t:number; side?:'pre'|'post'; v:Record<string,number>; i:Record<string,number>; dv:Record<string,number>; q:Record<string,number>; interface:number; transfer:number };
export type Result = { samples:Sample[]; residual:number; peak:number; transfer:number; completion:number|null; warnings:string[]; network:Network };
const finite = (x:number) => Number.isFinite(x);
export function validate(n:Network) {
  if(!Array.isArray(n.nodes)||n.nodes.length===0||n.nodes.length>256||!Array.isArray(n.edges)||!Array.isArray(n.events)) throw Error('Network: 1–256 nodes and element/event arrays required.');
  if(!finite(n.dt)||n.dt<=0||!finite(n.end)||n.end<=0||n.end/n.dt>200000) throw Error('Solver: positive dt/end required; maximum 200,000 steps.');
  if(!finite(n.tolerance)||n.tolerance<=0||!n.toleranceBy.trim()) throw Error('Tolerance: positive volts and supplier required.');
  if(!finite(n.touch)||n.touch<0||n.touch>n.end) throw Error('First touch must fall within the simulation.');
  const ids=new Set<string>();
  for(const x of n.nodes) {
    if(ids.has(x.id)) throw Error(`${x.id}: duplicate node ID`); ids.add(x.id);
    if(!finite(x.c)||x.c<=0||!finite(x.v)||(x.fixed!==undefined&&!finite(x.fixed))) throw Error(`${x.id}: positive capacitance in F and finite voltage in V required.`);
    if(x.area!==undefined&&(!finite(x.area)||x.area<=0)) throw Error(`${x.id}: area must be positive m²`);
  }
  const edgeIds=new Set<string>();
  for(const e of n.edges) {
    if(edgeIds.has(e.id)||ids.has(e.id)) throw Error(`${e.id}: duplicate element ID`); edgeIds.add(e.id);
    if(!ids.has(e.a)||!ids.has(e.b)||e.a===e.b) throw Error(`${e.id}: invalid endpoints ${e.a} → ${e.b}`);
    if(!finite(e.value)||(e.kind!=='current'&&e.kind!=='sensor'&&e.value<=0)) throw Error(`${e.id}: invalid SI value; finite positive R or C required. Use open for an open switch.`);
    if(!['resistor','switch','capacitor','current','sensor'].includes(e.kind)) throw Error(`${e.id}: unsupported element`);
  }
  for(const e of n.events) {
    if(!['contact','current','charge','marker'].includes(e.kind))throw Error(`${e.id}: unsupported event type`);
    if(!finite(e.t)||e.t<0||e.t>n.end||!finite(e.value)) throw Error(`${e.id}: invalid event time/value`);
    if(e.kind==='contact'&&!edgeIds.has(e.target)) throw Error(`${e.id}: missing contact ${e.target}`);
    if(['current','charge'].includes(e.kind)&&!ids.has(e.target)) throw Error(`${e.id}: missing node ${e.target}`);
    if(e.kind==='contact'&&(!['resistor','switch'].includes(n.edges.find(x=>x.id===e.target)!.kind)||e.value<0)) throw Error(`${e.id}: contact value is 0 (open) or positive ohms`);
  }
}
export function linear(a:number[][], b:number[]) {
  a=a.map(r=>r.slice()); b=b.slice();
  for(let k=0;k<b.length;k++){
    let p=k; for(let j=k+1;j<b.length;j++) if(Math.abs(a[j][k])>Math.abs(a[p][k])) p=j;
    if(!finite(a[p][k])||Math.abs(a[p][k])<1e-30) throw Error('Network: singular capacitance/conductance matrix');
    [a[k],a[p]]=[a[p],a[k]]; [b[k],b[p]]=[b[p],b[k]];
    for(let j=k+1;j<b.length;j++){const f=a[j][k]/a[k][k]; for(let l=k;l<b.length;l++)a[j][l]-=f*a[k][l]; b[j]-=f*b[k];}
  }
  const x=b.slice();
  for(let k=b.length-1;k>=0;k--){for(let j=k+1;j<b.length;j++) x[k]-=a[k][j]*x[j]; x[k]/=a[k][k];}
  if(x.some(v=>!finite(v))) throw Error('Network: non-finite solution');
  return x;
}
export function simulate(input:Network):Result {
  validate(input);
  const n=structuredClone(input), ids=n.nodes.map(x=>x.id), idx=Object.fromEntries(ids.map((id,i)=>[id,i]));
  const m=ids.length, C=Array.from({length:m},(_,i)=>Array.from({length:m},(_,j)=>i===j?n.nodes[i].c:0));
  const stamp=(mat:number[][],a:number,b:number,g:number)=>{mat[a][a]+=g;mat[b][b]+=g;mat[a][b]-=g;mat[b][a]-=g;};
  for(const e of n.edges) if(e.kind==='capacitor')stamp(C,idx[e.a],idx[e.b],e.value);
  let v=n.nodes.map(x=>x.fixed??x.v), t=0, transfer=0;
  const currents:number[]=Array(m).fill(0), samples:Sample[]=[], events=[...n.events].sort((a,b)=>a.t-b.t);
  let ei=0;
  function sample(side?:'pre'|'post',old?:number[],h?:number){
    const i:Record<string,number>={},dv:Record<string,number>={};
    for(const e of n.edges){
      const d=v[idx[e.a]]-v[idx[e.b]];dv[e.id]=d;
      i[e.id]=e.kind==='sensor'?0:e.kind==='capacitor'?(old&&h?e.value*(d-(old[idx[e.a]]-old[idx[e.b]]))/h:0):e.kind==='current'?e.value:e.open?0:d/e.value;
    }
    const total=n.edges.filter(e=>e.interface).reduce((s,e)=>s+i[e.id],0);
    const q=Object.fromEntries(ids.map((id,j)=>[id,C[j].reduce((s,c,k)=>s+c*v[k],0)]));
    const s={t,side,v:Object.fromEntries(ids.map((id,j)=>[id,v[j]])),i,dv,q,interface:total,transfer};
    samples.push(s);return s;
  }
  function apply(){
    while(ei<events.length&&Math.abs(events[ei].t-t)<1e-9){
      const e=events[ei++];
      if(e.kind==='contact'){const x=n.edges.find(x=>x.id===e.target)!;x.open=e.value===0;if(e.value>0)x.value=e.value;}
      if(e.kind==='current') currents[idx[e.target]]=e.value;
      if(e.kind==='charge'){
        const rhs=Array(m).fill(0);rhs[idx[e.target]]=e.value;
        const mat=C.map(r=>r.slice());
        n.nodes.forEach((x,j)=>{if(x.fixed!==undefined){mat[j]=Array(m).fill(0);mat[j][j]=1;rhs[j]=0;}});
        const delta=linear(mat,rhs);v=v.map((x,j)=>x+delta[j]);
      }
    }
  }
  sample('pre');apply();sample('post');
  while(t<n.end-1e-10){
    let next=Math.min(t+n.dt,n.end);
    if(ei<events.length)next=Math.min(next,events[ei].t);
    if(t<n.touch-1e-9)next=Math.min(next,n.touch);
    const h=next-t, old=v.slice();
    if(h<=1e-12){t=next;apply();continue;}
    const A=C.map(r=>r.map(x=>x/h));
    const b=C.map((r,j)=>r.reduce((s,c,k)=>s+c*old[k]/h,currents[j]));
    for(const e of n.edges){
      const a=idx[e.a],d=idx[e.b];
      if((e.kind==='resistor'||e.kind==='switch')&&!e.open)stamp(A,a,d,1/e.value);
      if(e.kind==='current'){b[a]-=e.value;b[d]+=e.value;}
    }
    n.nodes.forEach((x,j)=>{if(x.fixed!==undefined){A[j]=Array(m).fill(0);A[j][j]=1;b[j]=x.fixed;}});
    v=linear(A,b);t=next;
    const s=sample('pre',old,h); transfer+=s.interface*h;s.transfer=transfer;
    if(ei<events.length&&Math.abs(events[ei].t-t)<1e-9){apply();sample('post');}
  }
  const voltage=(s:Sample)=>(s.v.tip??s.v.glove??s.v[ids[0]])-(s.v.lander??0);
  const before=samples.filter(s=>s.t<=n.touch+1e-9&&!(s.t===n.touch&&s.side==='post')).at(-1)!;
  let lastOutside=-1; const beforeTouch=samples.filter(s=>s.t<=n.touch+1e-9&&!(Math.abs(s.t-n.touch)<1e-9&&s.side==='post'));
  beforeTouch.forEach((s,i)=>{if(Math.abs(voltage(s))>n.tolerance)lastOutside=i;});
  const completion=beforeTouch[lastOutside+1]?.t??null;
  return {samples,residual:voltage(before),peak:samples.filter(s=>s.t<n.touch).reduce((max,s)=>Math.max(max,Math.abs(s.interface)),0),transfer:before.transfer,completion,
    warnings:['Lumped patch averages, not a pointwise field.','Contact resistances are assumptions; vacuum/dust arcing and mechanical pressure maps are unassessed.',...(!n.nodes.some(x=>x.fixed!==undefined)?['Floating network: charge is redistributed; no fixed-voltage reservoir.']:[])],network:structuredClone(input)};
}
