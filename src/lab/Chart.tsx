import type {Run} from './schema';
export function Chart({runs,node,branch,metric,time,onTime}:{runs:Run[];node:string;branch:string;metric:'voltage'|'current'|'charge'|'energy';time:number;onTime:(t:number)=>void}){
 const valid=runs.filter(r=>r.status==='COMPLETE'),end=Math.max(1,...valid.map(r=>r.scenario.end));
 const value=(s:Run['samples'][number])=>metric==='voltage'?(s.v[node]??NaN)-(s.v.lander??NaN):metric==='current'?s.i[branch]??NaN:metric==='charge'?s.q[node]??NaN:s.energy;
 const values=valid.flatMap(r=>r.samples.map(value)).filter(Number.isFinite),lo=Math.min(0,...values),hi=Math.max(0,...values),range=hi-lo||1;
 const y=(v:number)=>195-(v-lo)/range*155,x=(t:number)=>85+t/end*840;
 const colors=valid.length===1?['#57cad4']:['#b2bcc1','#cfaa76','#57cad4','#ece6d7','#8eaaa2'];
 return <div><h2>{metric==='voltage'?`${node} − lander voltage`:metric==='current'?`${branch} current (a → b)`:metric==='charge'?`${node} charge`:'Network stored energy'}</h2>
 {!valid.length?<p>NOT RUN · Run a scenario to generate traces.</p>:<><div className="lab-legend">{valid.map((r,i)=><span key={r.id} style={{color:colors[i%5]}}>━ {r.circuit.name}</span>)}</div>
  <svg viewBox="0 0 960 240" className="lab-chart" data-time={time} data-metric={metric} aria-label={`Solved ${metric} trace`} onClick={e=>{const m=e.currentTarget.getScreenCTM();if(!m)return;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());onTime(Math.max(0,Math.min(end,(p.x-85)/840*end)));}}>
 {[0,.25,.5,.75,1].map(f=><g key={f}><line x1="85" x2="925" y1={195-f*155} y2={195-f*155} stroke="#34454c"/><text x="76" y={199-f*155} textAnchor="end">{(lo+f*range).toExponential(1)}</text><text x={x(f*end)} y="223" textAnchor="middle">{(f*end).toFixed(1)} s</text></g>)}
 <text x="10" y="20">{metric==='voltage'?'V':metric==='current'?'A':metric==='charge'?'C':'J'}</text>
  {valid.map((r,i)=>{let gap=true;const d=r.samples.map(s=>{const v=value(s);if(!Number.isFinite(v)){gap=true;return '';}const cmd=gap?'M':'L';gap=false;return `${cmd}${x(s.t)},${y(v)}`;}).join(' ');return <path key={r.id} d={d} fill="none" stroke={colors[i%5]} strokeWidth="2"/>;})}
 {valid[0].scenario.events.map((e,i)=><g key={e.id}><title>{e.label} · {e.t} s</title><line x1={x(e.t)} x2={x(e.t)} y1="35" y2="195" stroke="#809299" opacity=".45" strokeDasharray="3 5"/><text x={x(e.t)} y={12+(i%2)*14} textAnchor="middle">{e.t}s</text></g>)}
 <line x1={x(time)} x2={x(time)} y1="35" y2="195" stroke="#fff"/>
 </svg></>}
 </div>;
}
