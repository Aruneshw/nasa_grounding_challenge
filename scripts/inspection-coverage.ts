import {partsFor,packages,newProject} from '../src/model';
import {inspectionFor} from '../src/inspection';
import {writeFileSync} from 'node:fs';
const project=newProject();
const rows=packages.flatMap(pkg=>partsFor(pkg.id).map(part=>{
 const r=inspectionFor(partsFor(pkg.id),part.id);
 return {package:pkg.id,id:part.id,parent:part.parent,mode:r.mode,group:r.group,node:part.node??null,contacts:project.network.edges.filter(e=>part.node&&(e.a===part.node||e.b===part.node)).map(e=>e.id),errors:[...(!r.part?['missing ID']:[]),...(!r.wrist&&r.group==='wrist'?['unrelated wrist fallback']:[])]};
}));
writeFileSync('test-results/inspection-coverage.json',JSON.stringify(rows,null,2));
console.log(`${rows.length} instances resolved; ${rows.filter(r=>r.errors.length).length} resolver errors. Reference-only packages have no installed instances.`);
