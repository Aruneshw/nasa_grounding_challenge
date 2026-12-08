import {illustrative,type Circuit,type Scenario,type Project,type Component,type Terminal,type Kind} from './schema';
export const contextURL='https://www.nasa.gov/directorates/stmd/prizes-challenges-crowdsourcing-program/center-of-excellence-for-collaborative-innovation-coeci/lunar-grounding-challenge/';
export function component(id:string,kind:Kind,a:string,b:string,value:number,open=false):Component{return {id,kind,a,b,value,open,evidence:{...illustrative}};}
export function presets():Circuit[]{
 const node=(id:string,name:string,c:number,initial:number,x:number,y:number,regions:string[]):Terminal=>({id,name,c,initial,x,y,regions,material:id==='patch'?'Insulating shell represented by one lumped equipotential patch; no implicit frame bond':'Assumed accessible conductor; contact conductivity must be verified',evidence:{...illustrative}});
 const nodes=[
  node('glove','Left glove / fingertip',50e-12,-2.5e-6,70,70,['glove','tip']),
  node('frame','Suit frame / backpack',150e-12,-7.5e-6,70,220,['torso','backpack']),
  node('bus','Collection bus',20e-12,0,310,150,[]),
  node('lander','Lander / handle',2e-9,0,540,220,['lab-handle','lab-lander']),
  node('leftboot','Left sole',40e-12,-2e-6,70,380,['left-sole','left-boot']),
  node('rightboot','Right sole',40e-12,-2e-6,310,380,['right-sole','right-boot']),
  node('patch','Isolated right shell',30e-12,-1.5e-6,540,380,['right-knee','right-forearm']),
  node('leftjoint','Isolated left knee',30e-12,-1.5e-6,700,380,['left-knee','left-elbow']),
  node('rightglove','Isolated right glove',50e-12,-2.5e-6,880,380,['right-glove'])
 ];
 const common=[
  component('touch','contact','glove','lander',1e8,true),
  component('equalizer','resistor','bus','lander',1e9,true),
  component('tether','tether','frame','lander',1e8,true),
  component('bond-glove','bond','glove','bus',1e7,true),
  component('bond-frame','bond','frame','bus',1e7,true),
  component('walk','current','lander','leftboot',0)
 ];
 const descriptions=[
  'No mitigation: normal glove contact only. Boots and isolated shell retain charge.',
  'Frame-to-lander tether only. No implied path from insulating patches or glove to frame.',
  'Accessible glove and frame bonded to bus. Dedicated finite resistor equalizes bus and floating lander before normal touch.',
  'Bus plus storage capacitor: terminal a=bus, b=lander. Storage exists during collection (0–2 s); equalizer closes at 2 s, normal touch at 5 s, disconnect at 6 s. Capacitor leakage is explicitly 1 TΩ in parallel. Residual energy = ½C(Vbus−Vlander)². Charge redistributes to lander; it is not destroyed.',
  'User-selected two-stage equalization: initial 10 GΩ, then 1 GΩ at 3 s. No presumed performance advantage.'
 ];
 return ['A · No mitigation','B · Frame tether','C · Bus + resistor','D · Bus + capacitor + resistor','E · Two-stage equalization'].map((name,i)=>{
  const components=structuredClone(common);
  if(i>=2){components.find(b=>b.id==='bond-glove')!.open=false;components.find(b=>b.id==='bond-frame')!.open=false;}
  if(i===3){components.push(component('storage','capacitor','bus','lander',1e-9),component('cap-leak','leakage','bus','lander',1e12));}
  return {version:1,id:`design-${'abcde'[i]}`,name,explanation:descriptions[i],nodes:structuredClone(nodes),components};
 });
}
export function scenario():Scenario{return {version:1,id:'approach',name:'Walking → approach → first contact',end:8,dt:.02,touch:5,threshold:1000,thresholdBy:'Team illustrative comparison criterion; not a safety threshold',initialMode:'charge',chargeScale:1,capacitanceScale:1,evidence:{...illustrative},events:[
 {id:'walking',t:.2,kind:'current',target:'walk',value:-1e-9,label:'Walking: modeled charge transfer from lander reservoir node to left sole'},
 {id:'walking-stop',t:1,kind:'current',target:'walk',value:0,label:'Stop charging'},
 {id:'approach',t:1.5,kind:'capacitance',target:'glove',value:60e-12,label:'Approach: prescribed self-capacitance step, not calibrated C(d)'},
 {id:'connect',t:2,kind:'marker',target:'',value:0,label:'Connect intended first-contact element'},
 {id:'touch-event',t:5,kind:'resistance',target:'touch',value:1e8,label:'Normal glove / handle touch'},
 {id:'disconnect',t:6,kind:'resistance',target:'touch',value:0,label:'Disconnect normal touch'},
 {id:'repeat',t:6.5,kind:'current',target:'walk',value:-1e-9,label:'Repeated walking charge transfer'},
 {id:'repeat-stop',t:7.5,kind:'current',target:'walk',value:0,label:'Stop repeated charging'}
 ]};}
/** Preset-specific switch operation is recorded in the exact run schedule. UI scenarios remain editable. */
export function schedule(c:Circuit,s:Scenario):Scenario{
 const copy=structuredClone(s),connect=copy.events.find(e=>e.id==='connect')?.t??2;
 if(c.id==='design-b')copy.events.push({id:'preset-tether',t:connect,kind:'resistance',target:'tether',value:1e8,label:'Close finite tether'});
 if(['design-c','design-d','design-e'].includes(c.id))copy.events.push({id:'preset-equalizer',t:connect,kind:'resistance',target:'equalizer',value:c.id==='design-e'?1e10:c.components.find(b=>b.id==='equalizer')!.value,label:'Close dedicated equalizer'});
 if(c.id==='design-e')copy.events.push({id:'preset-second',t:3,kind:'resistance',target:'equalizer',value:1e9,label:'Second equalization stage'});
 return copy;
}
export function initialProject():Project{return {version:1,name:'Lunar ESD concepts',circuits:presets(),scenarios:[scenario()],runs:[],templates:[]};}
