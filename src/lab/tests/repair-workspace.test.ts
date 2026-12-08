import test from 'node:test';
import assert from 'node:assert/strict';
import {addPart,connect,electrical,electricalKey,editable,placement,remove,dangling} from '../workspace';
import {presets,scenario} from '../seeds';
import {validateCircuit,parseProject} from '../schema';
import {solve} from '../solver';
import {spice} from '../spice';
test('pin connections survive placement/rotation and independent views; deletion/reconnect change physics',()=>{
 let c=presets()[2];const added=addPart(c,'capacitor',{x:700,y:400},'physical');c=added.circuit;
 assert.equal(dangling(c).length,2);
 c=connect(c,{part:added.id,pin:'a'},{part:'glove',pin:'terminal'},'physical',[{x:400,y:400}]);
 c=connect(c,{part:added.id,pin:'b'},{part:'lander',pin:'terminal'},'physical',[]);
 assert.equal(dangling(c).length,0);
 const key=electricalKey(c),x=editable(c);x.workspace!.layouts.physical[added.id]={x:900,y:540,rotation:90};
 assert.equal(electricalKey(x),key);
 assert.equal(placement(x,added.id,'schematic').rotation,0);
 const wire=c.workspace!.connections[0];
 const changed=connect(c,wire.from,{part:'frame',pin:'terminal'},'physical',[],wire.id);
 assert.notEqual(electricalKey(changed),key);
 assert.equal(electrical(changed).components.at(-2)!.b,'frame');
 assert.equal(dangling(remove(c,wire.id)).length,1);
 validateCircuit(changed);
});
test('bounded workspace validation rejects absent pins and malformed layouts',()=>{
 const c=editable(presets()[0]);c.workspace!.connections=[{id:'wire-bad',from:{part:'absent',pin:'a'},to:{part:'glove',pin:'terminal'},resistance:1,routes:{}}];
 assert.throws(()=>validateCircuit(c),/endpoint/);
 c.workspace!.connections=[];c.workspace!.layouts.physical.glove={x:Infinity,y:0,rotation:0};
 assert.throws(()=>validateCircuit(c),/placement/);
});
test('generated SPICE is data-only; dynamic C export is explicitly rejected',()=>{
 const c=presets()[2],s=scenario();assert.throws(()=>spice(c,s),/changing capacitance/);
 s.events=s.events.filter(e=>e.kind!=='capacitance');const text=spice(c,s);
 assert.match(text,/\.tran/);assert.match(text,/IC=/);assert.match(text,/NO conductive Earth ground/);assert.ok(!text.includes('.control'));
});
test('a finite-wire RC still follows the two-capacitor analytic decay and conserves charge',()=>{
 const base=presets()[0];
 const c0={...structuredClone(base),id:'wire-analytic',name:'Wire analytic',components:[],workspace:undefined,nodes:[
  {...structuredClone(base.nodes[0]),id:'glove',c:1e-9,initial:1e-6},
  {...structuredClone(base.nodes[3]),id:'lander',c:1e-9,initial:0}
 ]};
 const added=addPart(c0,'resistor',{x:500,y:300},'physical');let c=added.circuit;
 c.components.find(b=>b.id===added.id)!.value=1e6;
 c=connect(c,{part:added.id,pin:'a'},{part:'glove',pin:'terminal'},'physical',[]);
 c=connect(c,{part:added.id,pin:'b'},{part:'lander',pin:'terminal'},'physical',[]);
 const s={...scenario(),id:'wire-analytic-scenario',end:.005,dt:1e-5,touch:.004,events:[]};
 const r=solve(c,s);assert.equal(r.status,'COMPLETE',r.error);
 // Equal 1 nF terminals joined through 1 MΩ: Vdiff = 1000 V * exp(-t/(R*C/2)).
 const target=5e-4,expected=1000*Math.exp(-target/(1e6*5e-10));
 const sample=r.samples.filter(x=>x.t<=target).at(-1)!;
 const measured=sample.v.glove-sample.v.lander;
 assert.ok(Math.abs(measured-expected)/expected<.03,`wire RC ${measured} vs ${expected}`);
 assert.ok(Math.abs(r.metrics!.chargeBalanceError)<1e-12,`charge drift ${r.metrics!.chargeBalanceError}`);
 assert.ok(electrical(c).components.some(b=>b.id.startsWith('wire-')&&b.kind==='wire'));
});
test('an open branch has exactly zero current; current source sign reversal is solved',()=>{
 const c=presets()[0],s=scenario();s.events=s.events.filter(e=>e.kind!=='capacitance');
 s.events.push({id:'reverse',t:7,kind:'current',target:'walk',value:1e-9,label:'Reverse current'});
 const r=solve(c,s);assert.equal(r.status,'COMPLETE',r.error);
 assert.ok(r.samples.filter(x=>x.t<5).every(x=>x.i.touch===0));
 assert.ok(r.samples.find(x=>x.t===7&&x.side==='post')!.i.walk>0);
 assert.ok(r.samples.find(x=>x.t===6.5&&x.side==='post')!.i.walk<0);
});
