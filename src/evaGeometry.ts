import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
/** Project-original EVA exterior v2. Metres. No source scan, image plane, or downloaded mesh.
 * Detail and exterior are separate builders. All material maps are local deterministic textiles. */
export type Asset={root:T.Group;instances:Map<string,T.Group>;dispose:()=>void};
type V=[number,number,number];
export function makeMaterials(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const c=canvas.getContext('2d')!;
 const data=c.createImageData(256,256);
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){const i=(y*256+x)*4;const noise=((x*73+y*151+x*y*17)%29)-14;const v=145+noise+(x%4<2?28:-16)+(y%4<2?13:-10);data.data.set([v,v,v,255],i);}c.putImageData(data,0,0);
 const cloth=new T.CanvasTexture(canvas);cloth.wrapS=cloth.wrapT=T.RepeatWrapping;cloth.repeat.set(3,3);
 const mat=(color:number,metalness=0,roughness=.8)=>new T.MeshStandardMaterial({color,metalness,roughness});
 const fabric=mat(0xc8c5ba);fabric.bumpMap=cloth;fabric.bumpScale=.0013;
 const seam=mat(0x9e9b8e),pad=mat(0xa9aaa1),metal=mat(0x9ba4ab,.8,.32),steel=mat(0xd1d5d8,1,.16),rubber=mat(0x343b3b,0,.93),spacer=mat(0xd6ccb0,0,.72),gold=mat(0x8b641b,.86,.23);
 return {fabric,seam,pad,metal,steel,rubber,spacer,gold,cloth};
}
export type Mats=ReturnType<typeof makeMaterials>;
function mesh(g:T.BufferGeometry,m:T.MeshStandardMaterial){const o=new T.Mesh(g,m.clone());o.castShadow=true;o.receiveShadow=true;o.userData.baseColor=o.material.color.clone();o.userData.baseMetal=o.material.metalness;o.userData.baseRough=o.material.roughness;return o;}
export function ellipsoid(parent:T.Object3D,pos:V,size:V,m:T.MeshStandardMaterial,seg=32){const o=mesh(new T.SphereGeometry(1,seg,Math.max(12,seg/2)),m);o.position.set(...pos);o.scale.set(...size);parent.add(o);return o;}
export function box(parent:T.Object3D,pos:V,size:V,m:T.MeshStandardMaterial,r=.01){const o=mesh(new RoundedBoxGeometry(...size,3,r),m);o.position.set(...pos);parent.add(o);return o;}
export function tube(parent:T.Object3D,points:V[],radius:number,m:T.MeshStandardMaterial,segments=36){const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));const o=mesh(new T.TubeGeometry(curve,segments,radius,6,false),m);parent.add(o);return o;}
export function torus(parent:T.Object3D,pos:V,r:number,t:number,m:T.MeshStandardMaterial,axis='y',segments=64){const o=mesh(new T.TorusGeometry(r,t,8,segments),m);if(axis==='y')o.rotation.x=Math.PI/2;if(axis==='x')o.rotation.y=Math.PI/2;o.position.set(...pos);parent.add(o);return o;}
function bolt(parent:T.Object3D,pos:V,m:Mats,axis='z',r=.009){
 const g=new T.Group();g.position.set(...pos);const head=mesh(new T.CylinderGeometry(r,r,r*.65,6),m.metal);head.rotation.x=Math.PI/2;g.add(head);
 const socket=mesh(new T.CylinderGeometry(r*.43,r*.43,r*.7,6),m.rubber);socket.rotation.x=Math.PI/2;socket.position.z=r*.12;g.add(socket);
 torus(g,[0,0,-r*.3],r*1.15,r*.13,m.steel,'z',24);if(axis==='x')g.rotation.y=Math.PI/2;if(axis==='y')g.rotation.x=-Math.PI/2;parent.add(g);return g;
}
/** Non-circular loft: sewn garment profile, bent axis, irregular folds and reinforced ends. */
export function garment(parent:T.Object3D,length:number,radii:number[],depth:number,m:T.MeshStandardMaterial,fold=.007,bend=.0,lod=1){
 const sides=lod===0?24:40,rows=lod===0?32:64,vertices:number[]=[],uvs:number[]=[],indices:number[]=[];
 for(let j=0;j<=rows;j++){
  const t=j/rows,k=t*(radii.length-1),i=Math.min(radii.length-2,Math.floor(k)),r=T.MathUtils.lerp(radii[i],radii[i+1],k-i);
  for(let a=0;a<=sides;a++){
   const theta=a/sides*Math.PI*2;const envelope=Math.sin(Math.PI*t);
   const wrinkle=fold*.4*envelope*(Math.sin(t*42+Math.sin(theta*3)*1.8)+.35*Math.sin(t*83-theta*5));
   const radius=r+wrinkle;vertices.push(Math.cos(theta)*radius+bend*Math.sin(Math.PI*t),length*(t-.5),Math.sin(theta)*radius*depth);
   uvs.push(a/sides,t*2);
   if(j<rows&&a<sides){const q=j*(sides+1)+a;indices.push(q,q+sides+1,q+1,q+1,q+sides+1,q+sides+2);}
  }
 }
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geometry.setIndex(indices);geometry.computeVertexNormals();
 const o=mesh(geometry,m);parent.add(o);return o;
}
function instance(asset:Asset,id:string,pos:V=[0,0,0]){const g=new T.Group();g.position.set(...pos);g.userData.id=id;g.userData.assembled=g.position.clone();g.userData.assembledQuat=g.quaternion.clone();asset.root.add(g);asset.instances.set(id,g);return g;}
function patch(g:T.Object3D,id:string){g.traverse(o=>{if(o instanceof T.Mesh)o.userData.patch=id;});}
function finish(asset:Asset){
 asset.root.traverse(o=>{if(o instanceof T.Mesh){let p:T.Object3D|null=o;while(p&&!p.userData.id)p=p.parent;if(p)o.userData.id=p.userData.id;}});
 return asset;
}
function asset():Asset{const root=new T.Group();return{root,instances:new Map(),dispose:()=>root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose());}})};}
export function outline(parent:T.Object3D,pos:V,rx:number,ry:number,m:T.MeshStandardMaterial,r=.005){
 const points:V[]=[];for(let i=0;i<=64;i++){const a=i/64*Math.PI*2;points.push([pos[0]+Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.75*rx,pos[1]+Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.75*ry,pos[2]]);}tube(parent,points,r,m,64);
}
export function makeGlove(a:Asset,m:Mats,side:'left'|'right',origin:V,scale=1){
 const id=side==='left'?'glove':'right-glove',palm=instance(a,id,origin);palm.scale.setScalar(scale);
 garment(palm,.16,[.045,.069,.075,.065,.045],.58,m.fabric,.003,0,1);
 const palmPad=ellipsoid(palm,[0,-.012,.037],[.059,.065,.012],m.pad);patch(palmPad,`${side}-palm`);palmPad.userData.id=`${side}-palm`;
 outline(palm,[0,-.01,.043],.052,.056,m.seam,.0017);
 for(let i=0;i<4;i++){
  const name=['index','middle','ring','little'][i],id=side==='left'&&i===0?'tip':`${side}-${name}-pad`;
  const length=[.105,.12,.11,.085][i],x=(i-1.5)*.032;
  const finger=new T.Group();finger.position.set(x,-.066,0);palm.add(finger);
  tube(finger,[[0,0,0],[x*.08,-length*.42,.008],[x*.18,-length*.78,.023],[x*.2,-length,.04]],.017,m.fabric,24);
  for(const t of [.32,.63]){const seam=torus(finger,[x*.15,-length*t,.014],.017,.0017,m.seam);seam.rotation.x+=.15;}
  const pad=ellipsoid(finger,[x*.2,-length,.046],[.017,.022,.012],m.rubber,24);patch(pad,id);pad.userData.id=id;
  a.instances.set(id,finger);finger.userData.id=id;
  tube(finger,[[-.012,-.01,.012],[-.012,-length*.6,.03],[-.008,-length*.9,.045]],.0013,m.seam,16);
 }
 const thumb=new T.Group();thumb.position.set(-.057,.02,0);palm.add(thumb);tube(thumb,[[0,0,0],[-.035,-.025,.017],[-.048,-.068,.035]],.023,m.fabric,24);
 const thumbPad=ellipsoid(thumb,[-.05,-.072,.045],[.023,.026,.012],m.pad);patch(thumbPad,`${side}-thumb-pad`);thumb.userData.id=`${side}-thumb-pad`;a.instances.set(thumb.userData.id,thumb);
 for(let i=0;i<3;i++)tube(palm,[[-.054,-.01+i*.025,-.035],[0,-.02+i*.025,-.048],[.054,-.01+i*.025,-.035]],.002,m.seam,20);
 const cuff=instance(a,`${side}-cuff-patch`,[origin[0],origin[1]+.105*scale,origin[2]]);cuff.scale.setScalar(scale);
 garment(cuff,.09,[.064,.075,.081,.078,.077],.92,m.fabric,.003);patch(cuff,`${side}-cuff-patch`);
 for(const y of [-.035,.035])torus(cuff,[0,y,0],.078,.003,m.seam);
 return palm;
}
export function buildExterior(m:Mats,lod=1):Asset{
 const a=asset();
 const torso=instance(a,'torso',[0,1.27,0]);garment(torso,.55,[.2,.225,.22,.245,.285,.22],.68,m.fabric,.008,0,lod);patch(torso,'torso-front');
 // The garment tubes are open-ended; cap them and bridge the waist with a pelvis so the
 // background can never show through the torso-to-leg junction.
 ellipsoid(torso,[0,-.272,0],[.205,.018,.14],m.fabric,32);
 ellipsoid(torso,[0,.272,0],[.22,.018,.15],m.fabric,32);
 const pelvis=new T.Group();pelvis.position.set(0,1.0,0);pelvis.userData.id='torso';a.root.add(pelvis);
 garment(pelvis,.24,[.235,.225,.205,.19],.72,m.fabric,.008,0,lod);
 ellipsoid(pelvis,[0,.11,0],[.23,.028,.16],m.fabric,32);
 ellipsoid(pelvis,[0,-.11,0],[.19,.028,.14],m.fabric,32);
 // Waistband and stitched seam bridge the open garment ends so no background is visible.
 const waist=garment(pelvis,.075,[.242,.246,.24,.232],.76,m.seam,.002,0,lod);waist.position.y=.055;
 for(const y of [.075,-.075])outline(pelvis,[0,y,0],.232,.166,m.seam,.0025);
 for(const sign of [-1,1]){
  ellipsoid(pelvis,[sign*.16,-.02,0],[.13,.12,.13],m.fabric,32);
  tube(pelvis,[[sign*.2,.09,.08],[sign*.225,.02,.1],[sign*.19,-.08,.08]],.003,m.seam,24);
 }
 for(const sign of [-1,1]){
  tube(torso,[[sign*.18,.18,0],[sign*.26,.14,0],[sign*.31,.08,0]],.075,m.fabric,24);
  ellipsoid(torso,[sign*.235,.15,0],[.11,.1,.12],m.fabric,32);
 }
 // Back outer garment is a distinct patch, separate from backpack shell.
 const back=instance(a,'torso-back',[0,1.3,-.14]);box(back,[0,0,0],[.32,.38,.035],m.fabric,.035);patch(back,'torso-back');
 const chest=box(torso,[0,.08,.17],[.255,.19,.035],m.fabric,.018);patch(chest,'torso-front');outline(torso,[0,.08,.192],.117,.083,m.seam,.002);
 for(const x of [-.145,.145]){
  tube(torso,[[x,-.24,.1],[x*.85,-.06,.17],[x,.2,.145]],.004,m.seam);
  const strap=box(torso,[x,.13,.185],[.038,.32,.018],m.spacer,.006);strap.rotation.z=x>0?-.12:.12;
  box(torso,[x,-.04,.2],[.055,.047,.018],m.metal,.004);
 }
 box(torso,[0,-.14,.175],[.34,.065,.025],m.spacer);
 for(const [i,x] of [-.12,0,.12].entries()){
  const housing=new T.Group();housing.position.set(x,-.05,.19);torso.add(housing);
  const cyl=mesh(new T.CylinderGeometry(.032,.036,.035,24),m.metal);cyl.rotation.x=Math.PI/2;housing.add(cyl);
  torus(housing,[0,0,.02],.023,.005,m.rubber,'z');bolt(housing,[0,0,.032],m,'z',.015);
  tube(torso,[[x,-.07,.22],[x+(i===0?-.08:.08),-.18,.25],[x+(i===0?-.11:.11),-.27,.12]],.016,m.spacer);
 }
 const neck=instance(a,'helmet-frame',[0,1.58,0]);for(const y of [0,.018,.036])torus(neck,[0,y,0],.172,.011,m.metal);patch(neck,'helmet-frame');
 const shell=instance(a,'helmet',[0,1.81,0]);ellipsoid(shell,[0,0,0],[.224,.245,.201],m.fabric,48);patch(shell,'helmet-frame');
 // Rounded rectangular, convex face shield, not a sphere.
 const visor=instance(a,'visor',[0,1.81,.17]);const verts:number[]=[],uv:number[]=[],ind:number[]=[];
 for(let j=0;j<=32;j++)for(let i=0;i<=40;i++){const u=i/40*2-1,v=j/32*2-1;const x=.176*u*Math.sqrt(1-.22*v*v),y=.173*v*Math.sqrt(1-.20*u*u),z=.086*Math.sqrt(Math.max(0,1-.62*u*u-.37*v*v));verts.push(x,y,z);uv.push(i/40,j/32);if(j<32&&i<40){const k=j*41+i;ind.push(k,k+1,k+41,k+1,k+42,k+41);}}
 const vg=new T.BufferGeometry();vg.setAttribute('position',new T.Float32BufferAttribute(verts,3));vg.setAttribute('uv',new T.Float32BufferAttribute(uv,2));vg.setIndex(ind);vg.computeVertexNormals();visor.add(mesh(vg,m.gold));patch(visor,'visor');
 const rim=instance(a,'helmet-rim',[0,1.81,.2]);outline(rim,[0,0,0],.187,.181,m.spacer,.012);outline(rim,[0,0,.004],.171,.168,m.rubber,.005);patch(rim,'helmet-frame');
 for(const x of [-.204,.204]){box(shell,[x,0,.08],[.04,.11,.08],m.fabric);bolt(shell,[x,0,.125],m);box(shell,[x,.105,.04],[.05,.045,.08],m.metal);box(shell,[x,.106,.087],[.032,.023,.005],m.spacer);}
 for(const sign of [-1,1]){
  tube(shell,[[sign*.13,.17,.06],[sign*.17,.08,-.12],[sign*.15,-.08,-.15]],.006,m.seam);
  for(let i=0;i<3;i++)bolt(rim,[sign*.166,(i-1)*.1,.006],m,'z',.006);
 }
 const pack=instance(a,'backpack',[0,1.31,-.285]);box(pack,[0,0,0],[.5,.63,.23],m.fabric,.045);
 const rear=instance(a,'pack-back',[0,1.33,-.416]);box(rear,[0,0,0],[.405,.48,.02],m.pad,.014);patch(rear,'pack-back');outline(rear,[0,0,-.012],.196,.232,m.seam,.004);
 const top=box(pack,[0,.31,-.015],[.47,.11,.23],m.fabric,.027);for(const x of [-.185,.185]){
  box(pack,[x,0,-.14],[.038,.52,.023],m.spacer,.005);for(const y of [-.22,.22])box(pack,[x,y,-.16],[.05,.04,.025],m.metal,.005);
  tube(pack,[[x,.32,0],[x,.38,-.03],[x*.65,.38,-.03]],.009,m.metal);
 }
 for(const [side,x] of [['left',.253],['right',-.253]] as const){
  const panel=instance(a,`pack-${side}`,[x,1.31,-.285]);box(panel,[0,0,0],[.012,.43,.15],m.fabric);patch(panel,`pack-${side}`);
  for(const y of [-.2,.12]){const f=box(pack,[x,y,.035],[.035,.07,.1],m.metal);bolt(f,[0,0,.055],m);}
 }
 const inboard=instance(a,'pack-front',[0,1.31,-.16]);box(inboard,[0,0,0],[.37,.42,.015],m.fabric);patch(inboard,'pack-front');
 for(const side of ['left','right'] as const){
  const sign=side==='left'?1:-1;
  const arm=instance(a,`${side}-arm`,[sign*.36,1.25,0]);arm.rotation.z=sign*.19;
  patch(garment(arm,.55,[.077,.09,.102,.115,.135,.125],.94,m.fabric,.009,sign*.012,lod),`${side}-upper-arm`);
  ellipsoid(arm,[0,.272,0],[.08,.012,.075],m.fabric,24);
  ellipsoid(arm,[0,-.272,0],[.07,.012,.065],m.fabric,24);
  // Separate meshes around upper arm, elbow and forearm let patches retain shape under analysis.
  for(const [region,y,len,r] of [['upper-arm',.14,.20,.125],['elbow',-.01,.12,.108],['forearm',-.16,.17,.092]] as const){
   const g=new T.Group();g.position.y=y;arm.add(g);g.userData.id=`${side}-${region}`;g.userData.assembled=g.position.clone();a.instances.set(g.userData.id,g);
   garment(g,len,[r*.94,r,r*.99,r*.93],.96,m.fabric,.006,0,lod);patch(g,g.userData.id);
   tube(g,[[-r*.76,-len/2,r*.62],[-r*.83,0,r*.66],[-r*.76,len/2,r*.62]],.002,m.seam,18);
   if(region==='elbow')for(const yy of [-.04,.04])torus(g,[0,yy,0],.108,.004,m.seam);
  }
  for(const y of [.23,-.23]){const ring=torus(arm,[0,y,0],y>0?.124:.083,.005,m.spacer);patch(ring,`${side}-forearm`);}
  const shoulder=box(arm,[0,.18,.116],[.11,.1,.015],m.fabric);outline(arm,[0,.18,.13],.047,.043,m.seam,.002);
  const leg=instance(a,`${side}-leg`,[sign*.16,.61,0]);patch(garment(leg,.71,[.092,.112,.118,.137,.147,.146],.95,m.fabric,.009,sign*.012,lod),`${side}-thigh`);
  ellipsoid(leg,[0,.352,0],[.095,.014,.09],m.fabric,24);
  ellipsoid(leg,[0,-.352,0],[.09,.014,.085],m.fabric,24);
  for(const [region,y,len,r] of [['thigh',.21,.25,.144],['knee',-.025,.19,.13],['shin',-.23,.23,.108]] as const){
   const g=new T.Group();g.position.y=y;leg.add(g);g.userData.id=`${side}-${region}`;g.userData.assembled=g.position.clone();a.instances.set(g.userData.id,g);garment(g,len,[r*.96,r,r*.96,r*.94],.96,m.fabric,.007,0,lod);patch(g,g.userData.id);
   if(region==='knee'){
    box(g,[0,0,.12],[.18,.135,.025],m.pad,.035);outline(g,[0,0,.136],.081,.057,m.seam,.003);
    for(const yy of [-.065,0,.065])torus(g,[0,yy,0],.132,.005,m.seam);
    for(const xx of [-.128,.128]){const disc=mesh(new T.CylinderGeometry(.032,.032,.012,24),m.spacer);disc.rotation.z=Math.PI/2;disc.position.set(xx,0,0);g.add(disc);}
   }
  }
  const pocket=box(leg,[sign*.07,.19,.12],[.16,.19,.027],m.fabric,.015);outline(leg,[sign*.07,.19,.136],.071,.084,m.seam,.002);box(leg,[sign*.07,.27,.142],[.15,.038,.016],m.spacer,.006);
  const boot=instance(a,`${side}-boot`,[sign*.16,.12,.055]);
  box(boot,[0,.055,-.015],[.207,.2,.245],m.fabric,.055);
  const toe=box(boot,[0,-.005,.105],[.225,.14,.295],m.fabric,.065);patch(toe,`${side}-forefoot`);toe.userData.id=`${side}-forefoot`;a.instances.set(toe.userData.id,boot);
  const heel=box(boot,[0,-.015,-.095],[.209,.115,.12],m.pad,.025);const heelId=side==='left'?'heel':'right-heel';patch(heel,heelId);heel.userData.id=heelId;a.instances.set(heelId,boot);
  const sole=box(boot,[0,-.072,.045],[.235,.039,.39],m.rubber,.024);patch(sole,`${side}-sole`);sole.userData.id=`${side}-sole`;a.instances.set(sole.userData.id,boot);
  for(let z=-.12;z<.24;z+=.035){const tread=box(boot,[0,-.097,z],[.225,.017,.016],m.rubber,.003);patch(tread,`${side}-sole`);}
  for(const y of [.025,.08])box(boot,[0,y,.126],[.21,.021,.022],m.spacer,.006);
  tube(boot,[[-.095,-.015,.18],[-.10,.055,.04],[-.08,.15,-.04]],.003,m.seam);
  const wrist=instance(a,side==='left'?'wrist':'right-wrist',[sign*.416,.969,0]);
  for(const y of [-.013,.013])torus(wrist,[0,y,0],.083,.009,m.metal);
  torus(wrist,[0,-.05,0],.083,.012,m.fabric);
  patch(wrist,side==='left'?'left-cuff-patch':'right-cuff-patch');
  makeGlove(a,m,side,[sign*.435,.79,.015]);
 }
 // Generic bracket on cuff: two separate bolt instances and real visible seating plate.
 const bracket=instance(a,'bolt-seat',[.43,.97,.075]);box(bracket,[0,0,0],[.10,.056,.018],m.metal,.006);
 for(let i=1;i<=2;i++){const id=`bolt-0${i}`,g=instance(a,id,[.43+(i===1?-.027:.027),.97,.09]);bolt(g,[0,0,0],m,'z',.009);}
 return finish(a);
}
function race(a:Asset,m:Mats,id:string,x:number,inner:number,outer:number,depth:number){
 const g=instance(a,id,[x,0,0]);const shape=new T.Shape();shape.absarc(0,0,outer,0,Math.PI*2,false);const hole=new T.Path();hole.absarc(0,0,inner,0,Math.PI*2,true);shape.holes.push(hole);
 const geometry=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSize:.0015,bevelThickness:.0015,bevelSegments:2,curveSegments:80});geometry.translate(0,0,-depth/2);geometry.rotateY(Math.PI/2);
 g.add(mesh(geometry,id==='seal'?m.rubber:m.metal));
 // Machined guide grooves and polished lips make the race read as a seated metal part.
 for(const offset of [-depth*.38,depth*.38])torus(g,[offset,0,0],(inner+outer)/2,.0013,id==='seal'?m.rubber:m.steel,'x');
 for(const r of [inner+.004,outer-.004])torus(g,[0,0,0],r,.0009,id==='seal'?m.rubber:m.steel,'x');
 if(id==='outer'){
  for(let i=0;i<12;i++){const angle=i/12*Math.PI*2;const y=Math.cos(angle)*(outer-.009),z=Math.sin(angle)*(outer-.009);const socket=mesh(new T.CylinderGeometry(.0032,.0032,.002,16),m.rubber);socket.rotation.z=Math.PI/2;socket.position.set(depth*.55,y,z);g.add(socket);}
  // Bolt flange and index marks are separate visible features, not a scaled race.
  for(let i=0;i<6;i++){const angle=i/6*Math.PI*2;const y=Math.cos(angle)*(outer+.011),z=Math.sin(angle)*(outer+.011);const b=mesh(new T.CylinderGeometry(.0035,.0035,.004,6),m.steel);b.rotation.z=Math.PI/2;b.position.set(0,y,z);g.add(b);}
  for(let i=0;i<4;i++){const angle=i/4*Math.PI*2;const y=Math.cos(angle)*(outer+.004),z=Math.sin(angle)*(outer+.004);const mark=mesh(new T.BoxGeometry(depth*.5,.002,.003),m.rubber);mark.position.set(0,y,z);mark.rotation.x=angle;g.add(mark);}
 }
 if(id==='inner')for(let i=0;i<8;i++){const angle=i/8*Math.PI*2;const y=Math.cos(angle)*(inner-.004),z=Math.sin(angle)*(inner-.004);const b=mesh(new T.CylinderGeometry(.0028,.0028,.003,6),m.steel);b.rotation.z=Math.PI/2;b.position.set(0,y,z);g.add(b);}
 return g;
}
export function buildWrist(m:Mats,generic=false):Asset{
 const a=asset();
 const palm=makeGlove(a,m,'left',[-.21,-.025,0],1.16);
 // Rotate all glove-created instance roots together, from wrist-axis Y to X.
 const gloveRoot=new T.Group();for(const obj of [...a.root.children]){a.root.remove(obj);gloveRoot.add(obj);obj.position.sub(new T.Vector3(-.21,.13,0));}gloveRoot.rotation.z=-Math.PI/2;gloveRoot.position.set(-.04,0,0);a.root.add(gloveRoot);
 const cuff=instance(a,'cuff',[-.025,0,0]);const sleeve=new T.Group();sleeve.rotation.z=-Math.PI/2;cuff.add(sleeve);garment(sleeve,.12,[.082,.093,.098,.097,.095],1,m.fabric,.003,0,1);
 for(const x of [-.07,.025])torus(cuff,[x,0,0],.096,.003,m.seam,'x');
 race(a,m,'inner',.09,.075,.096,.027);
 race(a,m,'outer',.30,.099,.128,.035);
 race(a,m,'seal',.43,.103,.125,.015);
 for(let i=0;i<12;i++){
  const angle=(i-1)*Math.PI/6, y=Math.cos(angle)*.103,z=Math.sin(angle)*.103;
  const id=`ball-${String(i+1).padStart(2,'0')}`,g=instance(a,id,[.195,y,z]);g.add(mesh(new T.SphereGeometry(.012,32,20),m.steel));
  const s=instance(a,`spacer-${String(i+1).padStart(2,'0')}`,[.195,Math.cos(angle+.26)*.103,Math.sin(angle+.26)*.103]);const b=box(s,[0,0,0],[.02,.025,.018],m.spacer,.004);s.rotation.x=angle+.26;
 }
 if(generic){
  const seat=instance(a,'bolt-seat',[.30,.045,.116]);box(seat,[0,0,0],[.09,.055,.016],m.metal,.006);
  for(let i=1;i<=2;i++){const g=instance(a,`bolt-0${i}`,[.30+(i===1?-.027:.027),.045,.13]);bolt(g,[0,0,0],m,'z',.009);}
 }
 for(const g of a.root.children)if(g.userData.id){
  const id=g.userData.id,rest=g.position.clone();
  const assembledX=id==='outer'?.065:id==='seal'?.09:id.startsWith('ball')||id.startsWith('spacer')?.05:id==='inner'?.035:rest.x;
  // Immutable seated and exploded endpoints; the slider only interpolates between them.
  g.userData.assembled=new T.Vector3(assembledX,rest.y,rest.z);
  g.userData.exploded=rest.clone();
  g.userData.explodeFactor=id==='outer'?1:id==='seal'?1.5:id.startsWith('ball')||id.startsWith('spacer')?.5:id==='inner'?.1:0;
  g.userData.rest=rest.clone();
 }
 return finish(a);
}
