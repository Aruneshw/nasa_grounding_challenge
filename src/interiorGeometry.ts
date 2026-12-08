import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {buildWrist,buildExterior,type Asset,makeMaterials} from './evaGeometry';
import {buildKnee,buildArm,buildBackpack,buildHelmet,buildTorso,buildBoot,buildGlove,buildSuit} from './detailGeometry';
import {inspectionFor,type Inspection} from './inspection';
import type {Part} from './model';

function emptyAsset():Asset{
 const root=new T.Group();
 return {root,instances:new Map(),dispose(){root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose());}})}};
}

/** A genuine detail assembly per physical context, not a title-only swap. */
export function buildInspection(parts:Part[],id:string,m:ReturnType<typeof makeMaterials>,generic:boolean):Asset{
 const spec=inspectionFor(parts,id);
 if(spec.wrist)return buildWrist(m,generic);
 if(!spec.part)return emptyAsset(); // user exterior loads separately; no invented interior fallback
 const side=spec.family.startsWith('right')?'right':'left';
 switch(spec.detailKind){
  case 'suit':return buildSuit(m);
  case 'knee':return buildKnee(m,side,id);
  case 'limb':return spec.family.endsWith('-arm')?buildArm(m,side,id):buildKnee(m,side,id);
  case 'backpack':return buildBackpack(m,id);
  case 'helmet':return buildHelmet(m,id);
  case 'torso':return buildTorso(m,id);
  case 'boot':return buildBoot(m,side,id);
  case 'glove':return buildGlove(m,side,id);
  default:return buildGeneric(id,m,spec);
 }
}

/** Fallback for fasteners and unclassified solid parts: stacked layers, never a fake wrist. */
function buildGeneric(id:string,m:ReturnType<typeof makeMaterials>,spec:Inspection):Asset{
 const root=new T.Group(),instances=new Map<string,T.Group>();
 const asset:Asset={root,instances,dispose(){root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();(o.material as T.Material).dispose();}})}};
 function group(key:string,pos:[number,number,number]=[0,0,0],delta:[number,number,number]=[0,0,0]){
  const g=new T.Group();g.userData.id=key;g.position.set(...pos);g.userData.assembled=g.position.clone();g.userData.exploded=g.position.clone().add(new T.Vector3(...delta));g.userData.delta=new T.Vector3(...delta);root.add(g);instances.set(key,g);return g;
 }
 function mesh(g:T.Group,geo:T.BufferGeometry,color:number,pos:[number,number,number]=[0,0,0]){
  const mat=new T.MeshStandardMaterial({color,roughness:.65,metalness:color===0x9ba4ab?.65:0,side:T.DoubleSide});
  const o=new T.Mesh(geo,mat);o.position.set(...pos);o.userData.id=g.userData.id;o.userData.baseColor=mat.color.clone();o.castShadow=true;o.receiveShadow=true;g.add(o);return o;
 }
 function box(g:T.Group,size:[number,number,number],color=0xb9b9ad,pos:[number,number,number]=[0,0,0]){return mesh(g,new RoundedBoxGeometry(...size,3,.012),color,pos);}
 function ring(g:T.Group,r:number,t:number,pos:[number,number,number]=[0,0,0]){return mesh(g,new T.TorusGeometry(r,t,10,64),0x9ba4ab,pos);}
 const main=group(id);
 if(/^bolt-\d+$/.test(id)){
  // Fastener stack: head/washer, mating face, threaded shank.
  for(let i=0;i<3;i++){
   const g=i===0?main:group(`${id}:layer-${i}`,[0,0,0],[0,0,i*.07]);g.userData.id=id;
   if(i===0){mesh(g,new T.CylinderGeometry(.05,.05,.03,32),0x9ba4ab).rotation.x=Math.PI/2;ring(g,.052,.008,[0,0,-.016]);}
   else if(i===1){mesh(g,new T.CylinderGeometry(.03,.03,.012,32),0xb3a685).rotation.x=Math.PI/2;}
   else{mesh(g,new T.CylinderGeometry(.016,.016,.16,24),0x9ba4ab,[0,0,.09]).rotation.x=Math.PI/2;
    for(let j=0;j<6;j++){const r=ring(g,.018,.002,[0,0,.03+j*.022]);r.rotation.x=Math.PI/2;}}
  }
 }else if(spec.mode==='solid component'){
  box(main,[.24,.19,.12],0x9ba4ab);
  mesh(main,new T.CylinderGeometry(.045,.045,.18,24),0x536e84,[0,0,.12]).rotation.x=Math.PI/2;
 }else{
  const colors=[0xc8c5ba,0xc6b58e,0x7f8b86,0x4e6269];
  for(let i=0;i<4;i++){
   const g=i===0?main:group(`${id}:layer-${i}`,[0,0,0]);g.userData.id=id;
   g.userData.assembled=new T.Vector3(0,0,-i*.018);g.userData.exploded=new T.Vector3(i*.055,0,-i*.075);
   box(g,[.28,.33,.016],colors[i]);
   for(const x of [-.1,.1])ring(g,.008,.003,[x,.12,.015]);
  }
 }
 if(!instances.has(id))instances.set(id,main);
 root.updateMatrixWorld(true);return asset;
}
