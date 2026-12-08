import test from 'node:test';
import assert from 'node:assert/strict';
import type {Network} from '../src/physics';
import {bench,equivalentResistance,fmtOhms} from '../src/bench';
const n=(edges:Network['edges'],nodes:Network['nodes']):Network=>({nodes,edges,events:[],dt:.01,end:1,touch:1,tolerance:100,toleranceBy:'Test'});
const near=(a:number|null,b:number)=>assert.ok(a!==null&&Math.abs(a-b)/b<1e-9,`${a} != ${b}`);
const src:Network['nodes'][number]={id:'ref',c:1,v:0,fixed:0,evidence:'test'};
test('series path is summed, parallel paths are combined',()=>{
 const a=n([{id:'r1',a:'a',b:'b',kind:'resistor',value:1e9,evidence:'t'},{id:'r2',a:'b',b:'ref',kind:'resistor',value:2e9,evidence:'t'}],[{id:'a',c:1e-12,v:0,evidence:'t'},{id:'b',c:1e-12,v:0,evidence:'t'},src]);
 near(equivalentResistance(a,'a'),3e9);
 const p=n([{id:'r1',a:'a',b:'ref',kind:'resistor',value:1e9,evidence:'t'},{id:'r2',a:'a',b:'ref',kind:'resistor',value:1e9,evidence:'t'}],[{id:'a',c:1e-12,v:0,evidence:'t'},src]);
 near(equivalentResistance(p,'a'),5e8);
});
test('open switches are ignored and isolated islands float',()=>{
 const open=n([{id:'r1',a:'a',b:'ref',kind:'switch',value:1e9,open:true,evidence:'t'}],[{id:'a',c:1e-12,v:0,evidence:'t'},src]);
 assert.equal(equivalentResistance(open,'a'),null);
 const floating=n([{id:'r1',a:'a',b:'b',kind:'resistor',value:1e9,evidence:'t'}],[{id:'a',c:1e-12,v:0,evidence:'t'},{id:'b',c:1e-12,v:0,evidence:'t'}]);
 assert.equal(equivalentResistance(floating,'a'),null, 'no fixed reference in a closed loop');
});
test('a fixed node is its own reference and bench reports tau from R and C',()=>{
 assert.equal(equivalentResistance(n([],[src]),'ref'),0);
 const net=n([{id:'r1',a:'a',b:'ref',kind:'resistor',value:1e11,evidence:'t'}],[{id:'a',c:2e-12,v:0,evidence:'t'},src]);
 const b=bench('a',net)!;
 near(b.rEq,1e11);
 near(b.tau!,.2);
 assert.equal(b.floating,false);
 assert.equal(b.checks.length,5);
 assert.ok(b.checks.some((c)=>c.id==='closure'&&c.headline.includes('1e11')===false),'closure check present');
});
test('an unmapped node yields no bench and ohms are human readable',()=>{
 assert.equal(bench(undefined,n([],[])),null);
 assert.equal(bench('missing',n([],[])),null);
 assert.equal(fmtOhms(1e11),'100 GΩ');
 assert.equal(fmtOhms(null),'∞ (no path)');
});
