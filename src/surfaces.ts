import type {Network, Sample} from './physics';
export type Surface={id:string;name:string;parent:string;node?:string;area:number;position:[number,number,number]};
export const surfaces:Surface[]=[
 {id:'visor',name:'Visor exterior',parent:'helmet',node:'surface:visor',area:.065,position:[0,1.81,.23]},
 {id:'helmet-frame',name:'Helmet frame',parent:'helmet',node:'surface:helmet-frame',area:.08,position:[0,1.8,.2]},
 {id:'torso-front',name:'Torso front garment',parent:'torso',node:'surface:torso-front',area:.24,position:[0,1.3,.19]},
 {id:'torso-back',name:'Torso back garment',parent:'torso',node:'surface:torso-back',area:.2,position:[0,1.3,-.16]},
 {id:'pack-back',name:'Backpack rear panel',parent:'backpack',area:.22,position:[0,1.4,-.46]},
 {id:'pack-front',name:'Backpack inboard panel',parent:'backpack',node:'surface:pack-front',area:.18,position:[0,1.4,-.2]},
 {id:'pack-left',name:'Backpack left side',parent:'backpack',node:'surface:pack-left',area:.09,position:[.27,1.4,-.33]},
 {id:'pack-right',name:'Backpack right side',parent:'backpack',area:.09,position:[-.27,1.4,-.33]},
 ...(['left','right'] as const).flatMap((side)=>{
  const x=side==='left'?1:-1;
  return [
   ...['thumb','index','middle','ring','little'].map((finger,i)=>({id:side==='left'&&finger==='index'?'tip':`${side}-${finger}-pad`,name:`${side} ${finger} contact pad`,parent:side==='left'?'glove':'right-glove',node:side==='left'&&finger==='index'?'tip':`surface:${side}-${finger}`,area:.0015,position:[x*(.46+(i-2)*.023),.63,.07] as [number,number,number]})),
   {id:`${side}-palm`,name:`${side} glove palm`,parent:side==='left'?'glove':'right-glove',node:`surface:${side}-palm`,area:.018,position:[x*.46,.79,.07] as [number,number,number]},
   {id:`${side}-cuff-patch`,name:`${side} outer cuff fabric`,parent:side==='left'?'wrist':'right-glove',node:`surface:${side}-cuff`,area:.025,position:[x*.44,.92,0] as [number,number,number]},
   ...['upper-arm','elbow','forearm','thigh','knee','shin'].map((region,i)=>({id:`${side}-${region}`,name:`${side} ${region.replace('-',' ')} garment`,parent:`${side}-${i<3?'arm':'leg'}`,node:`surface:${side}-${region}`,area:i<3?.07:.1,position:[x*(i<3?.4:.17),[1.4,1.22,1.07,.77,.53,.32][i],.08] as [number,number,number]})),
   {id:side==='left'?'heel':'right-heel',name:`${side} boot heel`,parent:`${side}-boot`,node:`surface:${side}-heel`,area:.025,position:[x*.17,.13,-.09] as [number,number,number]},
   {id:`${side}-forefoot`,name:`${side} boot forefoot`,parent:`${side}-boot`,node:`surface:${side}-forefoot`,area:.035,position:[x*.17,.14,.2] as [number,number,number]},
   {id:`${side}-sole`,name:`${side} sole contact`,parent:`${side}-boot`,node:`surface:${side}-sole`,area:.045,position:[x*.17,.04,.1] as [number,number,number]}
  ];
 })
];
export const densityLimit=20e-6; // C/m², fixed symmetric across times and both runs.
export function patchValue(id:string,n:Network,s?:Sample){
 const patch=surfaces.find(p=>p.id===id),node=patch?.node&&n.nodes.find(n=>n.id===patch.node);
 if(!patch||!node||!s||s.q[node.id]===undefined)return null;
 const area=node.area??patch.area;
 return {q:s.q[node.id],area,density:s.q[node.id]/area,v:s.v[node.id],relative:s.v[node.id]-(s.v.lander??0),node:node.id};
}
/** Adds independent outer-garment patch storage without altering the historic 200 pF benchmark.
 * These are additional, illustrative exterior capacitances; not a repartition of that benchmark. */
export function addSurfaceScenario(n:Network){
 for(const patch of surfaces){
  if(!patch.node)continue;
  if(patch.node==='tip'){const tip=n.nodes.find(x=>x.id==='tip')!;tip.area=patch.area;tip.v=0;continue;}
  if(n.nodes.some(x=>x.id===patch.node))continue;
  n.nodes.push({id:patch.node,c:Math.max(.3e-12,patch.area*45e-12),v:0,area:patch.area,evidence:'Designer assumed independent exterior patch: 45 pF/m², minimum 0.3 pF. Not flight data.'});
  n.edges.push({id:`leak:${patch.id}`,a:patch.node,b:patch.parent.includes('glove')?'glove':'torso',kind:'resistor',value:5e15,evidence:'Illustrative very weak outer-garment leakage; independent from mechanical bonding'});
 }
 // Fingertip is insulating until a prescribed, finite tool contact.
 n.edges.find(e=>e.id==='tip-leakage')!.value=1e14;
 n.nodes.push({id:'tool',c:40e-12,v:0,evidence:'Illustrative floating tool, receives opposite prescribed contact charge'},{id:'regolith',c:1,v:0,fixed:0,evidence:'Prescribed environmental charge reservoir'});
 n.edges.push({id:'tool-grip',a:'tip',b:'tool',kind:'switch',value:1e13,open:true,evidence:'Designer finite tool contact; prescribed separation charge at release'},
 {id:'sole-regolith',a:'surface:left-sole',b:'regolith',kind:'switch',value:1e12,open:true,evidence:'Prescribed regolith contact path; not a dust law'});
 n.events.push(
 {id:'sole-contact',t:.5,kind:'contact',target:'sole-regolith',value:1e12,label:'Left sole touches regolith'},
 {id:'sole-separation',t:1.5,kind:'contact',target:'sole-regolith',value:0,label:'Left sole separates'},
 ...['left-sole','left-forefoot','left-heel','right-sole','right-forefoot'].map((id,i)=>({id:`tribo-${id}`,t:1.5,kind:'charge' as const,target:`surface:${id}`,value:-[700,450,300,500,400][i]*1e-9,label:`Prescribed ${id} separation charge; opposite charge to regolith`})),
 {id:'regolith-return',t:1.5,kind:'charge',target:'regolith',value:2350e-9,label:'Opposite separation charge enters fixed regolith reservoir'},
 {id:'grip',t:2.5,kind:'contact',target:'tool-grip',value:1e13,label:'Index pad grips floating tool'},
 {id:'release',t:4,kind:'contact',target:'tool-grip',value:0,label:'Tool release'},
 {id:'finger-charge',t:4,kind:'charge',target:'tip',value:-30e-9,label:'Prescribed index-pad separation charge −30 nC'},
 {id:'tool-return',t:4,kind:'charge',target:'tool',value:30e-9,label:'Tool receives opposite +30 nC'},
 ...['left-thumb','left-middle','left-ring','left-little','left-palm'].map((id,i)=>({id:`grip-${id}`,t:4,kind:'charge' as const,target:`surface:${id}`,value:-(i===4?180:24)*1e-9,label:`Prescribed ${id} contact charge to glove; opposite charge to tool`})),
 {id:'tool-other-return',t:4,kind:'charge',target:'tool',value:276e-9,label:'Opposite charge from remaining glove pads'},
 {id:'visor-photo',t:2,kind:'current',target:'surface:visor',value:180e-9,label:'Prescribed visor photoemission +180 nA; electrons leave to environment'},
 {id:'visor-shadow',t:7,kind:'current',target:'surface:visor',value:0,label:'Visor enters shadow; photoemission off'},
 ...['left-elbow','right-elbow','left-knee','right-knee','left-upper-arm','right-upper-arm'].map(id=>({id:`plasma-${id}`,t:1,kind:'current' as const,target:`surface:${id}`,value:-60e-9,label:`Prescribed plasma electron collection on ${id}: −60 nA`}))
 );
 n.events.find(e=>e.id==='engage')!.t=6;
}
