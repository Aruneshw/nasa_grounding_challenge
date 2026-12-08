/** Isolated adapter over the actual production viewport. No original CSS/state/storage writes. */
import {useMemo,useState,useRef,useEffect} from 'react';
import {Viewport,type ViewHandle} from '../Viewport';
import {newProject,partsFor} from '../model';
import type {Sample} from '../physics';
import type {Circuit,Snapshot} from './schema';
import {electricalKey} from './workspace';
export function Scene({circuit,selected,onSelect,sample,overlay,time=0}:{circuit:Circuit;selected:string;onSelect:(id:string)=>void;sample?:Snapshot;overlay:boolean;time?:number}){
 const [part,setPart]=useState('glove'),[section,setSection]=useState(false),[offset,setOffset]=useState(.5),[flip,setFlip]=useState(false),[explode,setExplode]=useState(false),[status,setStatus]=useState('');
 const view=useRef<ViewHandle>(null),key=electricalKey(circuit);
 const originals=useMemo(()=>partsFor('a7lb'),[]);
 function mapped(id:string){
  let p=originals.find(p=>p.id===id);
  for(let i=0;i<12;i++){const n=circuit.nodes.find(n=>n.regions.includes(p?.id??id));if(n)return n;p=originals.find(a=>a.id===p?.parent);if(!p)break;}
 }
 const parts=useMemo(()=>originals.map(p=>({...p,node:mapped(p.id)?.id})),[key]);
 const project=useMemo(()=>{
  const p=newProject();p.selected=part;p.runs={};p.notes=[];p.modules=[];p.assets=[];
  p.network={...p.network,nodes:circuit.nodes.map(n=>({id:n.id,c:n.c,v:0,evidence:n.evidence.source})),edges:[],events:[]};return p;
 },[key]);
 useEffect(()=>{
  const n=circuit.nodes.find(n=>n.id===selected);
  if(n&&!n.regions.includes(part)){const id=n.regions.find(r=>originals.some(p=>p.id===r));if(id){setPart(id);setSection(false);setExplode(false);}}
 },[selected,key]);
 const solved:Sample|undefined=sample?{t:sample.t,v:sample.v,q:sample.q,i:sample.i,dv:{},interface:0,transfer:0}:undefined;
 function pick(id:string){setPart(id);setSection(false);setExplode(false);const n=mapped(id);if(n)onSelect(n.id);else setStatus(`${id}: no electrical terminal mapped; geometry is available.`);}
 return <div className="lab-real-view" data-time={time} data-selected-part={part}>
  <div className="lab-tools"><label>Physical part<select aria-label="Physical part" value={part} onChange={e=>pick(e.target.value)}>{originals.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
   <button aria-pressed={section} onClick={()=>{setSection(v=>!v);setExplode(false);}}>Section cut</button>
   <button aria-pressed={explode} onClick={()=>{setExplode(v=>!v);setSection(false);}}>Explode detail</button>
   <button onClick={()=>view.current?.reset()}>Reset 3D view</button>
   <button onClick={()=>view.current?.frame()}>Frame selected part</button>
  </div>
  {section&&<div className="lab-tools"><label>Section offset<input aria-label="Lab section offset" type="range" min="0" max="1" step=".01" value={offset} onChange={e=>setOffset(Number(e.target.value))}/></label><button onClick={()=>setFlip(v=>!v)}>Flip cut</button></div>}
  <Viewport ref={view} parts={parts} project={project} selected={part} explode={explode} explodeAmount={explode?1:0} section={section} sectionOffset={offset} sectionFlip={flip}
   transparent={false} isolated={false} hidden={[]} ortho={false} quality={1} pixelRatio={1.5} textureSize={1024} cpu={false} overlay={overlay&&sample?'potential':'material'} sample={solved}
   pin={false} measure={false} onSelect={pick} onPin={()=>{}} onStatus={setStatus} onMeasure={()=>{}}/>
  <div className="lab-tools"><button aria-label="Select lander handle proxy" onClick={()=>onSelect(circuit.nodes.find(n=>n.regions.includes('lab-handle'))?.id??'lander')}>
   <svg width="40" height="36" viewBox="0 0 60 50" aria-hidden="true"><path d="M12 45V5H45V45M12 20H4V32H12" fill="none" stroke="currentColor" strokeWidth="4"/></svg> Lander / handle proxy</button>
   <span>t = {time.toFixed(3)} s · {mapped(part)?.name??'No electrical mapping'}</span></div>
  <p className="lab-caption">Same suit assets, inspection builder, orbit controls, soft shadows and section cuts as the main simulator. No detailed lander asset is installed; the labeled lander proxy selects its electrical terminal. Voltage overlay: solved V relative to lander, ±100,100 V; hatched = unmapped. Reference heatmap is not imported.</p>
  <details><summary>Graphics status</summary>{status}</details>
 </div>;
}
