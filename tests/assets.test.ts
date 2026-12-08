import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inspectGLTF} from '../src/assets';
import {importModule} from '../src/modules';
import {newProject} from '../src/model';
const bytes=(x:unknown)=>new TextEncoder().encode(JSON.stringify(x)).buffer;
test('glTF mapping preserves instances, hierarchy and shared definitions',()=>{
 const x=inspectGLTF(bytes({asset:{version:'2.0'},scenes:[{nodes:[0]}],nodes:[{name:'Assembly',children:[1,2]},{name:'Bolt A',mesh:0},{name:'Bolt B',mesh:0}],meshes:[{primitives:[{}]}]}),'bolts.gltf');
 assert.equal(x.hierarchy.length,3);assert.equal(x.hierarchy[1].definition,x.hierarchy[2].definition);assert.notEqual(x.hierarchy[1].id,x.hierarchy[2].id);
 assert.equal(Object.keys(x.mapping).length,2);
});
test('asset import rejects external downloads, unsupported versions and cyclic hierarchies',()=>{
 assert.throws(()=>inspectGLTF(bytes({asset:{version:'2.0'},buffers:[{uri:'https://example.com/data.bin'}]}),'x.gltf'),/embedded/);
 assert.throws(()=>inspectGLTF(bytes({asset:{version:'1.0'}}),'x.gltf'),/2.0/);
 assert.throws(()=>inspectGLTF(bytes({asset:{version:'2.0'},nodes:[{children:[0]}],scenes:[{nodes:[0]}]}),'x.gltf'),/Cyclic/);
});
test('module templates retain external endpoints and remap every local identity',()=>{
 const p=newProject();const text=JSON.stringify({format:'lunar-module',module:{id:'source',name:'Floating collector',ports:['source:in'],elements:['r']},nodes:[{id:'source:in',c:5e-12,v:0,evidence:'designer'}],edges:[{id:'r',a:'cuff',b:'source:in',kind:'resistor',value:1e8,evidence:'designer'}]});
 importModule(p,text);importModule(p,text);
 assert.notEqual(p.modules[0].ports[0],p.modules[1].ports[0]);assert.equal(p.network.edges.at(-1)!.a,'cuff');assert.equal(p.network.edges.at(-1)!.b,p.modules[1].ports[0]);assert.equal(p.modules[0].active,true);
});
