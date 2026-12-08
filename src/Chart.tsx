import type {Result,Sample} from './physics';
export function Chart({baseline,modified,metric,time,end,selected}:{baseline?:Result;modified?:Result;metric:string;time:number;end:number;selected:string}){
 const densityNode=metric.startsWith('density:')?metric.slice(8):null;
 const read=(s:Sample,r:Result)=>densityNode?(s.q[densityNode]??0)/(r.network.nodes.find(n=>n.id===densityNode)?.area??1)*1e6:metric==='interface'?s.interface*1e6:metric==='branch'?(s.i[selected]??0)*1e6:(s.v[metric]??0)-(s.v.lander??0);
 const vals=[baseline,modified].flatMap(r=>r?r.samples.map(s=>read(s,r)):[]);
 const max=Math.max(0,...vals),min=Math.min(0,...vals),range=max-min||1;
 const lo=min-range*.06,hi=max+range*.06;
 const x=(t:number)=>60+t/end*640,y=(v:number)=>180-(v-lo)/(hi-lo)*150;
 const path=(r:Result)=>r.samples.filter((_,i)=>i%Math.max(1,Math.floor(r.samples.length/1500))===0).map((s,i)=>`${i?'L':'M'}${x(s.t).toFixed(2)} ${y(read(s,r)).toFixed(2)}`).join(' ');
 const currentUnit=metric==='interface'||metric==='branch';
 return <svg className="chart" viewBox="0 0 730 215" role="img" aria-label={`${metric} baseline and modified comparison`}>
 <text x="8" y="16">{densityNode?'µC/m²':currentUnit?'µA':'V vs lander'}</text>
 {Array.from({length:5},(_,i)=>{const value=lo+(hi-lo)*i/4;return <g key={i}><line x1="60" x2="700" y1={y(value)} y2={y(value)} stroke="#35414a"/><text x="54" y={y(value)+4} textAnchor="end">{Math.abs(value)>=1000?`${(value/1000).toFixed(1)}k`:value.toFixed(1)}</text></g>;})}
 {Array.from({length:5},(_,i)=><text key={i} x={x(end*i/4)} y="201" textAnchor="middle">{(end*i/4).toFixed(1)}</text>)}
 <text x="375" y="214" textAnchor="middle">Time (s)</text>
 {baseline&&<path d={path(baseline)} stroke="#44d5e5" strokeWidth="2" fill="none"/>}
 {modified&&<path d={path(modified)} stroke="#ffb640" strokeWidth="2" fill="none"/>}
 <line x1={x(time)} x2={x(time)} y1="25" y2="180" stroke="#dce3e8" strokeDasharray="3 4"/>
 {!baseline&&!modified&&<text x="360" y="105" textAnchor="middle">Run baseline to calculate the first curve</text>}
 </svg>;
}
