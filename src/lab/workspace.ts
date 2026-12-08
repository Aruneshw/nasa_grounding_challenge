import {type Circuit,type Connection,type Pin,type Point,type View,type Layout,type Kind,registry,illustrative} from './schema';
import {component} from './seeds';
export const snap=(n:number)=>Math.max(-4800,Math.min(4800,Math.round(n/20)*20));
export const uid=(prefix:string)=>`${prefix}-${crypto.randomUUID().slice(0,8)}`;
export function workspace(c:Circuit){
 if(c.workspace)return c.workspace;
 return {version:2 as const,layouts:{physical:{},schematic:{}},connections:[]};
}
export function editable(c:Circuit){const x=structuredClone(c);x.workspace=structuredClone(workspace(x));return x;}
export function placement(c:Circuit,id:string,view:View):Layout{
 const saved=c.workspace?.layouts[view][id];if(saved)return saved;
 const i=c.components.findIndex(b=>b.id===id);
 if(i>=0)return {x:220+(i%4)*230,y:150+Math.floor(i/4)*170,rotation:0};
 const ni=c.nodes.findIndex(n=>n.id===id);
 return {x:100+(ni%6)*180,y:65+Math.floor(ni/6)*520,rotation:0};
}
export function pinNode(c:Circuit,p:Pin){
 return p.pin==='terminal'?p.part:c.components.find(b=>b.id===p.part)?.[p.pin]??'';
}
export function pinPoint(c:Circuit,p:Pin,view:View):Point{
 const l=placement(c,p.part,view),offset=p.pin==='terminal'?0:p.pin==='a'?-70:70,r=l.rotation*Math.PI/180;
 return {x:l.x+offset*Math.cos(r),y:l.y+offset*Math.sin(r)};
}
export function route(points:Point[]){
 if(!points.length)return '';
 return `M${points[0].x},${points[0].y}`+points.slice(1).map((p,i)=>` H${p.x} V${p.y}`).join('');
}
export function connections(c:Circuit):Connection[]{
 // Older presets already connect each component pin to a named terminal.
 // Show these logical pin-to-net leads without adding resistance or altering old physics.
 const explicit=c.workspace?.connections??[];
 return [...c.components.flatMap(b=>(['a','b'] as const).flatMap(pin=>{
  const n=c.nodes.find(n=>n.id===b[pin]);if(!n||n.id===`${b.id}-${pin}`)return [];
  return [{id:`lead-${b.id}-${pin}`,from:{part:b.id,pin},to:{part:n.id,pin:'terminal' as const},resistance:0,routes:{}}];
 })),...explicit];
}
export function addPart(c:Circuit,kind:Kind|'terminal',p:Point,view:View){
 const x=editable(c),id=uid(kind==='terminal'?'terminal':kind);
 if(kind==='terminal')x.nodes.push({id,name:'Suit / lander terminal',c:1e-12,initial:0,x:p.x,y:p.y,regions:[],material:'User-defined terminal; illustrative 1 pF self capacitance, editable',evidence:{...illustrative}});
 else{
  for(const pin of ['a','b'] as const)x.nodes.push({id:`${id}-${pin}`,name:`${id}.${pin}`,c:1e-12,initial:0,x:p.x,y:p.y,regions:[],material:'Explicit illustrative 1 pF lead parasitic; edit in Research. Not an implicit ground leak.',evidence:{...illustrative}});
  x.components.push(component(id,kind,`${id}-a`,`${id}-b`,registry[kind].default,kind==='switch'));
 }
 x.workspace!.layouts[view][id]={x:snap(p.x),y:snap(p.y),rotation:0};
 x.workspace!.layouts[view==='physical'?'schematic':'physical'][id]={...x.workspace!.layouts[view][id]};
 return {circuit:x,id};
}
export function connect(c:Circuit,from:Pin,to:Pin,view:View,points:Point[],replace?:string){
 if(pinNode(c,from)===pinNode(c,to))throw Error('Pins already belong to the same node; no wire needed.');
 const x=editable(c),w=x.workspace!;
 if(replace){
  const old=w.connections.find(e=>e.id===replace);if(!old)throw Error('Only explicit wires can reconnect; edit preset pin assignment in inspector.');
  old.to=to;old.routes[view]=points;
 }else{
  if(w.connections.some(e=>JSON.stringify(e.from)===JSON.stringify(from)&&JSON.stringify(e.to)===JSON.stringify(to)))throw Error('Duplicate connection');
  w.connections.push({id:uid('wire'),from,to,resistance:1,routes:{[view]:points}});
 }
 return x;
}
export function remove(c:Circuit,id:string){
 const x=editable(c);
 x.workspace!.connections=x.workspace!.connections.filter(w=>w.id!==id&&w.from.part!==id&&w.to.part!==id);
 const part=x.components.find(b=>b.id===id);
 x.components=x.components.filter(b=>b.id!==id&&b.a!==id&&b.b!==id);
 x.nodes=x.nodes.filter(n=>n.id!==id&&!(part&&[`${id}-a`,`${id}-b`].includes(n.id)));
 for(const v of ['physical','schematic'] as const)delete x.workspace!.layouts[v][id];
 // Remove wires to any cascaded removed part.
 x.workspace!.connections=x.workspace!.connections.filter(w=>[w.from,w.to].every(p=>p.pin==='terminal'?x.nodes.some(n=>n.id===p.part):x.components.some(b=>b.id===p.part)));
 return x;
}
export function dangling(c:Circuit){
 const wires=connections(c);
 return c.components.flatMap(b=>(['a','b'] as const).filter(pin=>!wires.some(w=>[w.from,w.to].some(p=>p.part===b.id&&p.pin===pin))).map(pin=>`${b.id}.${pin}`));
}
export function electrical(c:Circuit):Circuit{
 const x=structuredClone(c);
 for(const w of c.workspace?.connections??[])x.components.push(component(w.id,'wire',pinNode(c,w.from),pinNode(c,w.to),w.resistance));
 delete x.workspace;
 return x;
}
export function electricalKey(c:Circuit){
 const x=electrical(c);
 return JSON.stringify({nodes:x.nodes.map(({x,y,...n})=>n).sort((a,b)=>a.id.localeCompare(b.id)),components:x.components.sort((a,b)=>a.id.localeCompare(b.id))});
}
