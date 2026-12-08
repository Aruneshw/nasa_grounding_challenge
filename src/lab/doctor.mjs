import {existsSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const ng=spawnSync('ngspice',['--version'],{encoding:'utf8',timeout:2000});
const packageJSON=JSON.parse(readFileSync('package.json','utf8'));
console.log(JSON.stringify({
 node:process.version,nodeSupported:Number(process.versions.node.split('.')[0])>=22,
 buildExists:existsSync('dist/lab.html'),
 staticEntry:'http://127.0.0.1:4173/lab.html',
 solver:'Local browser Web Worker, linear RC backward Euler v1; no network dependency',
 ngspice:{installed:ng.status===0,adapter:'NOT IMPLEMENTED — browser cannot launch native binary',preferredFutureBoundary:'Bounded local service accepting validated typed graphs only'},
 pinnedDependencies:packageJSON.dependencies,
 originalApplication:'http://127.0.0.1:4173/',
 limits:{nodes:24,components:96,events:128,steps:12000,workerTimeoutSeconds:30},
},null,2));
