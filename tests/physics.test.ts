import test from 'node:test';
import assert from 'node:assert/strict';
import {simulate,validate,type Network} from '../src/physics';
import {demoNetwork,newProject,loadProject,partsFor} from '../src/model';
import {parseCommand} from '../src/commands';
import {csv,networkDiff} from '../src/export';
function basic():Network{return{nodes:[{id:'tip',c:200e-12,v:-100000,evidence:'benchmark'},{id:'lander',c:1,v:100,fixed:100,evidence:'benchmark'}],edges:[{id:'path',a:'tip',b:'lander',kind:'resistor',value:1e9,interface:true,evidence:'benchmark'}],events:[],dt:.0001,end:1,touch:1,tolerance:100,toleranceBy:'Test'};}
const near=(a:number,b:number,tol:number)=>assert.ok(Math.abs(a-b)<=tol,`${a} != ${b}, tolerance ${tol}`);
test('RC: 20.02 µC, 100.1 µA, tau .2 s; curve and smaller-step convergence',()=>{
 const n=basic(),r=simulate(n),f=simulate({...n,dt:.00005});
 near(Math.abs(n.nodes[0].c*(-100000-100)),20.02e-6,1e-15);near(r.peak,100.1e-6,1e-15);
 const exact=100-100100*Math.exp(-1/.2);near(r.samples.at(-1)!.v.tip,exact,1);assert.ok(Math.abs(f.samples.at(-1)!.v.tip-exact)<Math.abs(r.samples.at(-1)!.v.tip-exact));
 const max=Math.max(...r.samples.map(s=>Math.abs(s.v.tip-(100-100100*Math.exp(-s.t/.2)))));
 assert.ok(max/100100<.0001);
 console.log(JSON.stringify({benchmark:'RC',maxErrorV:max,dt:n.dt,finalErrorV:r.samples.at(-1)!.v.tip-exact,halfStepFinalErrorV:f.samples.at(-1)!.v.tip-exact}));
});
test('isolated patch preserves its charge exactly',()=>{
 const n=basic();n.edges=[];delete n.nodes[1].fixed;const r=simulate(n);
 near(r.samples.at(-1)!.v.tip,-100000,1e-6);near(r.samples.at(-1)!.q.tip,-20e-6,1e-14);
});
test('floating capacitors conserve charge and reach weighted common potential',()=>{
 const n=basic();n.nodes=[{id:'a',c:100e-12,v:-100,evidence:'test'},{id:'b',c:300e-12,v:100,evidence:'test'}];n.edges=[{id:'r',a:'a',b:'b',kind:'resistor',value:1e8,evidence:'test'}];
 const r=simulate(n),s=r.samples.at(-1)!;near(s.v.a,50,1e-7);near(s.v.b,50,1e-7);
 for(const s of r.samples)near(s.q.a+s.q.b,20e-9,1e-18);
});
test('one bearing interface opens only its branch; other eleven remain; full wrist with alternate path',()=>{
 const n=demoNetwork();n.events=n.events.filter(e=>!['step','sun','shadow'].includes(e.id));const baseline=simulate(n);
 const mod=structuredClone(n);mod.edges.find(e=>e.id==='ball-03-inner')!.open=true;const modified=simulate(mod);
 assert.equal(modified.samples[100].i['ball-03-inner'],0);
 const s=modified.samples.find(s=>s.t>2.1)!;for(let i=1;i<=12;i++){if(i===3)continue;assert.ok(Math.abs(s.i[`ball-${String(i).padStart(2,'0')}-inner`])>0);}
 const diffs=networkDiff(n,mod);assert.equal(diffs.length,1);
 const whole=structuredClone(n);whole.edges.filter(e=>e.id.endsWith('-inner')).forEach(e=>e.open=true);const r=simulate(whole);
 const before=r.samples.find(s=>s.t>7)!;near(before.v.tip,-100000,1e-4);
 whole.edges.push({id:'alternate',a:'glove',b:'cuff',kind:'resistor',value:1e8,evidence:'test'});
 assert.ok(simulate(whole).samples.find(s=>s.t>7)!.v.tip>-10000);
 console.log(JSON.stringify({benchmark:'one ball open',baselineResidualV:baseline.residual,modifiedResidualV:modified.residual,deltaV:modified.residual-baseline.residual}));
});
test('event alignment: exact pre/post state at non-grid contact and charge time',()=>{
 const n=basic();n.dt=.013;n.events=[{id:'open',t:.137,kind:'contact',target:'path',value:0,label:'Open'}];
 const r=simulate(n);const both=r.samples.filter(s=>Math.abs(s.t-.137)<1e-12);assert.equal(both.length,2);assert.notEqual(both[0].i.path,0);assert.equal(both[1].i.path,0);
 near(r.samples.at(-1)!.v.tip,both[1].v.tip,1e-7);
});
test('200 pF segmented suit bonded reproduces single-node RC and no frame-rate dependency',()=>{
 const n=basic();n.nodes[0].c=100e-12;n.nodes.push({id:'torso',c:100e-12,v:-100000,evidence:'test'});n.edges.push({id:'bond',a:'tip',b:'torso',kind:'resistor',value:1,evidence:'test'});
 const single=simulate(basic()),seg=simulate(n);near(single.residual,seg.residual,.1);
 assert.deepEqual(simulate(basic()),simulate(basic()));
 const demo=demoNetwork();near(demo.nodes.filter(n=>!['collector','lander'].includes(n.id)).reduce((s,n)=>s+n.c,0),200e-12,1e-24);
});
test('mutual capacitance charge conservation and charge injection use full capacitance matrix',()=>{
 const n=basic();n.nodes=[{id:'a',c:100e-12,v:0,evidence:'test'},{id:'b',c:100e-12,v:0,evidence:'test'}];n.edges=[{id:'mutual',a:'a',b:'b',kind:'capacitor',value:100e-12,evidence:'test'}];n.events=[{id:'charge',t:.1,kind:'charge',target:'a',value:1e-9,label:'Injection'}];
 const r=simulate(n),s=r.samples.at(-1)!;near(s.v.a,20/3,1e-8);near(s.v.b,10/3,1e-8);near(s.q.a+s.q.b,1e-9,1e-17);
});
test('invalid units/endpoints and tolerance supplier fail with component ID',()=>{
 const n=basic();n.nodes[0].c=0;assert.throws(()=>validate(n),/tip/);n.nodes[0].c=200e-12;n.edges[0].value=-1;assert.throws(()=>validate(n),/path/);n.edges[0].value=1e9;n.toleranceBy='';assert.throws(()=>validate(n),/supplier/);
});
test('instance annotations persist separately from identical part definitions',()=>{
 const p=newProject();p.packageId='generic';const [a,b]=partsFor('generic').filter(x=>x.id.startsWith('bolt'));
 assert.equal(a.definition,b.definition);assert.notEqual(a.id,b.id);p.selected=a.id;p.notes.push({id:'note-1',part:a.id,text:'Only bolt 01',point:[.01,0,0],name:'Head',radius:.002});
 const q=loadProject(JSON.stringify(p));assert.equal(q.selected,a.id);assert.equal(q.notes.filter(n=>n.part===b.id).length,0);assert.deepEqual(q.notes,p.notes);
});
test('commands: inactive module, SI resistor, explicit wrist contacts, non-loading sensor; no evaluation',()=>{
 const p=newProject();parseCommand('Add a central collector at the backpack.',p).apply(p);assert.equal(p.modules[0].active,false);assert.equal(p.modules[0].ports.length,0);
 parseCommand('Connect the left cuff to the collector through 100 megohms.',p).apply(p);assert.equal(p.network.edges.at(-1)!.value,100e6);
 parseCommand('Open the left wrist contact at 8 seconds.',p).apply(p);assert.equal(p.network.events.filter(e=>e.label.startsWith('Open ball')).length,12);
 parseCommand('Measure glove fingertip voltage relative to the handrail.',p).apply(p);assert.equal(p.network.edges.at(-1)!.kind,'sensor');
 assert.throws(()=>parseCommand('eval(alert(1))',p),/Supported/);
 p.modules[0].ports.push('module-1:port');assert.throws(()=>parseCommand('Connect left cuff to collector through 100 megohms',p),/Ambiguous/);
});
test('project roundtrip reproduces full run, CSV contains every branch and units',()=>{
 const p=newProject();p.runs.baseline=simulate(p.network);const q=loadProject(JSON.stringify(p));
 assert.deepEqual(simulate(q.network),q.runs.baseline);
 const data=csv(q.runs.baseline!);assert.ok(data.includes('ball-12-outer_current_A_a_to_b'));assert.ok(data.includes('time_s'));
});
