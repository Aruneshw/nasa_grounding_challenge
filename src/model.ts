import type { Network, Result } from './physics';
import {surfaces,addSurfaceScenario} from './surfaces';
import {interiorParts} from './inspection';
export type Part={id:string;definition:string;name:string;parent?:string;kind:'assembly'|'part'|'patch';node?:string;origin:string;position:[number,number,number];shape?:string;size?:[number,number,number];source:string;knownScale:boolean};
export type Package={id:string;name:string;version:string;variant:string;environment:string;capabilities:string[];source:string;description:string;terms:string;asset?:string};
export const apolloSource='https://ntrs.nasa.gov/citations/20090015239';
export const packages:Package[]=[
 {id:'generic',name:'Generic lunar EVA',version:'1.0',variant:'Editable engineering demonstrator',environment:'Lunar south pole, prescribed currents',capabilities:['exterior available','runnable electrical model'],source:'Local procedural geometry',description:'Illustrative full suit and two independent fastener instances. No flight-hardware attribution.',terms:'Project-original geometry; MIT'},
 {id:'a7l',name:'Apollo A7L',version:'1.0',variant:'Apollo 11 · Neil Armstrong · A19730040000',environment:'Lunar surface',capabilities:['reference record'],source:'https://access.si.edu/object/nasm_A19730040000',description:'Smithsonian exterior scan reference. Source access returned 403 during research. Asset and redistribution terms not verified; user import supported. Exterior shape cannot establish buried parts or electrical continuity.',terms:'Unknown for this asset; not bundled'},
 {id:'a7lb',name:'Apollo A7LB',version:'1.0',variant:'Apollo 16 LMP Charles Duke EV wrist study; handedness not established',environment:'Lunar EVA; engineering carrier is generic',capabilities:['reference record','documented subassembly available','runnable electrical model'],source:apolloSource,description:'JSC-17651, Fig. 27 (printed p.29), Fig. 30 (p.33), pp.31–34. Documented architecture, illustrative dimensions/count. Left placement is a local modeling choice. Electrical network is an assumed sensitivity model, not as-built flight data.',terms:'NTRS: Public Use Permitted. Source images not redistributed; procedural reconstruction is project-original.'},
 {id:'emu',name:'Shuttle / ISS EMU',version:'1.0',variant:'Enhanced EMU · 2019 NASA fact sheet',environment:'Low Earth orbit EVA',capabilities:['reference record'],source:'https://www.nasa.gov/wp-content/uploads/2015/07/2019_07_ea_emu.pdf',description:'FS-2019-07-JSC-EA010 describes modular suit, life support and 4.3 psia pressure. No wrist contact network established.',terms:'Reference link only; no assets bundled'},
 {id:'xemu',name:'xEMU',version:'1.0',variant:'Design Verification Test · Suit 2 / SxEMU, 2024',environment:'Ground thermal-vacuum lunar simulation',capabilities:['reference record'],source:'https://ntrs.nasa.gov/citations/20240000686',description:'ICES-2024-75: integrated development test articles and Chamber B testing, not a flown lunar suit. No detailed wrist assembly bundled.',terms:'Reference link only; no assets bundled'},
 {id:'orlan',name:'Orlan-MKS',version:'1.0',variant:'ISS MKS generation; serial number unspecified',environment:'Low Earth orbit EVA',capabilities:['reference record'],source:'https://humans-in-space.jaxa.jp/glossary/detail/000166.html',description:'JAXA distinguishes MKS from MK: automatic thermal/humidity control and material improvements. MK specifications are not silently assigned to MKS. Detailed electrical properties unknown.',terms:'JAXA page; reference only, no imagery redistributed'}
];
export function partsFor(pkg:string):Part[]{
 if(!['generic','a7lb'].includes(pkg))return [];
 const parts:Part[]=[];const add=(id:string,name:string,parent:string|undefined,position:[number,number,number],shape?:string,size?:[number,number,number],node?:string,kind:Part['kind']='part',source='Illustrative geometry; dimensions assumed in metres')=>{
 parts.push({id,definition:id.startsWith('ball-')?'bearing-ball':id.startsWith('bolt-')?'M6-demo-bolt':id,name,parent,position,shape,size,node,kind,source,origin:pkg==='a7lb'&&['wrist','bearing','inner','outer','seal'].includes(id)||id.startsWith('ball-')||id.startsWith('spacer-')?'Drawing-based reconstruction; arrangement illustrative':'Illustrative geometry',knownScale:pkg==='generic'});
 };
 add('suit',pkg==='a7lb'?'Apollo A7LB study carrier':'Generic lunar EVA suit',undefined,[0,0,0],undefined,undefined,undefined,'assembly');
 add('torso','Pressure suit','suit',[0,1.23,0],'body',[.48,.62,.3],'torso');
 add('helmet','Helmet / visor','suit',[0,1.79,0],'helmet',[.26,.27,.24]);
 add('backpack','Life-support backpack','suit',[0,1.32,-.28],'box',[.48,.64,.24]);
 for(const [side,x] of [['left',.36],['right',-.36]] as const){
 add(`${side}-arm`,`${side==='left'?'Left':'Right'} arm`,'suit',[x,1.22,0],'limb',[.12,.56,.12],`surface:${side}-upper-arm`);
 add(`${side}-leg`,`${side==='left'?'Left':'Right'} leg`,'suit',[x*.48,.55,0],'limb',[.14,.66,.14],`surface:${side}-thigh`);
 add(`${side}-boot`,`${side==='left'?'Left':'Right'} boot`,'suit',[x*.48,.16,.08],'boot',[.27,.24,.43],`surface:${side}-sole`);
 }
 add('left-glove','Left EVA glove','suit',[.4,.83,.02],undefined,undefined,'glove','assembly');
 add('glove','Glove assembly','left-glove',[.41,.77,.02],'glove',[.11,.19,.07],'glove');
 add('tip','Glove fingertip patch','glove',[.44,.62,.05],'patch',[.035,.045,.03],'tip','patch');
 add('heel','Boot heel patch','left-boot',[.17,.13,-.11],'patch',[.07,.04,.03],'boot','patch');
 add('right-glove','Right glove','suit',[-.4,.77,.02],'glove',[.11,.19,.07],'surface:right-palm');
 if(pkg==='a7lb'){
 add('wrist','Wrist disconnect','left-glove',[.4,.94,0],undefined,undefined,'cuff','assembly',`${apolloSource} · Fig.27, p.29`);
 add('cuff','Fabric glove cuff','wrist',[.4,.9,0],'ring',[.078,.014,.05],'cuff');
 add('bearing','Rotation bearing','wrist',[.4,.96,0],undefined,undefined,undefined,'assembly',`${apolloSource} · Fig.30, p.33`);
 add('inner','Inner race','bearing',[.4,.95,0],'ring',[.068,.009,.02],'glove');
 add('outer','Outer race','bearing',[.4,.97,0],'ring',[.09,.009,.025],'cuff');
 for(let i=1;i<=12;i++){
 const a=(i-1)/12*Math.PI*2; const id=String(i).padStart(2,'0');
 add(`ball-${id}`,`Bearing ball ${id}`,'bearing',[.4+Math.cos(a)*.079,.96,Math.sin(a)*.079],'sphere',[.008,.008,.008],`ball-${id}`,'part',`${apolloSource} · Fig.30 pp.32–34. Balls and Teflon spacers documented. Twelve is an illustrative count, not measured flight hardware.`);
 add(`spacer-${id}`,`Teflon spacer ${id}`,'bearing',[.4+Math.cos(a+.26)*.079,.96,Math.sin(a+.26)*.079],'box',[.009,.012,.009],undefined,'part',`${apolloSource} · p.32: Teflon spacers removed during disassembly. Dimensions unknown.`);
 }
 add('seal','Pressure seal','wrist',[.4,1.0,0],'ring',[.087,.006,.012],undefined,'part',`${apolloSource} · pp.31,33: interleaved O-ring seals. Geometry illustrative.`);
 } else {
 add('wrist','Generic engineering cuff','left-glove',[.4,.94,0],'ring',[.08,.012,.04],'cuff','assembly');
  add('bolt-seat','Cuff mounting plate','wrist',[.43,.97,.075],'box',[.10,.056,.018],'cuff','part','Original generic test bracket. Bolt washer seats on plate; threaded shank contacts cuff body. Not Apollo hardware.');
  add('bolt-01','Mounting bolt 01','bolt-seat',[.403,.97,.09],'bolt',[.009,.009,.009],'bolt-01','part','Generic M6-style test fastener: head/washer → mounting plate; shank → cuff body. Two finite contact assumptions, no arm-bond assignment.');
  add('bolt-02','Mounting bolt 02','bolt-seat',[.457,.97,.09],'bolt',[.009,.009,.009],'bolt-02','part','Same local definition as bolt 01; independent physical instance and two independent mating contacts.');
  }
  for(const s of surfaces){
   const existing=parts.find(p=>p.id===s.id);
   if(existing){existing.node=s.node;existing.kind='patch';existing.name=s.name;continue;}
   add(s.id,s.name,s.parent,s.position,undefined,undefined,s.node,'patch',s.node?'Illustrative exterior patch. Area and capacitance are designer inputs; σ=Q/A, where Q is solver capacitance-matrix charge.':'Unmodeled exterior panel: no electrical node or inferred bonding. Diagonal hatching denotes unavailable data.');
  }
 for(const [id,name,parent] of interiorParts)add(id,name,parent,parts.find(p=>p.id===parent)?.position??[0,1.3,0],undefined,undefined,undefined,'part','Generic demonstration interior; illustrative, not verified historical flight hardware. No electrical mapping.');
 const ordered:Part[]=[];
 function visit(parent:string|undefined){for(const part of parts.filter(x=>x.parent===parent)){ordered.push(part);visit(part.id);}}
 visit(undefined);return ordered;
}
export function demoNetwork():Network {
 const nodes=[['torso',140],['cuff',10],['glove',20],['tip',10],['boot',17.6],...Array.from({length:12},(_,i)=>[`ball-${String(i+1).padStart(2,'0')}`,.2])].map(([id,c])=>({id:String(id),c:Number(c)*1e-12,v:-100000,area:id==='tip'?.002:id==='torso'?1:undefined,evidence:'Assumed segmentation of supplied 200 pF benchmark'}));
 nodes.push({id:'collector',c:5e-12,v:100,area:undefined,evidence:'Assumed additional device capacitance'});nodes.push({id:'lander',c:1,v:100,area:undefined,evidence:'Supplied fixed +100 V reference'});
 const edges:Network['edges']=[
 {id:'arm-bond',a:'torso',b:'cuff',kind:'resistor',value:1e7,evidence:'Assumed'},
 {id:'tip-leakage',a:'glove',b:'tip',kind:'resistor',value:1e11,evidence:'Assumed patch leakage'},
 {id:'boot-bond',a:'torso',b:'boot',kind:'resistor',value:1e8,evidence:'Assumed'},
 {id:'device-interface',a:'torso',b:'collector',kind:'switch',value:1e9,open:true,interface:true,evidence:'Designer: 1 GΩ controlled engagement'},
 {id:'collector-bond',a:'collector',b:'lander',kind:'resistor',value:1e6,evidence:'Assumed lander-bonded collector; charge reservoir is lander'},
 {id:'handrail-touch',a:'tip',b:'lander',kind:'switch',value:1e8,open:true,evidence:'Illustrative finite touch resistance; no arc model'},
 {id:'boot-contact',a:'boot',b:'lander',kind:'switch',value:1e13,open:true,evidence:'Scenario surrogate environmental contact; not measured lunar soil'}
 ];
 for(let i=1;i<=12;i++){const id=`ball-${String(i).padStart(2,'0')}`;edges.push({id:`${id}-inner`,a:'glove',b:id,kind:'resistor',value:1e11,evidence:'Assumed; sensitivity study only'},{id:`${id}-outer`,a:id,b:'cuff',kind:'resistor',value:1e11,evidence:'Assumed; sensitivity study only'});}
 return {nodes:nodes.map(n=>n.id==='lander'?{...n,fixed:100}:n),edges,dt:.01,end:12,touch:8,tolerance:100,toleranceBy:'Demo designer (not NASA)',events:[
 {id:'walk-on',t:.5,kind:'contact',target:'boot-contact',value:1e13,label:'Boot contact'},
 {id:'step',t:1,kind:'charge',target:'boot',value:-1e-9,label:'Step charge −1 nC (prescribed)'},
 {id:'walk-off',t:1,kind:'contact',target:'boot-contact',value:0,label:'Boot separation'},
 {id:'approach',t:1.5,kind:'marker',target:'torso',value:0,label:'Approach lander (no inferred field)'},
 {id:'engage',t:2,kind:'contact',target:'device-interface',value:1e9,label:'Collector engages'},
 {id:'sun',t:3,kind:'current',target:'tip',value:1e-10,label:'Sunlight: prescribed net +0.1 nA'},
 {id:'shadow',t:5,kind:'current',target:'tip',value:0,label:'Shadow: prescribed net 0 A'},
 {id:'touch',t:8,kind:'contact',target:'handrail-touch',value:1e8,label:'First handrail touch'}
 ]};
}
export type Note={id:string;part:string;text:string;point:[number,number,number];radius:number;name:string};
export type Module={id:string;name:string;anchor:string;ports:string[];elements:string[];active:boolean};
export type Project={format:'lunar-lab';version:1;name:string;packageId:string;packageVersion:string;selected:string;network:Network;baseline:Network;notes:Note[];modules:Module[];runs:{baseline?:Result;modified?:Result};changes:string[];assumptions:string[];assets:{name:string;data?:string;units:number;axis:string;mapping:Record<string,string>;hierarchy?:{id:string;name:string;parent:string|null;mesh?:number;definition?:string}[];packageId?:string}[];customPackages:Package[];mass:number|null;power:number|null;endurance:string};
export function newProject():Project{
 const network=demoNetwork();addSurfaceScenario(network);
 for(const id of ['bolt-01','bolt-02']){
  network.nodes.push({id,c:.2e-12,v:-100000,evidence:'Assumed independent generic bolt capacitance'});
  network.edges.push({id:`${id}-seat`,a:'cuff',b:id,kind:'resistor',value:1e8,evidence:'Generic washer-to-mounting-plate contact, assumed'},{id:`${id}-shank`,a:id,b:'glove',kind:'resistor',value:1e8,open:true,evidence:'Generic shank-to-cuff return contact, open by default; not Apollo hardware'});
 }
 return {format:'lunar-lab',version:1,name:'Surface charging and wrist continuity · illustrative EVA v2',packageId:'a7lb',packageVersion:'2.0',selected:'ball-03',network,baseline:structuredClone(network),notes:[],modules:[],runs:{},changes:[],assumptions:['Original illustrative EVA exterior v2; separate Apollo-inspired wrist reconstruction.','Historic internal benchmark remains 200 pF; separate outer-garment patch capacitances are additional, designer-supplied.','σ=Q/A from the solver capacitance matrix; area estimates and all contact resistances assumed.','12 bearing balls and their layout are illustrative; exact count and tolerances unknown.'],assets:[],customPackages:[],mass:null,power:null,endurance:'Unassessed: four EVAs over ten days'};
}
export function loadProject(text:string):Project{
 const p=JSON.parse(text);
 if(p.format!=='lunar-lab'||p.version!==1||!Array.isArray(p.notes)||!Array.isArray(p.modules)||!p.network||!p.baseline||!p.runs||!Array.isArray(p.assets)||!Array.isArray(p.customPackages))throw Error('Not a supported Lunar Lab v1 project.');
 return p;
}
