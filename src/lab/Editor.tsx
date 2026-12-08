import {useRef,useState,useEffect} from 'react';
import {type Circuit,type Kind,type Pin,type Point,type View,type Snapshot,registry} from './schema';
import {addPart,editable,placement,pinPoint,connections,connect,route,remove,dangling,snap} from './workspace';
import {download} from './storage';
type Drag={id:string;start:Point;origin:Point;draft:Circuit};
const value=(n:number)=>Number.isFinite(n)?n.toExponential(2):'UNSUPPORTED';
export function Symbol({kind,physical,open=false}:{kind:Kind;physical:boolean;open?:boolean}){
 if(physical){
  if(kind==='capacitor')return <g><rect x="-34" y="-26" width="68" height="52" rx="8" fill="#477583"/><ellipse cx="0" cy="-25" rx="34" ry="7" fill="#c9d5d5"/><path d="M-16 -25H16M0 -31V-19" stroke="#52656d"/><text x="0" y="5" textAnchor="middle">C</text></g>;
  if(kind==='switch'||kind==='contact'||kind==='open')return <g><rect x="-40" y="-24" width="80" height="48" rx="5" fill="#4f6067"/><rect x={open?-32:5} y="-16" width="27" height="32" rx="3" fill="#d7dfe1"/></g>;
  if(kind==='current')return <g><circle r="29" fill="#315b69"/><path d="M-16 0H16M7 -9L16 0L7 9" stroke="#fff" strokeWidth="3" fill="none"/></g>;
  if(kind==='tether'||kind==='wire'||kind==='bond')return <path d="M-40 0C-30 -40 -10 -40 0 0S30 40 40 0" fill="none" stroke="#bc9765" strokeWidth="9"/>;
  return <g><rect x="-40" y="-17" width="80" height="34" rx="12" fill="#d1b888"/>{[-20,-5,10].map((x,i)=><rect key={x} x={x} y="-17" width="7" height="34" fill={['#684b38','#303437','#bd7e41'][i]}/>)}<rect x="29" y="-17" width="4" height="34" fill="#a88d48"/></g>;
 }
 if(kind==='capacitor')return <path d="M-42 0H-9M-9 -24V24M9 -24V24M9 0H42" fill="none" stroke="currentColor" strokeWidth="3"/>;
 if(kind==='switch'||kind==='contact'||kind==='open')return <g stroke="currentColor" strokeWidth="3" fill="none"><path d={`M-42 0H-23M23 0H42M-20 0L20 ${open?-23:0}`}/><circle cx="-21" cy="0" r="3"/><circle cx="21" cy="0" r="3"/></g>;
 if(kind==='current')return <g stroke="currentColor" strokeWidth="3" fill="none"><circle r="26"/><path d="M-16 0H16M7 -9L16 0L7 9"/></g>;
 return <path d="M-42 0H-32L-26 -12L-14 12L-2 -12L10 12L22 -12L30 0H42" fill="none" stroke="currentColor" strokeWidth="3"/>;
}
export function Editor({circuit,onChange,selected,onSelect,sample,time=0,status='NOT RUN'}:{circuit:Circuit;onChange:(c:Circuit)=>void;selected:string;onSelect:(id:string)=>void;sample?:Snapshot;time?:number;status?:string}){
 const [view,setView]=useState<View>('physical'),[zoom,setZoom]=useState(1),[pan,setPan]=useState({x:0,y:0}),[tool,setTool]=useState<'select'|'pan'>('select'),[draft,setDraft]=useState<Circuit|null>(null);
 const [wire,setWire]=useState<{from:Pin;points:Point[];replace?:string}|null>(null),[hover,setHover]=useState<Point|null>(null),[feedback,setFeedback]=useState('Drag a component from the palette. Tap a pin, add bends on the canvas, then tap another pin.');
 const svg=useRef<SVGSVGElement>(null),world=useRef<SVGGElement>(null),drag=useRef<Drag|null>(null),panDrag=useRef<Point|null>(null),palette=useRef<{kind:Kind|'terminal';start:Point}|null>(null);
 const display=draft??circuit,wires=connections(display),unconnected=dangling(display);
 useEffect(()=>{setWire(null);setDraft(null);},[circuit.id,view]);
 function point(x:number,y:number):Point{
  const matrix=world.current?.getScreenCTM();if(!matrix)return {x:0,y:0};
  const p=new DOMPoint(x,y).matrixTransform(matrix.inverse());return {x:p.x,y:p.y};
 }
 function insert(kind:Kind|'terminal',p:Point){
  const next=addPart(circuit,kind,p,view);onChange(next.circuit);onSelect(next.id);
  setFeedback(`Added ${kind}. Separate a/b pins must be wired. New leads have explicit editable 1 pF self capacitance.`);
 }
 function pin(p:Pin){
  if(tool==='pan')return;
  if(!wire){setWire({from:p,points:[]});setFeedback(`Routing from ${p.part}.${p.pin}; click blank canvas for right-angle bends, or drag to the destination pin.`);}
  else if(JSON.stringify(p)!==JSON.stringify(wire.from)){
   try{onChange(connect(circuit,wire.from,p,view,wire.points,wire.replace));setFeedback('Connected with explicit 1 Ω wire. Crossings are not junctions; dots are pin connections.');setWire(null);}
   catch(e){setFeedback(String(e));}
  }
 }
 function releasePin(e:React.PointerEvent,p:Pin){
  e.stopPropagation();if(!wire)return;
  // Touch pointer events are implicitly captured by the start pin; use the release
  // coordinates to find the destination pin instead of the captured event target.
  const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-pin-part]');
  if(el)pin({part:el.getAttribute('data-pin-part')!,pin:el.getAttribute('data-pin') as Pin['pin']});else pin(p);
 }
 function startDrag(e:React.PointerEvent,id:string){
  if(wire||tool==='pan')return;
  e.stopPropagation();onSelect(id);const p=point(e.clientX,e.clientY);
  drag.current={id,start:p,origin:placement(circuit,id,view),draft:editable(circuit)};svg.current!.setPointerCapture(e.pointerId);
 }
 function move(e:React.PointerEvent){
  const p=point(e.clientX,e.clientY);if(wire)setHover(p);
  if(drag.current){const d=drag.current;d.draft.workspace!.layouts[view][d.id]={...placement(circuit,d.id,view),x:snap(d.origin.x+p.x-d.start.x),y:snap(d.origin.y+p.y-d.start.y)};setDraft(structuredClone(d.draft));}
  if(panDrag.current){const m=svg.current!.getScreenCTM()!,scale=m.a*zoom;setPan(p=>({x:p.x+(e.clientX-panDrag.current!.x)/scale,y:p.y+(e.clientY-panDrag.current!.y)/scale}));panDrag.current={x:e.clientX,y:e.clientY};}
 }
 function up(e:React.PointerEvent){
  if(drag.current){onChange(drag.current.draft);drag.current=null;setDraft(null);}
  panDrag.current=null;
  if(wire){const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-pin-part]');if(el)pin({part:el.getAttribute('data-pin-part')!,pin:el.getAttribute('data-pin') as Pin['pin']});}
 }
 function rotate(){const x=editable(circuit),l=placement(x,selected,view);x.workspace!.layouts[view][selected]={...l,rotation:(l.rotation+90)%360};onChange(x);}
 function flow(path:string,current:number|undefined,id:string){
  const active=sample&&Number.isFinite(current)&&Math.abs(current!)>1e-12,dir=active?Math.sign(current!):0;
  // Offset derives from the shared simulation cursor: pause/scrub applies identically everywhere.
  return <path data-flow={id} data-current={current??'UNSUPPORTED'} data-direction={dir} d={path} fill="none" stroke="#67d4de" strokeWidth="5" strokeDasharray="1 22" strokeLinecap="round" strokeDashoffset={-time*70*dir} visibility={active?'visible':'hidden'} pointerEvents="none"/>;
 }
 const selectedWire=circuit.workspace?.connections.find(w=>w.id===selected);
 const branch=circuit.components.find(b=>b.id===selected);
 return <div className="circuit-workbench" data-view={view} data-graph={JSON.stringify({components:circuit.components,connections:circuit.workspace?.connections??[]})} data-time={time} data-status={status}>
  <div className="lab-tools">
   <button aria-pressed={view==='physical'} onClick={()=>setView('physical')}>Physical workbench</button><button aria-pressed={view==='schematic'} onClick={()=>setView('schematic')}>Schematic</button>
   <button aria-pressed={tool==='pan'} onClick={()=>{setTool(tool==='pan'?'select':'pan');setWire(null);}}>Pan canvas</button>
   <button aria-label="Zoom schematic in" onClick={()=>setZoom(z=>Math.min(2.5,z*1.2))}>+</button><button aria-label="Zoom schematic out" onClick={()=>setZoom(z=>Math.max(.35,z/1.2))}>−</button><button onClick={()=>{setPan({x:0,y:0});setZoom(1);}}>Fit</button>
   <button disabled={!branch} onClick={rotate}>Rotate selected</button>
   <button disabled={!selectedWire} onClick={()=>{setWire({from:selectedWire!.from,points:[],replace:selectedWire!.id});setFeedback('Reconnect: select the new destination pin.');}}>Reconnect wire</button>
   <button disabled={!selectedWire} onClick={()=>onChange(remove(circuit,selected))}>Delete wire</button>
   <button onClick={()=>{setWire(null);setFeedback('Routing cancelled.');}}>Cancel wire</button>
   <button onClick={()=>{const copy=svg.current!.cloneNode(true) as SVGSVGElement;copy.setAttribute('xmlns','http://www.w3.org/2000/svg');copy.setAttribute('color','#dce7eb');const style=document.createElementNS('http://www.w3.org/2000/svg','style');style.textContent='text{fill:#dce7eb;font:13px Arial,sans-serif}[data-node] rect{fill:#203640;stroke:#647c87}';copy.prepend(style);download(`circuit-${view}.svg`,new XMLSerializer().serializeToString(copy),'image/svg+xml');}}>Export view SVG</button>
  </div>
  <div className="component-palette" aria-label="Drag component palette">{(['resistor','capacitor','switch','current','tether','leakage','contact','terminal'] as const).map(kind=><button key={kind} data-palette={kind} aria-label={`Add ${kind}`} style={{touchAction:'none'}}
   onPointerDown={e=>{if(e.button!==0)return;palette.current={kind,start:{x:e.clientX,y:e.clientY}};e.currentTarget.setPointerCapture(e.pointerId);}}
   onPointerUp={e=>{const d=palette.current;palette.current=null;if(!d)return;const box=svg.current!.getBoundingClientRect();if(e.clientX>=box.left&&e.clientX<=box.right&&e.clientY>=box.top&&e.clientY<=box.bottom)insert(kind,point(e.clientX,e.clientY));else if(Math.hypot(e.clientX-d.start.x,e.clientY-d.start.y)<5)insert(kind,{x:500,y:470});}}
   onKeyDown={e=>{if(e.key==='Enter')insert(kind,{x:500,y:470});}}>
   <svg viewBox="-50 -35 100 70" aria-hidden="true">{kind==='terminal'?<g><circle r="18" fill="#b6c3c6"/><circle r="8" fill="#20343f"/></g>:<Symbol kind={kind} physical/>}</svg>{kind==='current'?'Current source':kind==='terminal'?'Suit / lander terminal':kind}
  </button>)}</div>
  <div className="canvas-scroll"><svg ref={svg} className="lab-schematic repaired-canvas" viewBox="0 0 1120 680" role="img" aria-label="Editable electrical schematic"
   onPointerDown={e=>{if(!(e.target===svg.current|| (e.target as Element).getAttribute('data-background')))return;
    if(wire){const p=point(e.clientX,e.clientY);setWire({...wire,points:[...wire.points,{x:snap(p.x),y:snap(p.y)}]});}
    else{panDrag.current={x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);}}}
   onPointerMove={move} onPointerUp={up} onPointerCancel={()=>{drag.current=null;panDrag.current=null;setDraft(null);}} onKeyDown={e=>{if(e.key==='Escape')setWire(null);}} tabIndex={0}>
   <defs><pattern id="lab-grid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="#44535b"/></pattern></defs>
   <rect width="1120" height="680" fill="#11212b" data-background="true"/>
   <g ref={world} transform={`scale(${zoom}) translate(${pan.x},${pan.y})`}>
    <rect x="-5000" y="-5000" width="10000" height="10000" fill="url(#lab-grid)" data-background="true"/>
    {wires.map(w=>{
     const a=pinPoint(display,w.from,view),b=pinPoint(display,w.to,view),points=[a,...w.routes[view]??[],b],d=route(points);
     let i=sample?.i[w.id];if(w.id.startsWith('lead-'))i=sample?.i[w.from.part]===undefined?undefined:sample.i[w.from.part]*(w.from.pin==='a'?-1:1);
     return <g key={w.id} data-wire={w.id}><path d={d} stroke="#11212b" strokeWidth="8" fill="none"/><path d={d} stroke={selected===w.id?'#fff':'#8aa0ab'} strokeWidth="2" fill="none"/><path d={d} stroke="transparent" strokeWidth="15" fill="none" onPointerDown={e=>{e.stopPropagation();onSelect(w.id);}}/>{flow(d,i,w.id)}</g>;
    })}
    {wire&&<path d={route([pinPoint(display,wire.from,view),...wire.points,...hover?[hover]:[]])} fill="none" stroke="#e1ba78" strokeWidth="2" strokeDasharray="8 5" pointerEvents="none"/>}
    {display.nodes.filter(n=>!display.components.some(b=>n.id===`${b.id}-a`||n.id===`${b.id}-b`)).map(n=>{
     const p=placement(display,n.id,view);return <g key={n.id} transform={`translate(${p.x},${p.y})`} data-node={n.id}>
      <rect x="-65" y="-36" width="130" height="28" rx="3" onPointerDown={e=>startDrag(e,n.id)} stroke={selected===n.id?'#57cad4':'#647c87'}/><text x="0" y="-17" textAnchor="middle" pointerEvents="none">{n.name.slice(0,21)}</text>
      <circle r="10" fill="#a8c0c8" data-pin-part={n.id} data-pin="terminal" aria-label={`Pin ${n.id} terminal`} role="button" tabIndex={0} onPointerDown={e=>{e.stopPropagation();pin({part:n.id,pin:'terminal'});}} onPointerUp={e=>releasePin(e,{part:n.id,pin:'terminal'})}/>
      <text x="0" y="28" textAnchor="middle" onClick={()=>onSelect(n.id)}>{n.id}</text>
      {sample&&<text x="0" y="46" textAnchor="middle">{value(sample.v[n.id])} V · {value(sample.q[n.id])} C</text>}
     </g>;
    })}
    {display.components.map((b,index)=>{
     const p=placement(display,b.id,view),i=sample?.i[b.id],prefix=b.kind==='capacitor'?'C':b.kind==='switch'?'S':b.kind==='current'?'I':'R';
     return <g key={b.id} data-component={b.id} data-kind={b.kind} data-rotation={p.rotation} transform={`translate(${p.x},${p.y})`} className={selected===b.id?'selected':''}>
      <text y={p.rotation%180?-96:-48} textAnchor="middle" pointerEvents="none">{prefix}{index+1} · {b.id}</text>
      <g transform={`rotate(${p.rotation})`}><path d="M-70 0H-35M35 0H70" stroke="#c6d0d3" strokeWidth="3"/>
       <g data-body={b.id} role="button" aria-label={`Move ${b.id}`} onPointerDown={e=>startDrag(e,b.id)}><rect x="-44" y="-30" width="88" height="60" fill="transparent" stroke={selected===b.id?'#57cad4':'none'}/><g pointerEvents="none"><Symbol kind={b.kind} physical={view==='physical'} open={sample?.open?.[b.id]??b.open}/></g></g>
       {flow('M-65 0H65',i,b.id)}
       {(['a','b'] as const).map((pinId,j)=>{
        const missing=unconnected.includes(`${b.id}.${pinId}`);
        return <g key={pinId}><circle cx={j?70:-70} r="11" fill={missing?'#11212b':'#a8c0c8'} stroke={missing?'#e1ba78':'#a8c0c8'} strokeWidth="3"
         data-pin-part={b.id} data-pin={pinId} data-unconnected={missing} role="button" tabIndex={0} aria-label={`Pin ${b.id} ${pinId}`}
         onPointerDown={e=>{e.stopPropagation();pin({part:b.id,pin:pinId});}} onPointerUp={e=>releasePin(e,{part:b.id,pin:pinId})} onKeyDown={e=>{if(e.key==='Enter')pin({part:b.id,pin:pinId});}}/>
         <text x={j?70:-70} y="-18" textAnchor="middle" pointerEvents="none">{pinId}</text></g>;
       })}
      </g><text y={p.rotation%180?100:48} textAnchor="middle" pointerEvents="none">{value(b.value)} {registry[b.kind].unit}</text>
      {sample&&<text y={p.rotation%180?119:67} textAnchor="middle" pointerEvents="none">{i===undefined?'I UNSUPPORTED':`I ${value(i)} A → a to b`}</text>}
     </g>;
    })}
   </g>
  </svg></div>
  <p className="lab-caption" role="status">{feedback}</p>
  <p className="lab-caption">{status} · t = {time.toFixed(3)} s · {unconnected.length?`${unconnected.length} unconnected pins (amber rings)`:'All pins connected'}. Crossings without a pin dot are not junctions. Wire dots show conventional current direction, not electron speed. Flow hidden below 1 pA. Physical view is a wiring aid, not PCB layout.</p>
 </div>;
}
