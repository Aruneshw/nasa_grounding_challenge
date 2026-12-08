import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newProject,loadProject} from '../src/model';
import {simulate} from '../src/physics';
import {patchValue,surfaces} from '../src/surfaces';
import {csv,networkDiff} from '../src/export';
test('surface event charge, area, density and exported time series agree',()=>{
 const p=newProject(),r=simulate(p.network);
 const pre=r.samples.find(s=>Math.abs(s.t-4)<1e-9&&s.side==='pre')!,post=r.samples.find(s=>Math.abs(s.t-4)<1e-9&&s.side==='post')!;
 assert.ok(pre&&post);
 assert.ok(Math.abs(post.q.tip-pre.q.tip+30e-9)<1e-18);
 const v=patchValue('tip',p.network,post)!;
 assert.equal(v.density,post.q.tip/.0015);
 assert.equal(patchValue('pack-back',p.network,post),null);
 const rows=csv(r).split('\n').map(s=>s.split(','));
 const index=rows[0].indexOf('tip_density_C_per_m2');
 const row=rows.find(row=>Math.abs(Number(row[0])-4)<1e-9&&row[1]==='post')!;
 assert.equal(Number(row[index]),v.density);
 p.runs.baseline=r;
 assert.equal(JSON.stringify(loadProject(JSON.stringify(p)).runs.baseline),JSON.stringify(r));
 for(const s of surfaces.filter(s=>s.node))assert.ok(p.network.nodes.some(n=>n.id===s.node));
});
test('surface scenario single bearing edit leaves every other branch intact',()=>{
 const p=newProject();p.network.edges.find(e=>e.id==='ball-03-inner')!.open=true;
 assert.deepEqual(networkDiff(p.baseline,p.network).map(d=>d.path.split('.').at(-1)),['open']);
 const r=simulate(p.network),s=r.samples.find(s=>s.t>6&&s.t<8)!;
 assert.equal(s.i['ball-03-inner'],0);
 for(let i=1;i<=12;i++)if(i!==3)assert.notEqual(s.i[`ball-${String(i).padStart(2,'0')}-inner`],0);
});
