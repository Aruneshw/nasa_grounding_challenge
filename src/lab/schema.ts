/** Lab v1. SI numeric fields; data only. No executable expressions or imported netlists. */
export const VERSION=1;
export const registry={
 resistor:{unit:'Ω',default:1e9,description:'Finite equalization resistance'},
 capacitor:{unit:'F',default:1e-9,description:'Two-terminal storage; charge is retained, not destroyed'},
 leakage:{unit:'Ω',default:1e12,description:'Explicit assumed capacitor/insulator leakage'},
 switch:{unit:'Ω',default:1e9,description:'Open or finite on resistance; no ideal switching'},
 contact:{unit:'Ω',default:1e8,description:'Finite contact resistance'},
 bond:{unit:'Ω',default:1e6,description:'Accessible region to frame/bus only'},
 tether:{unit:'Ω',default:1e8,description:'Cable resistance; not Earth ground'},
 wire:{unit:'Ω',default:1,description:'Explicit finite wire resistance (approximation)'},
 short:{unit:'Ω',default:1,description:'Finite short approximation; never zero ohms'},
 open:{unit:'Ω',default:1e9,description:'Open circuit, zero conduction'},
 current:{unit:'A',default:1e-9,description:'Current from a to b; both destinations explicit'}
} as const;
export type Kind=keyof typeof registry;
export type Evidence={type:'illustrative'|'user-provided'|'measured'|'sourced';source:string;conditions:string;uncertainty:string};
export type Terminal={id:string;name:string;c:number;initial:number;x:number;y:number;regions:string[];material:string;evidence:Evidence};
export type Component={id:string;kind:Kind;a:string;b:string;value:number;open:boolean;evidence:Evidence};
export type Point={x:number;y:number};
export type Layout=Point&{rotation:number};
export type View='physical'|'schematic';
export type Pin={part:string;pin:'a'|'b'|'terminal'};
export type Connection={id:string;from:Pin;to:Pin;resistance:number;routes:Partial<Record<View,Point[]>>};
export type Workspace={version:2;layouts:Record<View,Record<string,Layout>>;connections:Connection[]};
export type Circuit={version:1;id:string;name:string;explanation:string;nodes:Terminal[];components:Component[];workspace?:Workspace};
export type LabEvent={id:string;t:number;kind:'resistance'|'current'|'capacitance'|'marker';target:string;value:number;label:string};
export type Scenario={version:1;id:string;name:string;end:number;dt:number;touch:number;threshold:number;thresholdBy:string;initialMode:'charge'|'voltage';chargeScale:number;capacitanceScale:number;events:LabEvent[];evidence:Evidence};
export type Snapshot={t:number;side:'pre'|'post';v:Record<string,number>;q:Record<string,number>;i:Record<string,number>;energy:number;capacitors:Record<string,{voltage:number;energy:number}>;open?:Record<string,boolean>};
export type Run={version:1;id:string;created:string;status:'COMPLETE'|'FAILED';circuit:Circuit;scenario:Scenario;solver:{id:string;version:string;dt:number;refinedDt:number;relativePeakDifference:number;pivotTolerance:number;seed:null};samples:Snapshot[];warnings:string[];error?:string;metrics?:{preTouch:number;peak:number;peakAt:number;peakBranch:string;firstCrossing:number|null;staysBelow:number|null;chargeBalanceError:number;energyResidual:number}};
export type Project={version:1;name:string;circuits:Circuit[];scenarios:Scenario[];runs:Run[];templates:Circuit[]};
export const illustrative:Evidence={type:'illustrative',source:'Team-editable synthetic screening input; not measured lunar data',conditions:'Lumped linear RC; vacuum/dust effects not resolved',uncertainty:'Unknown; use bounded sweeps'};
const text=(v:unknown,max=300)=>typeof v==='string'&&v.length<=max;
const number=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
function demand(ok:unknown,message:string):asserts ok{if(!ok)throw Error(message);}
function identity(v:unknown){demand(typeof v==='string'&&/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(v),'Invalid stable ID');}
function evidence(v:Evidence){demand(v&&['illustrative','user-provided','measured','sourced'].includes(v.type)&&text(v.source,2000)&&text(v.conditions,2000)&&text(v.uncertainty,2000),'Evidence fields required');}
export function validateCircuit(c:Circuit){
 demand(c&&c.version===1&&text(c.name,120)&&text(c.explanation,5000),'Unsupported circuit schema');
 identity(c.id);demand(Array.isArray(c.nodes)&&c.nodes.length>=2&&c.nodes.length<=24,'Circuit requires 2–24 terminals');
 demand(Array.isArray(c.components)&&c.components.length<=96,'Maximum 96 components');
 const ids=new Set<string>();
 for(const n of c.nodes){
  identity(n.id);demand(!ids.has(n.id),'Duplicate terminal ID');ids.add(n.id);
  demand(text(n.name,120)&&text(n.material,1000)&&number(n.c,1e-15,1)&&number(n.initial,-1e9,1e9)&&number(n.x,-5000,5000)&&number(n.y,-5000,5000),'Invalid terminal: finite capacitance/initial state/position required');
  demand(Array.isArray(n.regions)&&n.regions.length<=32&&n.regions.every(r=>text(r,100)),'Invalid region mapping');evidence(n.evidence);
 }
 const nodes=new Set(ids);
 for(const e of c.components){
  identity(e.id);demand(!ids.has(e.id),'Duplicate component ID');ids.add(e.id);
  demand(Object.hasOwn(registry,e.kind),'UNSUPPORTED component');
  demand(nodes.has(e.a)&&nodes.has(e.b)&&e.a!==e.b,`${e.id}: connect two distinct existing electrical terminals`);
  demand(number(e.value,e.kind==='current'?-1:e.kind==='capacitor'?1e-15:1e-3,e.kind==='current'?1:e.kind==='capacitor'?1:1e16)&&typeof e.open==='boolean',`${e.id}: invalid bounded ${registry[e.kind].unit}`);
  evidence(e.evidence);
 }
 if(c.workspace){
  const w=c.workspace;demand(w.version===2&&Array.isArray(w.connections)&&w.connections.length<=96,'Unsupported workspace or too many wires');
  for(const view of ['physical','schematic'] as const){
   demand(w.layouts&&w.layouts[view]&&Object.keys(w.layouts[view]).length<=160,'Invalid layout');
   for(const [id,p] of Object.entries(w.layouts[view])){identity(id);demand(p&&number(p.x,-5000,5000)&&number(p.y,-5000,5000)&&[0,90,180,270].includes(p.rotation),'Invalid placement');}
  }
  const pin=(p:Pin)=>p&&(['a','b'].includes(p.pin)?c.components.some(b=>b.id===p.part):p.pin==='terminal'&&nodes.has(p.part));
  for(const w of c.workspace.connections){
   identity(w.id);demand(!ids.has(w.id),'Duplicate wire ID');ids.add(w.id);
   demand(pin(w.from)&&pin(w.to)&&JSON.stringify(w.from)!==JSON.stringify(w.to),'Wire endpoint missing or identical');
   demand(number(w.resistance,1e-3,1e16),'Finite wire resistance required');
   demand(w.routes&&typeof w.routes==='object','Wire routing required');
   for(const points of Object.values(w.routes))demand(Array.isArray(points)&&points.length<=32&&points.every(p=>number(p.x,-5000,5000)&&number(p.y,-5000,5000)),'Invalid wire waypoints');
  }
 }
 return c;
}
export function validateScenario(s:Scenario,c?:Circuit){
 demand(s&&s.version===1&&text(s.name,120),'Unsupported scenario schema');identity(s.id);evidence(s.evidence);
 demand(number(s.end,.000001,1000)&&number(s.dt,1e-7,10)&&s.end/s.dt<=12000,'Time budget: ≤12,000 steps, positive duration and step');
 demand(number(s.touch,0,s.end)&&number(s.threshold,0,1e9)&&text(s.thresholdBy,300)&&s.thresholdBy.trim(),'Touch/threshold and criteria author required');
 demand(['charge','voltage'].includes(s.initialMode)&&number(s.chargeScale,-100,100)&&number(s.capacitanceScale,.001,1000),'Invalid initial-condition scaling');
 demand(Array.isArray(s.events)&&s.events.length<=128,'Maximum 128 events');
 const ids=new Set<string>();
 for(const e of s.events){
  identity(e.id);demand(!ids.has(e.id),'Duplicate event ID');ids.add(e.id);
  demand(number(e.t,0,s.end)&&text(e.label,300)&&['resistance','current','capacitance','marker'].includes(e.kind),'Invalid event');
  demand(number(e.value,e.kind==='current'?-1:0,e.kind==='resistance'?1e16:e.kind==='capacitance'?1:1e9),'Invalid event value');
  if(e.kind==='resistance')demand(e.value===0||e.value>=1e-3,'Use finite resistance ≥1 mΩ or 0 for open');
  if(e.kind==='capacitance')demand(e.value>=1e-15,'Positive capacitance required');
  if(c&&e.kind!=='marker'){
   const n=c.nodes.find(n=>n.id===e.target),b=c.components.find(b=>b.id===e.target);
   demand(e.kind==='capacitance'?(!!n||b?.kind==='capacitor'):e.kind==='current'?b?.kind==='current':b&&!['current','capacitor'].includes(b.kind),`${e.id}: event target absent or incompatible (${e.target})`);
  }
 }
 return s;
}
export function parseProject(raw:string):Project{
 demand(raw.length<=12_000_000,'Import exceeds 12 MB');
 const p=JSON.parse(raw) as Project;
 demand(p?.version===1&&text(p.name,120),'Unsupported project schema');
 for(const key of ['circuits','scenarios','runs','templates'] as const)demand(Array.isArray(p[key])&&p[key].length<=40,`Invalid ${key} collection (max 40)`);
 demand(p.circuits.length&&p.scenarios.length,'At least one circuit and scenario required');
 p.circuits.forEach(validateCircuit);p.templates.forEach(validateCircuit);p.scenarios.forEach(s=>validateScenario(s));
 // Imported traces are never trusted: rerun the exact inputs to recreate results locally.
 p.runs=[];
 return p;
}
