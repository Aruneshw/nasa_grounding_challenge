import React,{useState,useRef,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {type Project,type Circuit,type Scenario,type Run,type LabEvent,registry,illustrative,parseProject,validateCircuit,validateScenario} from './schema';
import {initialProject,schedule,contextURL} from './seeds';
import {runWorker} from './backend';
import {netlist} from './solver';
import {equations,formula,quantity,type Equation} from './formulas';
import {load,save,savedRunInputs,download,csv,report,terminalReport} from './storage';
import {Scene} from './Scene';
import {Editor} from './Editor';
import {Chart} from './Chart';
import {partsFor} from '../model';
import {electricalKey,remove,dangling,electrical,editable,placement,snap,pinNode} from './workspace';
import {spice} from './spice';
import './style.css';
import './repair.css';

const clone=<T,>(v:T):T=>structuredClone(v);
const fmt=(n:number|undefined,u='')=>n===undefined||!Number.isFinite(n)?'UNSUPPORTED':`${n.toExponential(3)} ${u}`;
const regions=partsFor('a7lb').map(p=>({id:p.id,name:p.name})).concat([{id:'lab-handle',name:'Lander handle (lab proxy)'},{id:'lab-lander',name:'Lander structure (lab proxy)'}]);
function SI({label,value,unit,onChange}:{label:string;value:number;unit:string;onChange:(n:number)=>void}){
 const [raw,setRaw]=useState(String(value)),[error,setError]=useState('');
 useEffect(()=>setRaw(String(value)),[value]);
 return <label>{label} ({unit})<input aria-label={label} value={raw} onChange={e=>setRaw(e.target.value)} onBlur={()=>{try{onChange(quantity(raw,unit));setError('');}catch(e){setError(String(e));}}}/>{error&&<small role="alert">{error}</small>}</label>;
}
function Lab(){
 const [p,setP]=useState<Project>(()=>{try{return load()??initialProject();}catch{return initialProject();}}),[ci,setCi]=useState(()=>Math.min(2,p.circuits.length-1)),[si,setSi]=useState(0),[tab,setTab]=useState('Build'),[selected,setSelected]=useState('glove'),[time,setTime]=useState(0),[overlay,setOverlay]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('Ready · edit the example or run a comparison. All seed values are illustrative.');
 const [history,setHistory]=useState<Project[]>([]),[future,setFuture]=useState<Project[]>([]),[selectedRun,setSelectedRun]=useState(''),[metric,setMetric]=useState<'voltage'|'current'|'charge'|'energy'>('voltage');
 const [eq,setEq]=useState<Equation>('tau'),[vars,setVars]=useState<Record<string,string>>({R:'1 GΩ',C:'200 pF',tau:''}),[answer,setAnswer]=useState<ReturnType<typeof formula>|null>(null),[formulaError,setFormulaError]=useState(''),[candidate,setCandidate]=useState<Circuit|null>(null);
 const [sweepTarget,setSweepTarget]=useState('equalizer'),[sweepMin,setSweepMin]=useState('100 MΩ'),[sweepMax,setSweepMax]=useState('10 GΩ'),[sweepCount,setSweepCount]=useState(3);
 const [event,setEvent]=useState<LabEvent>({id:'fault',t:3,kind:'resistance',target:'bond-glove',value:0,label:'Break glove bond'}),[playing,setPlaying]=useState(false);
 const [research,setResearch]=useState(false),[showScene,setShowScene]=useState(true),[speed,setSpeed]=useState(1),[backendError,setBackendError]=useState('');
 const [formulaTopology,setFormulaTopology]=useState<'storage'|'resistive'>('storage');
 useEffect(()=>{
  let cancelled=false;
  async function restore(){
   try{
    const inputs=savedRunInputs();if(!inputs.length||new URLSearchParams(location.search).has('solver-off'))return;
    setBusy(true);setMessage('Restoring saved runs by recomputing their exact inputs…');
    const runs:Run[]=[];for(const x of inputs){if(cancelled)return;runs.push(await runWorker(x.circuit,x.scenario));}
    if(!cancelled){setP(q=>({...q,runs}));setMessage('Saved results restored and independently rerun from their recorded inputs.');}
   }catch(e){if(!cancelled)setMessage(`Saved run restoration failed: ${e}`);}finally{if(!cancelled)setBusy(false);}
  }
  restore();return()=>{cancelled=true;};
 },[]);
 const file=useRef<HTMLInputElement>(null),c=p.circuits[Math.min(ci,p.circuits.length-1)],s=p.scenarios[Math.min(si,p.scenarios.length-1)];
 const node=c.nodes.find(n=>n.id===selected),branch=c.components.find(b=>b.id===selected),selectedWire=c.workspace?.connections.find(w=>w.id===selected),nodeId=node?.id??branch?.a??'glove';
 const lowered=electrical(c),probeBranch=lowered.components.some(b=>b.id===selected)?selected:lowered.components[0]?.id??'';
 const run=p.runs.find(r=>r.id===selectedRun)??[...p.runs].reverse().find(r=>r.circuit.id===c.id);
 const stale=!!run&&(electricalKey(run.circuit)!==electricalKey(c)||JSON.stringify(run.scenario)!==JSON.stringify(schedule(c,s)));
 const sample=!stale&&!busy&&run?.status==='COMPLETE'?run.samples.filter(x=>x.t<=time+1e-10).at(-1):undefined;
 let validation='';try{validateCircuit(c);validateScenario(schedule(c,s),c);}catch(e){validation=String(e);}
 if(!validation&&dangling(c).length)validation=`Unconnected pins: ${dangling(c).join(', ')}`;
 const resultStatus=busy?'RUNNING':backendError?'FAILED':validation?'UNSUPPORTED':!run?'NOT RUN':stale?'STALE':run.status==='FAILED'?'FAILED':'COMPLETE';
 function edit(fn:(q:Project)=>void){const q=clone(p);fn(q);setHistory(h=>[...h.slice(-29),p]);setFuture([]);setP(q);}
 const changeCircuit=(x:Circuit)=>edit(q=>{q.circuits[ci]=x;});
 const changeScenario=(fn:(v:Scenario)=>void)=>edit(q=>fn(q.scenarios[si]));
 function undo(){if(!history.length)return;setFuture(f=>[p,...f]);setP(history.at(-1)!);setHistory(h=>h.slice(0,-1));}
 function redo(){if(!future.length)return;setHistory(h=>[...h,p]);setP(future[0]);setFuture(f=>f.slice(1));}
 async function perform(circuits:Circuit[],scenario=s){
  if(busy)return;setBusy(true);setPlaying(false);setBackendError('');setMessage('Running isolated local RC worker…');const results:Run[]=[];
  try{for(const circuit of circuits){const result=await runWorker(circuit,schedule(circuit,scenario));results.push(result);}
   setP(q=>({...q,runs:[...q.runs,...results].slice(-40)}));setSelectedRun((results.find(r=>r.circuit.id===c.id)??results.at(-1)!).id);setMessage(results.some(r=>r.status==='FAILED')?'FAILED · inspect run diagnostics':'Completed · exact inputs and refined-step traces recorded');setTime(0);
  }catch(e){setBackendError(String(e));setMessage(String(e));}finally{setBusy(false);}
 }
 function duplicate(){edit(q=>{const x=clone(c);x.id=`copy-${crypto.randomUUID().slice(0,8)}`;x.name+=' copy';const sc=schedule(c,s);q.scenarios.push({...sc,id:`scenario-${crypto.randomUUID().slice(0,8)}`,name:`${sc.name} — copy schedule`});q.circuits.push(x);});setCi(p.circuits.length);setSi(p.scenarios.length);}
 function deleteSelected(){changeCircuit(remove(c,selected));setSelected('glove');}
 function copySelected(){
  const id=`copy-${crypto.randomUUID().slice(0,8)}`;if(!node&&!branch)return;
  const x=editable(c);let privatePins=false;
  if(node)x.nodes.push({...clone(node),id,name:`${node.name} copy`,regions:[]});
  else if(branch){
   const next={...clone(branch),id};
   // A part added in the editor owns private pin nodes; clone them so the copy never
   // references the original part's pins. Explicit wires are intentionally not duplicated.
   for(const pin of ['a','b'] as const)if(branch[pin]===`${branch.id}-${pin}`){
    privatePins=true;const source=x.nodes.find(n=>n.id===branch[pin]);
    if(source){const copy=clone(source);copy.id=`${id}-${pin}`;copy.name=`${id}.${pin}`;x.nodes.push(copy);next[pin]=copy.id;}
   }
   x.components.push(next);
   for(const view of ['physical','schematic'] as const){const p=placement(c,branch.id,view);x.workspace!.layouts[view][id]={...p,x:snap(p.x+40),y:snap(p.y+40)};}
  }
  changeCircuit(x);setSelected(id);
  setMessage(privatePins?'Copied component with new private pins. Explicit wires are not duplicated; wire the copy before running.':'Copied selected part. Preset pin-to-terminal leads are retained; explicit wires are not duplicated.');
 }
 useEffect(()=>{if(stale||busy||validation)setPlaying(false);},[stale,busy,validation]);
 useEffect(()=>{if(!playing)return;const timer=setInterval(()=>setTime(t=>{if(t>=s.end){setPlaying(false);return t;}return Math.min(s.end,t+.05*speed);}),50);return()=>clearInterval(timer);},[playing,s.end,speed]);
 async function sweep(){
  try{const b=c.components.find(b=>b.id===sweepTarget);if(!b)throw Error('Select an existing component for the sweep');
   const unit=registry[b.kind].unit,min=quantity(sweepMin,unit),max=quantity(sweepMax,unit);
   if(min<=0||max<min||sweepCount<2||sweepCount>8)throw Error('Sweep requires positive ordered bounds and 2–8 runs');
   const copies=Array.from({length:sweepCount},(_,i)=>{const x=clone(c),value=min*(max/min)**(i/(sweepCount-1));x.name+=` · ${sweepTarget} ${value.toExponential(2)} ${unit}`;x.components.find(b=>b.id===sweepTarget)!.value=value;return x;});
   await perform(copies);setTab('Compare');
  }catch(e){setMessage(String(e));}
 }
 function applyFormula(){
  if(!answer)return;
  const x=clone(c);x.id=`formula-${crypto.randomUUID().slice(0,8)}`;x.name=`Formula candidate · ${formulaTopology} · `+equations[eq].label;x.explanation=answer.assumption+' Candidate only; many topologies share this equation. Applied to a copy.';
  const resistor=x.components.find(b=>b.id==='equalizer');if(resistor&&answer.values.R)resistor.value=answer.values.R;
  if(answer.values.C&&formulaTopology==='storage'){const cap=x.components.find(b=>b.id==='storage');if(cap)cap.value=answer.values.C;else if(x.nodes.some(n=>n.id==='bus')&&x.nodes.some(n=>n.id==='lander'))x.components.push({id:'storage',kind:'capacitor',a:'bus',b:'lander',value:answer.values.C,open:false,evidence:{...illustrative}});else{setFormulaError('Storage template requires explicit bus and lander terminals. Add them manually first.');return;}}
  if(formulaTopology==='resistive')x.explanation+=' Only R is applied to the existing equalizer; calculated effective C is a requirement to check, not a new hidden capacitance.';
  setCandidate(x);
 }
 return <div className="lab-app lab-repair" data-research={research} data-result-status={resultStatus}>
  <header className="lab-header"><a href="/">‹ Back to simulator</a><h1>Lunar ESD Testing Lab</h1><nav aria-label="Lab views">{['Build','Formula','Test','Compare'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</nav></header>
  <div className="lab-projectbar"><label>Concept<select aria-label="Concept" value={ci} onChange={e=>{setCi(Number(e.target.value));setSelectedRun('');setSelected('glove');}}>{p.circuits.map((x,i)=><option key={x.id} value={i}>{x.name}</option>)}</select></label>
   <button onClick={()=>{try{save(p);setMessage('Saved in lunar-esd-lab-v2. Older v1 data is preserved. Exact inputs are rerun on restore.');}catch(e){setMessage(`Save failed: ${e}`);}}}>Save lab</button><button onClick={duplicate}>Duplicate concept</button><button onClick={()=>download('lunar-esd-project.json',JSON.stringify(p,null,2))}>Export JSON</button><button onClick={()=>file.current?.click()}>Import JSON</button>
   <input hidden type="file" accept=".json" ref={file} onChange={async e=>{const f=e.target.files?.[0];if(!f)return;try{if(f.size>12_000_000)throw Error('Import exceeds 12 MB');const next=parseProject(await f.text());setP(next);setCi(0);setSi(0);setSelectedRun('');setMessage('Imported validated inputs. Imported traces discarded; rerun to verify.');}catch(err){setMessage(`Import rejected: ${err}`);}e.target.value='';}}/>
   <button onClick={undo} disabled={!history.length}>Undo</button><button onClick={redo} disabled={!future.length}>Redo</button>
   <button aria-pressed={research} onClick={()=>setResearch(v=>!v)}>Research / Advanced</button>
   <button aria-expanded={showScene} onClick={()=>setShowScene(v=>!v)}>{showScene?'Collapse 3D':'Show 3D'}</button>
  </div>
  <p className="lab-status" role="status"><strong data-testid="run-state">{resultStatus}</strong> · {message}</p>
  {validation&&<p className="lab-error" role="alert">{validation}</p>}
  <div className="lab-workspace">
  {(tab==='Build'||tab==='Test')&&<>
   {showScene&&<section className="lab-panel lab-scene-panel"><div className="lab-panelhead"><h2>Suit & lander inspection</h2><label><input type="checkbox" checked={overlay} onChange={e=>setOverlay(e.target.checked)}/> Solved voltage</label></div>
    <Scene circuit={c} selected={nodeId} onSelect={setSelected} sample={sample} overlay={overlay} time={time}/>
    <label>Mapped terminal<select aria-label="Mapped terminal" value={nodeId} onChange={e=>setSelected(e.target.value)}>{c.nodes.map(n=><option key={n.id} value={n.id}>{n.name}</option>)}</select></label>
    <p>{node?.material??c.nodes.find(n=>n.id===nodeId)?.material}</p>
    <div className="lab-readings"><span>V to 0 V datum<strong>{!run?'NOT RUN':stale?'STALE':fmt(sample?.v[nodeId],'V')}</strong></span><span>V to lander handle<strong>{!run?'NOT RUN':stale?'STALE':fmt(sample?sample.v[nodeId]-sample.v.lander:undefined,'V')}</strong></span></div>
    <details><summary>Mapped paths & provenance</summary><p>{node?.regions.join(', ')||'No region selected'}</p><p>{node?.evidence.source}</p>{c.components.filter(b=>b.a===nodeId||b.b===nodeId).map(b=><p key={b.id}>{b.id}: {b.a} → {b.b} · {stale?'STALE':fmt(sample?.i[b.id],'A')}</p>)}<p>Public/reference heatmap remains in the original simulator. It is not a measured or solver-derived lab result.</p></details>
   </section>}
   <section className="lab-panel lab-editor-panel"><h2>{tab==='Build'?'Circuit editor':'Selected circuit'}</h2><Editor circuit={c} onChange={changeCircuit} selected={selected} onSelect={setSelected} sample={sample} time={time} status={resultStatus}/>
    <div className="lab-tools"><button onClick={copySelected}>Copy selection</button><button onClick={deleteSelected}>Delete selection</button><button disabled={!!validation} onClick={()=>download('lab-netlist.json',netlist(c,schedule(c,s)))}>Export solver netlist</button><button onClick={()=>download('terminal-report.txt',terminalReport(c),'text/plain')}>Terminal report</button></div>
    <div className="lab-tools"><button disabled={!!validation} onClick={()=>{try{download('circuit.cir',spice(c,schedule(c,s)),'text/plain');setMessage('Generated SPICE exported; native ngspice execution is not installed or claimed.');}catch(e){setMessage(String(e));}}}>Export SPICE</button><button onClick={()=>download('circuit.json',JSON.stringify(c,null,2))}>Export circuit JSON</button></div>
    <details open={!!branch||!!selectedWire}><summary>Advanced inspector · {selected}</summary>
    <label>Inspect part / probe<select aria-label="Inspect part" value={selected} onChange={e=>setSelected(e.target.value)}>{c.nodes.map(n=><option key={n.id} value={n.id}>{n.name}</option>)}{c.components.map(b=><option key={b.id} value={b.id}>{b.id} · {b.kind}</option>)}</select></label>
    {node&&<div className="lab-form"><label>Name<input value={node.name} onChange={e=>{const x=clone(c);x.nodes.find(n=>n.id===node.id)!.name=e.target.value;changeCircuit(x);}}/></label><SI label="Self capacitance" value={node.c} unit="F" onChange={v=>{const x=clone(c);x.nodes.find(n=>n.id===node.id)!.c=v;changeCircuit(x);}}/><SI label="Initial state" value={node.initial} unit={s.initialMode==='charge'?'C':'V'} onChange={v=>{const x=clone(c);x.nodes.find(n=>n.id===node.id)!.initial=v;changeCircuit(x);}}/>
     <label>Mapped regions<select multiple aria-label="Mapped regions" value={node.regions} onChange={e=>{const x=clone(c);x.nodes.find(n=>n.id===node.id)!.regions=[...e.target.selectedOptions].map(o=>o.value);changeCircuit(x);}}>{regions.map(r=><option key={r.id} value={r.id}>{r.name} · {r.id}</option>)}</select></label>
     <label>Material assumption<input value={node.material} onChange={e=>{const x=clone(c);x.nodes.find(n=>n.id===node.id)!.material=e.target.value;changeCircuit(x);}}/></label>
     <label>Source / citation<input value={node.evidence.source} onChange={e=>{const x=clone(c);x.nodes.find(n=>n.id===node.id)!.evidence.source=e.target.value;changeCircuit(x);}}/></label>
    </div>}
    {branch&&<div className="lab-form"><p>{registry[branch.kind].description}</p><SI label="Component value" value={branch.value} unit={registry[branch.kind].unit} onChange={v=>{const x=clone(c);x.components.find(b=>b.id===branch.id)!.value=v;changeCircuit(x);}}/>
     {(['a','b'] as const).map(k=><label key={k}>Terminal {k}<select value={branch[k]} onChange={e=>{const x=clone(c);x.components.find(b=>b.id===branch.id)![k]=e.target.value;changeCircuit(x);}}>{c.nodes.map(n=><option key={n.id}>{n.id}</option>)}</select></label>)}
     <label><input type="checkbox" checked={branch.open} disabled={['capacitor','current'].includes(branch.kind)} onChange={e=>{const x=clone(c);x.components.find(b=>b.id===branch.id)!.open=e.target.checked;changeCircuit(x);}}/> Open conductive path</label>
    </div>}
    {selectedWire&&<div className="lab-form"><p>Explicit wire · {selectedWire.from.part}.{selectedWire.from.pin} → {selectedWire.to.part}.{selectedWire.to.pin}. It is a finite branch, not an ideal merged node.</p><SI label="Wire resistance" value={selectedWire.resistance} unit="Ω" onChange={v=>{const x=editable(c);x.workspace!.connections.find(w=>w.id===selectedWire.id)!.resistance=v;changeCircuit(x);}}/><p>Electrical endpoints: {pinNode(c,selectedWire.from)} → {pinNode(c,selectedWire.to)}. Crossings are not junctions without a shared pin.</p></div>}</details>
    <details><summary>Reusable assemblies & templates</summary><button onClick={()=>{edit(q=>q.templates.push({...clone(c),id:`template-${crypto.randomUUID().slice(0,8)}`}));setMessage('Saved data-only assembly template. Edit component values after instantiation.');}}>Save assembly template</button>{p.templates.map(t=><button key={t.id} onClick={()=>{edit(q=>q.circuits.push({...clone(t),id:`custom-${crypto.randomUUID().slice(0,8)}`}));setCi(p.circuits.length);}}>{t.name} · instantiate</button>)}<p>Templates are data-only circuits with named electrical terminals. No scripts or expressions execute.</p></details>
   </section>
    <section className="lab-panel lab-scenario-panel"><h2>Test scenario</h2><label>Scenario<select aria-label="Scenario" value={si} onChange={e=>setSi(Number(e.target.value))}>{p.scenarios.map((x,i)=><option key={x.id} value={i}>{x.name}</option>)}</select></label><p>{c.explanation}</p>
    <ol className="lab-timeline">{schedule(c,s).events.slice().sort((a,b)=>a.t-b.t).map(e=><li key={e.id}><strong>{e.t.toFixed(2)} s</strong> {e.label}</li>)}</ol>
    <button className="lab-primary" disabled={busy||!!validation} onClick={()=>perform([c])}>{busy?'Running…':'Run simulation'}</button>
    <button onClick={()=>{setTab('Compare');perform(p.circuits.slice(0,4));}} disabled={busy}>Run A/B/C/D comparison</button>
    <details className="research-controls" open={research||tab==='Test'}><summary>Edit scenario & faults</summary><label>Name<input value={s.name} onChange={e=>changeScenario(x=>x.name=e.target.value)}/></label>
    <div className="lab-form"><SI label="Duration" value={s.end} unit="s" onChange={v=>changeScenario(x=>x.end=v)}/><SI label="Time step" value={s.dt} unit="s" onChange={v=>changeScenario(x=>x.dt=v)}/><SI label="Normal touch time" value={s.touch} unit="s" onChange={v=>changeScenario(x=>{x.touch=v;const e=x.events.find(e=>e.id==='touch-event');if(e)e.t=v;})}/><SI label="Comparison threshold" value={s.threshold} unit="V" onChange={v=>changeScenario(x=>x.threshold=v)}/></div>
    <label>Criteria author / rationale<input value={s.thresholdBy} onChange={e=>changeScenario(x=>x.thresholdBy=e.target.value)}/></label>
    <label>Initial comparison<select aria-label="Initial comparison" value={s.initialMode} onChange={e=>{const mode=e.target.value as 'charge'|'voltage';edit(q=>{q.scenarios[si].initialMode=mode;for(const design of q.circuits)for(const n of design.nodes)n.initial=mode==='voltage'?(n.id==='lander'?0:-50000):(n.id==='lander'||n.id==='bus'?0:-50000*n.c);});}}><option value="charge">Matched signed initial charge</option><option value="voltage">Matched initial voltage (different charge/energy)</option></select></label>
    <p>Changing this experiment resets seed initial states across concepts. Extra capacitance changes voltage at matched charge; matched voltage changes charge and energy.</p>
    <label>Initial polarity / charge multiplier<input type="number" value={s.chargeScale} min="-100" max="100" step=".1" onChange={e=>changeScenario(x=>x.chargeScale=Number(e.target.value))}/></label>
    <label>Self capacitance multiplier<input type="number" value={s.capacitanceScale} min=".001" max="1000" step=".1" onChange={e=>changeScenario(x=>x.capacitanceScale=Number(e.target.value))}/></label>
    {s.events.map(e=><div className="lab-event" key={e.id}><input aria-label={`Time ${e.id}`} type="number" step=".1" value={e.t} onChange={v=>changeScenario(x=>x.events.find(x=>x.id===e.id)!.t=Number(v.target.value))}/><span>{e.label}</span><button aria-label={`Remove ${e.id}`} onClick={()=>changeScenario(x=>x.events=x.events.filter(x=>x.id!==e.id))}>×</button></div>)}
    <h3>Add event / fault</h3><label>Action<select value={event.kind} onChange={e=>setEvent({...event,kind:e.target.value as LabEvent['kind']})}><option value="resistance">Open / finite short / change contact resistance</option><option value="current">Current pulse start or stop</option><option value="capacitance">Approach: prescribed capacitance step</option><option value="marker">Maneuver marker</option></select></label>
    <label>Target<select aria-label="Target" value={event.target} onChange={e=>setEvent({...event,target:e.target.value})}>{[...c.components.map(b=>b.id),...c.nodes.map(n=>n.id)].map(id=><option key={id}>{id}</option>)}</select></label>
    <div className="lab-form"><SI label="Event time" value={event.t} unit="s" onChange={t=>setEvent({...event,t})}/><SI label="Event value" value={event.value} unit={event.kind==='current'?'A':event.kind==='capacitance'?'F':'Ω'} onChange={value=>setEvent({...event,value})}/></div>
    <label>Event description<input value={event.label} onChange={e=>setEvent({...event,label:e.target.value})}/></label><p>Resistance 0 opens; positive resistance closes. Shorts use finite ≥1 mΩ. To isolate a patch, open every connected conductive branch.</p>
    <button onClick={()=>changeScenario(x=>x.events.push({...event,id:`event-${crypto.randomUUID().slice(0,8)}`}))}>Add event</button><button onClick={()=>{edit(q=>q.scenarios.push({...clone(s),id:`scenario-${crypto.randomUUID().slice(0,8)}`,name:s.name+' copy'}));setSi(p.scenarios.length);}}>Save as new scenario</button>
    <div className="lab-tools"><button onClick={()=>changeScenario(x=>x.events.push({id:`break-${crypto.randomUUID().slice(0,8)}`,t:3,kind:'resistance',target:'tether',value:0,label:'Cable break'}))}>Seed cable break</button><button onClick={()=>changeScenario(x=>x.events.push({id:`contact-${crypto.randomUUID().slice(0,8)}`,t:5.1,kind:'resistance',target:'touch',value:1e11,label:'Elevated glove contact resistance'}))}>Seed elevated contact resistance</button></div>
    <label>Input provenance<select aria-label="Input provenance" value={s.evidence.type} onChange={e=>changeScenario(x=>x.evidence.type=e.target.value as typeof x.evidence.type)}><option>illustrative</option><option>user-provided</option><option>measured</option><option>sourced</option></select></label>
    <label>Source<input value={s.evidence.source} onChange={e=>changeScenario(x=>x.evidence.source=e.target.value)}/></label><label>Applicable conditions<input value={s.evidence.conditions} onChange={e=>changeScenario(x=>x.evidence.conditions=e.target.value)}/></label><label>Uncertainty<input value={s.evidence.uncertainty} onChange={e=>changeScenario(x=>x.evidence.uncertainty=e.target.value)}/></label>
    </details>
   </section>
  </>}
  {tab==='Formula'&&<section className="lab-panel lab-wide"><h2>Formula workspace</h2><p>Choose a supported equation and leave one value blank. Values require compatible units; no arbitrary expression is executed.</p><div className="lab-formula">
   <div><label>Equation<select aria-label="Equation" value={eq} onChange={e=>{setEq(e.target.value as Equation);setVars({});setAnswer(null);setCandidate(null);}}>{Object.entries(equations).map(([k,v])=><option key={k} value={k}>{v.label}</option>)}</select></label>
   {Object.entries(equations[eq].vars).map(([k,u])=><label key={k}>{k} ({u})<input aria-label={`Variable ${k}`} value={vars[k]??''} onChange={e=>setVars({...vars,[k]:e.target.value})} placeholder={`Value in ${u}, or leave blank`}/></label>)}
   <button className="lab-primary" onClick={()=>{try{setAnswer(formula(eq,vars));setFormulaError('');}catch(e){setAnswer(null);setFormulaError(String(e));}}}>Solve missing value</button></div>
   <div><h3>Assumptions & diagnostics</h3><p>{equations[eq].assumption}</p>{formulaError&&<p role="alert">{formulaError}</p>}{answer&&<><p className="lab-answer">{answer.variable} = {fmt(answer.value,answer.unit)}</p>{answer.alternatives.length>0&&<p>Ambiguous polarity: {answer.alternatives.map(v=>fmt(v,'V')).join(' or ')}. Choose initial polarity manually.</p>}<button onClick={applyFormula}>Preview candidate circuit</button></>}
   <label>Compatible template<select aria-label="Compatible template" value={formulaTopology} onChange={e=>{setFormulaTopology(e.target.value as 'storage'|'resistive');setCandidate(null);}}><option value="storage">Bus–lander storage capacitor + equalizer</option><option value="resistive">Existing resistive equalizer; retain body capacitances</option></select></label>
   <p>These equations do not uniquely specify a circuit. Choose a template and inspect the preview. R maps to an existing equalizer if present; only the storage template adds a bus–lander capacitor. Effective C in a floating two-body network is not generally a component value. Initial conditions remain explicit.</p>
   {candidate&&<><h3>{candidate.name}</h3><p>{candidate.explanation}</p><pre>{candidate.components.filter(b=>b.id==='storage'||b.id==='equalizer').map(b=>`${b.id}: ${b.a} → ${b.b}, ${b.value} ${registry[b.kind].unit}`).join('\n')}</pre><button onClick={()=>{edit(q=>{q.circuits.push(candidate);const sc=schedule(c,s);q.scenarios.push({...sc,id:`formula-scenario-${crypto.randomUUID().slice(0,8)}`});});setCi(p.circuits.length);setSi(p.scenarios.length);setTab('Build');setCandidate(null);}}>Apply to a copy</button></>}
   </div></div></section>}
  {tab==='Compare'&&<section className="lab-panel lab-wide"><div className="lab-panelhead"><h2>Comparable concept runs</h2><button className="lab-primary" disabled={busy} onClick={()=>perform(p.circuits.slice(0,4))}>Run A/B/C/D comparison</button></div><p>Same scenario and acceptance criteria; all exact topology-specific switching schedules are retained. No winner is preselected. A capacitor stores energy and may prolong equalization.</p>
   <div className="lab-table"><table><thead><tr><th>Concept / run</th><th>Status</th><th>Pre-touch glove−lander (V)</th><th>Peak branch (A)</th><th>Stayed below until touch (s)</th><th>Δ peak at dt/2</th></tr></thead><tbody>{p.runs.map(r=><tr key={r.id} onClick={()=>{setSelectedRun(r.id);setTime(0);}}><td>{r.circuit.name}<small>{r.scenario.initialMode} · {r.scenario.name} · touch {r.scenario.touch}s</small></td><td>{r.status}</td><td>{fmt(r.metrics?.preTouch)}</td><td>{fmt(r.metrics?.peak)}<small>{r.metrics?.peakBranch} @ {r.metrics?.peakAt.toFixed(3)} s</small></td><td>{r.metrics?(r.metrics.staysBelow==null?'NOT REACHED':r.metrics.staysBelow.toFixed(3)):'FAILED'}</td><td>{fmt(r.solver.relativePeakDifference*100,'%')}</td></tr>)}</tbody></table>{!p.runs.length&&<p>NOT RUN · Run the four concepts with the same scenario.</p>}</div>
   <div className="lab-tools"><button onClick={()=>download('comparison.md',report(p.runs),'text/markdown')}>Export comparison report</button><button disabled={!run} onClick={()=>run&&download('traces.csv',csv(run),'text/csv')}>Export selected trace CSV</button></div>
   <details className="research-controls" open={research}><summary>Bounded parameter sweep</summary><div className="lab-tools"><label>Component<select aria-label="Sweep component" value={sweepTarget} onChange={e=>setSweepTarget(e.target.value)}>{c.components.map(b=><option key={b.id}>{b.id}</option>)}</select></label><label>Minimum<input value={sweepMin} onChange={e=>setSweepMin(e.target.value)}/></label><label>Maximum<input value={sweepMax} onChange={e=>setSweepMax(e.target.value)}/></label><label>Runs<input type="number" min="2" max="8" value={sweepCount} onChange={e=>setSweepCount(Number(e.target.value))}/></label><button disabled={busy} onClick={sweep}>Run sweep</button></div><p>Log-spaced component values. Events can override component values: inspect the exact run schedule.</p></details>
  </section>}
  </div>
  <section className="lab-panel lab-results"><div className="lab-tools"><label>Trace quantity<select value={metric} onChange={e=>setMetric(e.target.value as typeof metric)}><option value="voltage">Differential voltage</option><option value="current">Branch current</option><option value="charge">Node charge</option><option value="energy">Stored network energy</option></select></label><label>Branch<select aria-label="Branch probe" value={probeBranch} onChange={e=>setSelected(e.target.value)}>{lowered.components.map(b=><option key={b.id}>{b.id}</option>)}</select></label><button disabled={resultStatus!=='COMPLETE'} onClick={()=>setPlaying(v=>!v)}>{playing?'Pause':'Play'}</button><label className="lab-time">Time cursor · {time.toFixed(3)} s<input aria-label="Lab time cursor" type="range" min="0" max={s.end} step=".01" value={time} onChange={e=>{setTime(Number(e.target.value));setPlaying(false);}}/></label></div>
  <div className="lab-tools"><button onClick={()=>{setPlaying(false);setTime([...schedule(c,s).events].sort((a,b)=>b.t-a.t).find(e=>e.t<time-1e-9)?.t??0);}}>Previous event</button><button onClick={()=>{setPlaying(false);setTime([...schedule(c,s).events].sort((a,b)=>a.t-b.t).find(e=>e.t>time+1e-9)?.t??s.end);}}>Next event</button><label>Playback speed<select aria-label="Playback speed" value={speed} onChange={e=>setSpeed(Number(e.target.value))}><option value=".1">0.1× slow motion</option><option value=".25">0.25×</option><option value="1">1×</option></select></label><label>Voltage probe<select aria-label="Voltage probe" value={nodeId} onChange={e=>setSelected(e.target.value)}>{c.nodes.map(n=><option key={n.id} value={n.id}>{n.name}</option>)}</select></label><output data-testid="branch-reading">{resultStatus==='COMPLETE'?fmt(sample?.i[probeBranch],'A'):resultStatus}</output><button disabled={!run} onClick={()=>run&&download('traces.csv',csv(run),'text/csv')}>Download probe CSV</button></div>
  {stale&&tab!=='Compare'&&<p>STALE: displayed run retains its original inputs; rerun to update 3D playback.</p>}
  <div className="lab-dual-plots">{(['voltage','current'] as const).map(m=><Chart key={m} runs={tab==='Compare'?p.runs.slice(-4):resultStatus==='COMPLETE'&&run?[run]:[]} node={nodeId} branch={probeBranch} metric={m} time={time} onTime={t=>{setPlaying(false);setTime(t);}}/>)}</div>
  {['charge','energy'].includes(metric)&&<Chart runs={resultStatus==='COMPLETE'&&run?[run]:[]} node={nodeId} branch={probeBranch} metric={metric} time={time} onTime={t=>{setPlaying(false);setTime(t);}}/>}
  {sample&&<p>Isolated patch: {fmt(sample.v.patch,'V')} · patch charge {fmt(sample.q.patch,'C')} · total floating-body charge Σq {fmt(Object.values(sample.q).reduce((a,b)=>a+b,0),'C')} · storage capacitor {fmt(sample.capacitors.storage?.voltage,'V')} / {fmt(sample.capacitors.storage?.energy,'J')}</p>}
  {run&&research&&<details open><summary>Recorded solver settings and provenance</summary><pre>{JSON.stringify({solver:run.solver,scenario:run.scenario.evidence,initialMode:run.scenario.initialMode},null,2)}</pre><p>Backward Euler; dt/2 rerun; peak sensitivity warning at 2%. Singular-pivot rejection is fixed at 1e-25; no implicit grounding conductance. Extra lead capacitances and 1 Ω wires are explicit editable approximations.</p></details>}
  {run&&<details><summary>Exact run diagnostics & residuals · {run.status}</summary><p>{run.error}</p><p>Peak window: all conductive branches, [0, {run.scenario.end}] s, including immediate finite-contact event values. First crossing: {run.metrics?.firstCrossing?.toFixed(3)??'NOT REACHED'} s. Staying below until touch: {run.metrics?.staysBelow?.toFixed(3)??'NOT REACHED'} s.</p><p>Closed-system charge balance error: {fmt(run.metrics?.chargeBalanceError,'C')}; energy balance residual including BE loss: {fmt(run.metrics?.energyResidual,'J')}.</p>{run.warnings.map(w=><p key={w}>{w}</p>)}<p>Snapshot at {sample?.t??'NOT RUN'} s:</p>{sample&&<pre>{JSON.stringify({charge_C:sample.q,capacitor_V_J:sample.capacitors},null,2)}</pre>}<button onClick={()=>download('run.json',JSON.stringify(run,null,2))}>Export exact run</button></details>}
  </section>
  <footer className="lab-footer"><span>Local RC worker v1 · no credentials · schematic, not PCB layout</span><a href={contextURL} target="_blank" rel="noreferrer">NASA challenge context</a><details><summary>Capabilities & doctor</summary><p>Supported: linear finite R/C, mutual capacitance, charge/voltage initialization, finite switches, paired current sources, prescribed C steps, open faults. Approximate: finite wires/shorts, equipotential insulating patches, transient peak sampling. Not modeled: arcs, fields, plasma/sheath kinetics, dielectric breakdown, thermal effects, human/flight safety.</p><p>ngspice: unavailable in this browser-only deployment; no native calls attempted. Local worker: {typeof Worker!=='undefined'?'available':'MISSING'}. Disable testing with ?solver-off. No hidden conductive ground. A future calibrated field solver may supply the capacitance matrix through a versioned adapter.</p><p>Reference: lap.jpeg layout; diagram and plots here are editable and computed, not the image’s example curves.</p></details></footer>
 </div>;
}
createRoot(document.getElementById('lab-root')!).render(<Lab/>);
