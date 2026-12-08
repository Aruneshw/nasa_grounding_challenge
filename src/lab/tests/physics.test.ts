import test from 'node:test';
import assert from 'node:assert/strict';
import {solve,compile} from '../solver';
import {presets,scenario,schedule,initialProject,component} from '../seeds';
import {type Circuit,type Scenario,illustrative,parseProject,validateCircuit} from '../schema';
import {formula,quantity} from '../formulas';
function pair():[Circuit,Scenario]{
 const c:Circuit={version:1,id:'analytic',name:'Two-body charge sharing',explanation:'Analytic closed RC',nodes:[
  {id:'glove',name:'Glove',c:1e-6,initial:10,x:0,y:0,regions:[],material:'conductor',evidence:illustrative},
  {id:'lander',name:'Lander',c:1e-6,initial:0,x:100,y:0,regions:[],material:'conductor',evidence:illustrative}],components:[component('r','resistor','glove','lander',1e6)]};
 const s:Scenario={version:1,id:'analytic',name:'Analytic',end:2,dt:.005,touch:1,threshold:2,thresholdBy:'analytic test',initialMode:'voltage',chargeScale:1,capacitanceScale:1,events:[],evidence:illustrative};return [c,s];
}
test('closed two-body RC: independent exponential, charge sharing, conservation and step convergence',()=>{
 const [c,s]=pair(),r=solve(c,s);assert.equal(r.status,'COMPLETE',r.error);
 const end=r.samples.at(-1)!;
 const expected=10*Math.exp(-s.end/(1e6*.5e-6));
 const actual=end.v.glove-end.v.lander;assert.ok(Math.abs(actual-expected)<.004);
 assert.ok(Math.abs(end.v.glove+end.v.lander-10)<1e-9);
 assert.ok(Math.abs(r.metrics!.chargeBalanceError)<1e-15);
 const finer=solve(c,{...s,dt:.0025});assert.ok(Math.abs((finer.samples.at(-1)!.v.glove-finer.samples.at(-1)!.v.lander)-expected)<Math.abs(actual-expected));
});
test('single capacitance discharge against symmetric floating partner has analytic effective C',()=>{
 const [c,s]=pair();c.nodes[1].c=3e-6;const r=solve(c,s),last=r.samples.at(-1)!;
 const expected=10*Math.exp(-2/.75);assert.ok(Math.abs(last.v.glove-last.v.lander-expected)<.005);
 assert.ok(Math.abs(last.q.glove+last.q.lander-10e-6)<1e-14);
});
test('isolated patch keeps signed charge; finite switch has exact pre/post bounded current',()=>{
 const [c,s]=pair();c.components[0].open=true;s.events=[{id:'connect',t:.7,kind:'resistance',target:'r',value:1e6,label:'connect'}];
 const r=solve(c,s);assert.equal(r.status,'COMPLETE');
 assert.ok(Math.abs(r.samples.find(x=>x.t===.7&&x.side==='pre')!.v.glove-10)<1e-12);
 assert.ok(Math.abs(r.samples.find(x=>x.t===.7&&x.side==='post')!.i.r-1e-5)<1e-16);
 const iso=solve({...c,components:[]},{...s,events:[]});
 assert.ok(iso.samples.every(x=>Math.abs(x.q.glove-1e-5)<1e-18));
});
test('mutual capacitance charge initialisation and approach preserve node charge',()=>{
 const [c,s]=pair();c.components=[component('mutual','capacitor','glove','lander',1e-6)];c.nodes[0].initial=-1e-6;s.initialMode='charge';
 s.events=[{id:'approach',t:1,kind:'capacitance',target:'glove',value:2e-6,label:'C step'}];
 const r=solve(c,s);assert.equal(r.status,'COMPLETE');assert.ok(r.samples.every(x=>Math.abs(x.q.glove+1e-6)<1e-16));assert.ok(Math.abs(r.metrics!.chargeBalanceError)<1e-16);
});
test('malformed imports, unsupported components, ideal shorts and invalid event targets fail closed',()=>{
 const [c,s]=pair();assert.throws(()=>parseProject('{"version":2}'));assert.throws(()=>quantity('process.exit()','V'));
 assert.throws(()=>validateCircuit({...c,components:[{...c.components[0],kind:'diode' as any}]}));
 assert.equal(solve({...c,components:[{...c.components[0],value:0}]},s).status,'FAILED');
 assert.equal(solve(c,{...s,events:[{id:'bad',t:1,kind:'resistance',target:'absent',value:1,label:'bad'}]}).status,'FAILED');
 assert.equal(solve({...c,nodes:c.nodes.map(n=>({...n,c:0}))},s).status,'FAILED');
 const p=initialProject(),loaded=parseProject(JSON.stringify(p));assert.deepEqual(loaded,p);
});
test('formula units, missing values, threshold time and polarity ambiguity',()=>{
 assert.equal(quantity('100 MΩ','Ω'),1e8);assert.equal(quantity('200 pF','F'),2e-10);assert.throws(()=>quantity('3 A','V'));
 assert.equal(formula('tau',{R:'1 MΩ',C:'1 uF'}).value,1);
 assert.ok(Math.abs(formula('discharge',{V:'1 V',V0:'10 V',R:'1 MΩ',C:'1 uF'}).value-Math.log(10))<1e-12);
 assert.deepEqual(formula('energy',{E:'50 J',C:'1 F'}).alternatives,[10,-10]);
 assert.throws(()=>formula('tau',{R:'1 MΩ'}));assert.throws(()=>formula('tau',{R:'1 MΩ',C:'1 A'}));
});
test('deterministic compile and repeated real A/B/C/D; capacitor not predetermined winner',()=>{
 const circuits=presets().slice(0,4),sc=scenario();
 const a=circuits.map(c=>solve(c,schedule(c,sc))),b=circuits.map(c=>solve(c,schedule(c,sc)));
 for(let i=0;i<4;i++){assert.equal(a[i].status,'COMPLETE',a[i].error);assert.deepEqual(a[i].samples,b[i].samples);}
 // Matched initial voltage: adding storage capacitance can prolong equalization.
 const voltage=circuits.map(c=>({...c,nodes:c.nodes.map(n=>({...n,initial:n.id==='lander'?0:-50000}))}));
 const vs={...sc,initialMode:'voltage' as const};
 const r=voltage.map(c=>solve(c,schedule(c,vs)));
 assert.ok(Math.abs(r[3].metrics!.preTouch)>Math.abs(r[2].metrics!.preTouch),'Storage case should be worse in this explicitly matched-voltage case');
 assert.deepEqual(compile(circuits[0],sc),compile({...circuits[0],nodes:[...circuits[0].nodes].reverse(),components:[...circuits[0].components].reverse()},sc));
 console.log(JSON.stringify({comparison:a.map(r=>({name:r.circuit.name,metrics:r.metrics})),matchedVoltage:r.map(r=>({name:r.circuit.name,preTouch:r.metrics?.preTouch}))}));
});
