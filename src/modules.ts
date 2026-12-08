import type {Project,Module} from './model';
import {validate,type Node,type Edge} from './physics';
export function importModule(p:Project,text:string){
 const x=JSON.parse(text) as {format:string;module:Module;nodes:Node[];edges:Edge[]};
 if(x.format!=='lunar-module'||!x.module?.id||!Array.isArray(x.nodes)||!Array.isArray(x.edges)||!Array.isArray(x.module.ports))throw Error('Invalid Lunar Lab module template.');
 const id=`module-${p.modules.length+1}`,map:Record<string,string>={};
 x.nodes.forEach((n,i)=>map[n.id]=`${id}:port-${i+1}`);
 const nodes=x.nodes.map(n=>({...n,id:map[n.id]}));
 const edges=x.edges.map((e,i)=>({...e,id:`${id}:element-${i+1}`,a:map[e.a]??e.a,b:map[e.b]??e.b}));
 const network={...p.network,nodes:[...p.network.nodes,...nodes],edges:[...p.network.edges,...edges]};validate(network);
 p.network=network;p.modules.push({id,name:x.module.name+' (copy)',anchor:'backpack',ports:nodes.map(n=>n.id),elements:edges.map(e=>e.id),active:nodes.length>0&&edges.length>0});
}
