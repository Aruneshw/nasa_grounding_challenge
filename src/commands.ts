import type {Project} from './model';
export type Command={description:string;apply:(p:Project)=>void};
function resolve(text:string,p:Project):string {
 const s=text.toLowerCase().trim().replace(/^the /,'');
 const aliases:Record<string,string[]>={'left cuff':['cuff'],'collector':['collector',...p.modules.flatMap(m=>m.ports)],'handrail':['lander'],'glove fingertip':['tip'],'backpack':['torso']};
 const exact=p.network.nodes.find(n=>n.id===s.replace(/^@/,''));if(exact&&(!aliases[s]||s.startsWith('@')))return exact.id;
 const candidates=(aliases[s]??p.modules.filter(m=>m.name.toLowerCase()===s).flatMap(m=>m.ports)).filter((x,i,a)=>a.indexOf(x)===i);
 if(candidates.length!==1) throw Error(candidates.length?`Ambiguous "${s}": choose a stable ID: ${candidates.map(x=>'@'+x).join(', ')}`:`Unknown endpoint "${s}". Use a node ID from the connection editor.`);
 return candidates[0];
}
export function parseCommand(text:string,p:Project):Command {
 const s=text.trim().replace(/[.]$/,'');let m:RegExpMatchArray|null;
 if((m=s.match(/^add (?:a )?(.+) at (?:the )?backpack$/i))){
 const name=m[1],id=`module-${p.modules.length+1}`;
 return {description:`Create "${name}" (${id}) at backpack. Inactive until ports and governing elements are defined.`,apply:p=>p.modules.push({id,name,anchor:'backpack',ports:[],elements:[],active:false})};
 }
 if((m=s.match(/^connect (.+) to (.+) through ([\d.e+-]+) (ohms|kilohms|megohms|gigohms)$/i))){
 const a=resolve(m[1],p),b=resolve(m[2],p),value=Number(m[3])*({ohms:1,kilohms:1e3,megohms:1e6,gigohms:1e9}[m[4].toLowerCase()]!);
 if(!Number.isFinite(value)||value<=0||a===b)throw Error('Connection requires different endpoints and positive finite resistance.');
 return{description:`Resistor: ${a} → ${b}, ${value} Ω (designer supplied).`,apply:p=>p.network.edges.push({id:`custom-${p.network.edges.length+1}`,a,b,kind:'resistor',value,evidence:'Designer supplied via local command'})};
 }
 if((m=s.match(/^open (?:the )?(.+) at ([\d.]+) seconds$/i))){
 const target=m[1].toLowerCase(),t=Number(m[2]);
 const edges=target==='left wrist contact'?p.network.edges.filter(e=>/^ball-\d+-inner$/.test(e.id)):p.network.edges.filter(e=>e.id===target);
 if(!edges.length||!Number.isFinite(t)||t<0||t>p.network.end)throw Error('Use a contact ID and a time inside the run.');
 return{description:`At ${t} s open ${edges.map(e=>e.id).join(', ')}. Other paths remain unchanged.`,apply:p=>edges.forEach(e=>p.network.events.push({id:`open-${e.id}-${t}`,t,kind:'contact',target:e.id,value:0,label:`Open ${e.id}`}))};
 }
 if((m=s.match(/^measure (.+) voltage relative to (.+)$/i))){
 const a=resolve(m[1],p),b=resolve(m[2],p);
 return{description:`Non-loading voltage sensor ${a} − ${b}, V.`,apply:p=>p.network.edges.push({id:`sensor-${p.network.edges.length+1}`,a,b,kind:'sensor',value:0,evidence:'Designer supplied; non-loading'})};
 }
 throw Error('Supported: Add [name] at the backpack; Connect [node] to [node] through [number] megohms; Open [contact ID / left wrist contact] at [time] seconds; Measure [node] voltage relative to [node]. Text is never executed as code.');
}
