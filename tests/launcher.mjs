import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import http from 'node:http';
import assert from 'node:assert/strict';
const source=process.cwd(),root='/tmp/opencode/Lunar Lab launcher space test';
await mkdir(root,{recursive:true});
await cp(path.join(source,'scripts'),path.join(root,'scripts'),{recursive:true});
await cp(path.join(source,'dist'),path.join(root,'dist'),{recursive:true});
for(const f of ['package.json','package-lock.json','.npmrc','start-lunarlab.sh','Start-LunarLab.ps1','Start-LunarLab.cmd'])await cp(path.join(source,f),path.join(root,f));
const foreign=http.createServer((req,res)=>res.end('Foreign service; must survive'));
await new Promise((r,j)=>{foreign.once('error',j);foreign.listen(4174,'127.0.0.1',r);});
const child=spawn('bash',[path.join(root,'start-lunarlab.sh'),'--no-open'],{cwd:root,stdio:['ignore','pipe','pipe']});
let output='';child.stderr.on('data',d=>output+=d);
let url='';
try{
 await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error(output||'Launcher timeout')),120000);
  child.stdout.on('data',d=>{output+=d;const m=output.match(/Ready: (http:\/\/127\.0\.0\.1:\d+)/);if(m){url=m[1];clearTimeout(timer);resolve();}});
  child.once('exit',code=>{clearTimeout(timer);reject(Error(`Early launcher exit ${code}\n${output}`));});
 });
 assert.notEqual(url,'http://127.0.0.1:4174');
 const healthy=await fetch(url+'/__lunarlab/health').then(r=>r.json());assert.equal(healthy.app,'lunar-suit-charge-lab');
 const second=spawn('bash',[path.join(root,'start-lunarlab.sh'),'--no-open'],{cwd:root});let reused='';second.stdout.on('data',d=>reused+=d);await once(second,'exit');assert.match(reused,/Reusing healthy instance/);
 child.kill('SIGTERM');await once(child,'exit');
 assert.equal(await fetch('http://127.0.0.1:4174').then(r=>r.text()),'Foreign service; must survive');
 assert.equal((await fetch('http://127.0.0.1:4173/__lunarlab/health').then(r=>r.json())).app,'lunar-suit-charge-lab');
 await mkdir('test-results',{recursive:true});await writeFile('test-results/launcher.txt',`PASS paths containing spaces, first-run setup, occupied foreign port, readiness, instance reuse, ownership-aware shutdown.\n${output}\n${reused}\nActual OS:\n${await readFile('/etc/os-release','utf8')}`);
 console.log('PASS launcher: space path, pinned setup, occupied port, readiness, reuse, own-process-only shutdown');
}finally{child.kill('SIGTERM');foreign.close();}
