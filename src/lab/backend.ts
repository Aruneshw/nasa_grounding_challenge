import type {Circuit,Scenario,Run} from './schema';
export function runWorker(circuit:Circuit,scenario:Scenario):Promise<Run>{
 if(new URLSearchParams(location.search).has('solver-off'))return Promise.reject(Error('Solver disabled. Remove ?solver-off to enable the local RC worker.'));
 return new Promise((resolve,reject)=>{
  const w=new Worker(new URL('./worker.ts',import.meta.url),{type:'module'});
  const timer=setTimeout(()=>{w.terminate();reject(Error('Solver worker timeout (30 seconds)'));},30000);
  const done=()=>{clearTimeout(timer);w.terminate();};
  w.onerror=e=>{done();reject(Error(`Worker unavailable: ${e.message}`));};
  w.onmessage=({data})=>{done();data.error?reject(Error(data.error)):resolve(data.run);};
  w.postMessage({id:'solve',circuit,scenario});
 });
}
