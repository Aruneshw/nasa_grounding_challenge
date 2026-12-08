import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const instance=createHash('sha256').update(root).digest('hex').slice(0,16),app='lunar-suit-charge-lab';
const args=process.argv.slice(2),noOpen=args.includes('--no-open');
const nodeMajor=Number(process.versions.node.split('.')[0]);
if(nodeMajor<22){console.error('Node.js 22 LTS or newer is required. Install it per-user from https://nodejs.org and restart this launcher.');process.exit(1);}
console.log(`Lunar Suit Charge Lab\nProject: ${root}\nLocal-only service. Ctrl+C stops only this launcher’s server.`);
async function health(port){
 try{const r=await fetch(`http://127.0.0.1:${port}/__lunarlab/health`,{signal:AbortSignal.timeout(500)});const data=await r.json();return data.app===app&&data.instance===instance;}catch{return false;}
}
function openBrowser(url){
 if(noOpen)return;
 const [bin,argv]=process.platform==='win32'?['rundll32',['url.dll,FileProtocolHandler',url]]:process.platform==='darwin'?['open',[url]]:['xdg-open',[url]];
 const child=spawn(bin,argv,{stdio:'ignore',detached:true});child.on('error',()=>console.log(`Open this address in your browser: ${url}`));child.unref();
}
for(let port=4173;port<4194;port++)if(await health(port)){const url=`http://127.0.0.1:${port}`;console.log(`Reusing healthy instance: ${url}`);openBrowser(url);process.exit(0);}
function run(script,argv){
 const result=spawnSync(script,argv,{cwd:root,stdio:'inherit',shell:process.platform==='win32'&&script==='npm.cmd'});
 if(result.error||result.status!==0){console.error(`Setup failed: ${script}. Check Node/npm, internet access for first setup, and write permission on this directory. No administrator access is required.`);process.exit(1);}
}
if(!existsSync(path.join(root,'node_modules','vite','bin','vite.js'))){
 console.log('First-run setup: installing lockfile-pinned dependencies. Internet is needed only for setup.');
 run(process.platform==='win32'?'npm.cmd':'npm',['ci','--no-audit','--no-fund','--no-bin-links']);
}
// Production bundle is self-contained. Rebuild only when requested or absent.
if(!existsSync(path.join(root,'dist','index.html'))||args.includes('--build')){
 console.log('Building offline application…');
 run(process.execPath,['node_modules/typescript/bin/tsc','--noEmit']);
 run(process.execPath,['node_modules/vite/bin/vite.js','build']);
}
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.glb':'model/gltf-binary','.gltf':'model/gltf+json'};
const server=http.createServer(async(req,res)=>{
 try{
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end();return;}
  const host=req.headers.host??'';if(!/^127\.0\.0\.1:\d+$/.test(host)&&!/^localhost:\d+$/.test(host)){res.writeHead(403);res.end('Loopback host required');return;}
  const url=new URL(req.url,'http://127.0.0.1');
  if(url.pathname==='/__lunarlab/health'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({app,instance,version:'1.0.0'}));return;}
  const pathname=decodeURIComponent(url.pathname),base=path.join(root,'dist'),target=path.resolve(base,'.'+(pathname==='/'?'/index.html':pathname));
  if(!target.startsWith(base+path.sep)){res.writeHead(403);res.end();return;}
  if(!(await stat(target)).isFile()){res.writeHead(404);res.end();return;}
  const body=await readFile(target);res.writeHead(200,{'Content-Type':mime[path.extname(target)]??'application/octet-stream','X-Content-Type-Options':'nosniff','Cache-Control':'no-cache','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; worker-src 'self' blob:; connect-src 'self' blob: data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"});res.end(req.method==='HEAD'?undefined:body);
 }catch{res.writeHead(404);res.end('Not found');}
});
let port;
for(let candidate=4173;candidate<4194;candidate++){
 try{await new Promise((resolve,reject)=>{const onError=e=>{server.off('listening',onListen);reject(e);};const onListen=()=>{server.off('error',onError);resolve();};server.once('error',onError);server.once('listening',onListen);server.listen(candidate,'127.0.0.1');});port=candidate;break;}catch(e){if(e.code!=='EADDRINUSE')throw e;console.log(`Port ${candidate} occupied; trying next port.`);}
}
if(!port){console.error('Ports 4173–4193 are occupied. Close an unused service and retry.');process.exit(1);}
const url=`http://127.0.0.1:${port}`;
if(!await health(port)){server.close();throw Error('Readiness check failed.');}
console.log(`Ready: ${url}\nOffline demo available. Renderer acceleration is selected by your browser; solver runs on CPU.`);
openBrowser(url);
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{console.log('Stopping owned Lunar Lab server.');server.close(()=>process.exit(0));server.closeAllConnections();});
