import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
 buildExterior,makeGlove,ellipsoid,box,tube,torus,garment,outline,
 type Asset,type Mats
} from './evaGeometry';

type V=[number,number,number];
type Side='left'|'right';

function newAsset():Asset{
 const root=new T.Group();
 return {root,instances:new Map(),dispose(){root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose());}})}};
}
function part(a:Asset,id:string,pos:V=[0,0,0],delta:V=[0,0,0],parent:T.Object3D=a.root){
 const g=new T.Group();g.position.set(...pos);g.userData.id=id;
 // Immutable endpoints: assembled is the seated pose, exploded is assembled plus a local direction.
 g.userData.assembled=g.position.clone();
 g.userData.exploded=g.position.clone().add(new T.Vector3(...delta));
 g.userData.delta=new T.Vector3(...delta);
 parent.add(g);a.instances.set(id,g);return g;
}
function patch(g:T.Object3D,id:string){g.traverse(o=>{if(o instanceof T.Mesh)o.userData.patch=id;});}
function finish(a:Asset){
 a.root.traverse(o=>{if(o instanceof T.Mesh){let p:T.Object3D|null=o;while(p&&!p.userData.id)p=p.parent;if(p)o.userData.id=p.userData.id;}});
 a.root.updateMatrixWorld(true);return a;
}
function layer(g:T.Object3D,geo:T.BufferGeometry,m:T.MeshStandardMaterial){
 const o=new T.Mesh(geo,m.clone());o.material.side=T.DoubleSide;o.castShadow=true;o.receiveShadow=true;g.add(o);return o;
}
function mat(m:T.MeshStandardMaterial,color:number){const c=m.clone();c.color.setHex(color);c.side=T.DoubleSide;return c;}
function seamRing(g:T.Object3D,y:number,r:number,m:T.MeshStandardMaterial){return torus(g,[0,y,0],r,.0035,m);}
function stitch(g:T.Object3D,points:V[],m:T.MeshStandardMaterial){return tube(g,points,.0018,m,24);}

/** Dedicated knee/leg inspection: thigh and shin remain adjacent around the selected knee. */
export function buildKnee(m:Mats,side:Side,selected:string):Asset{
 const a=newAsset();const sign=side==='left'?1:-1;
 const fabric=m.fabric.clone();fabric.side=T.DoubleSide;
 const insulation=mat(m.pad,0xc6b58e);
 const bladder=mat(m.spacer,0x7f8b86);
 const liner=mat(m.fabric,0x4e6269);

 const thigh=part(a,`${side}-thigh`,[0,.18,0],[0,.26,.03]);
 garment(thigh,.34,[.13,.142,.148,.145,.135],.95,fabric,.008,0,1);
 garment(thigh,.335,[.118,.13,.136,.133,.123],.94,liner,.004,0,1);
 for(const y of [-.12,0,.12])seamRing(thigh,y,.146,m.seam);
 for(const x of [-1,1])stitch(thigh,[[x*.12,-.15,.07],[x*.145,0,.1],[x*.12,.15,.07]],m.seam);
 outline(thigh,[0,-.15,0],.128,.096,m.seam,.0022);

 const knee=part(a,`${side}-knee`,[0,0,0],[0,0,.2]);
 garment(knee,.23,[.142,.148,.145,.138],.96,fabric,.006,0,1);
 garment(knee,.226,[.132,.138,.135,.128],.94,insulation,.004,0,1);
 garment(knee,.221,[.122,.128,.125,.118],.92,bladder,.004,0,1);
 garment(knee,.216,[.112,.118,.115,.108],.9,liner,.003,0,1);
 for(const y of [-.082,0,.082])seamRing(knee,y,.147,m.seam);
 for(const x of [-1,1]){
  const disc=layer(knee,new T.CylinderGeometry(.036,.036,.018,32),m.metal);
  disc.rotation.z=Math.PI/2;disc.position.set(x*.143,0,0);
  const ring=layer(knee,new T.TorusGeometry(.036,.0035,8,40),m.steel);
  ring.rotation.y=Math.PI/2;ring.position.set(x*.152,0,0);
 }
 const pad=box(knee,[0,0,.126],[.19,.15,.03],m.pad,.03);pad.userData.id=`${side}-knee`;
 outline(knee,[0,0,.143],.083,.062,m.seam,.0028);
 for(const y of [-.045,.045])stitch(knee,[[-.09,y,.142],[0,y+.018,.15],[.09,y,.142]],m.seam);
 for(const x of [-1,1])stitch(knee,[[x*.12,-.1,.06],[x*.148,0,.09],[x*.12,.1,.06]],m.seam);

 const shin=part(a,`${side}-shin`,[0,-.18,0],[0,-.26,.03]);
 garment(shin,.32,[.105,.118,.12,.112,.1],.94,fabric,.007,0,1);
 garment(shin,.315,[.094,.107,.109,.101,.089],.93,liner,.004,0,1);
 for(const y of [-.12,0,.12])seamRing(shin,y,.118,m.seam);
 for(const x of [-1,1])stitch(shin,[[x*.09,-.14,.06],[x*.112,0,.09],[x*.09,.14,.06]],m.seam);

 const hip=part(a,`${side}-hip`,[0,.35,0],[0,.08,0]);
 const hipRing=layer(hip,new T.TorusGeometry(.09,.014,10,48),m.metal);hipRing.rotation.x=Math.PI/2;
 layer(hip,new T.SphereGeometry(.085,28,18),m.pad);

 a.root.userData.id=`${side}-leg`;a.instances.set(`${side}-leg`,a.root);
 return finish(a);
}

/** Arm equivalent of the knee context: shoulder, upper arm, elbow and forearm stay together. */
export function buildArm(m:Mats,side:Side,selected:string):Asset{
 const a=newAsset();
 const fabric=m.fabric.clone();fabric.side=T.DoubleSide;
 const liner=mat(m.fabric,0x4e6269);
 const upper=part(a,`${side}-upper-arm`,[0,.18,0],[0,.24,.03]);
 garment(upper,.34,[.088,.102,.112,.115,.108],.95,fabric,.007,0,1);
 garment(upper,.335,[.078,.092,.102,.105,.098],.94,liner,.004,0,1);
 for(const y of [-.12,0,.12])seamRing(upper,y,.114,m.seam);
 const elbow=part(a,`${side}-elbow`,[0,0,0],[0,0,.18]);
 garment(elbow,.2,[.11,.115,.112,.106],.94,fabric,.006,0,1);
 garment(elbow,.196,[.1,.105,.102,.096],.93,liner,.004,0,1);
 for(const y of [-.06,.06])seamRing(elbow,y,.114,m.seam);
 for(const x of [-1,1]){const disc=layer(elbow,new T.CylinderGeometry(.03,.03,.014,28),m.metal);disc.rotation.z=Math.PI/2;disc.position.set(x*.112,0,0);}
 const forearm=part(a,`${side}-forearm`,[0,-.18,0],[0,-.24,.03]);
 garment(forearm,.33,[.082,.094,.098,.09,.078],.94,fabric,.006,0,1);
 garment(forearm,.325,[.072,.084,.088,.08,.068],.93,liner,.004,0,1);
 for(const y of [-.12,0,.12])seamRing(forearm,y,.096,m.seam);
 const shoulder=part(a,`${side}-shoulder`,[0,.35,0],[0,.08,0]);
 const ring=layer(shoulder,new T.TorusGeometry(.085,.014,10,48),m.metal);ring.rotation.x=Math.PI/2;
 layer(shoulder,new T.SphereGeometry(.078,28,18),m.pad);
 a.root.userData.id=`${side}-arm`;a.instances.set(`${side}-arm`,a.root);
 return finish(a);
}

/** Backpack shell with a real cavity, an open access cover and separately seated modules. */
export function buildBackpack(m:Mats,selected:string):Asset{
 const a=newAsset();
 const W=.5,H=.63,D=.23,t=.022;
 const shell=part(a,'backpack',[0,0,0]);
 const inner=mat(m.pad,0x46535a);
 const dark=mat(m.fabric,0x354249);
 // Inboard wall and top/bottom shell members; the rear is an open frame for inspection.
 box(shell,[0,0,D/2],[W,H,t],m.fabric,.018);
 box(shell,[0,H/2,0],[W,t,D],m.fabric,.016);
 box(shell,[0,-H/2,0],[W,t,D],m.fabric,.016);
 box(shell,[0,0,D/2-.028],[W-.05,H-.05,.012],inner,.01);
 for(const y of [-H/2,H/2])box(shell,[0,y,-D/2+.02],[W,t,.03],m.metal,.008);
 for(const x of [-W/2,W/2])box(shell,[x,0,-D/2+.02],[t,H,.03],m.metal,.008);
 for(const x of [-.18,.18])box(shell,[x,0,-.08],[.028,H-.08,.028],m.metal,.006);
 for(const y of [-.22,.22])box(shell,[0,y,-.08],[W-.08,.026,.026],m.metal,.006);
 const cover=part(a,'pack-back',[.39,-.01,-.14],[.16,0,-.12]);
 const c=box(cover,[0,0,0],[.43,.56,.026],m.pad,.014);patch(c,'pack-back');
 outline(cover,[0,0,-.017],.205,.268,m.seam,.0035);
 for(const [x,y] of [[-.17,-.22],[.17,-.22],[-.17,.22],[.17,.22]]){const latch=layer(cover,new T.CylinderGeometry(.014,.014,.01,20),m.metal);latch.rotation.x=Math.PI/2;latch.position.set(x,y,-.018);}
 const hinge=layer(cover,new T.CylinderGeometry(.012,.012,.16,18),m.metal);hinge.rotation.z=Math.PI/2;hinge.position.set(-.215,0,-.018);

 const front=part(a,'pack-front',[0,0,D/2-.045],[0,0,.2]);
 box(front,[0,0,0],[W-.06,H-.06,.014],m.fabric,.01);
 for(const y of [-.18,0,.18])box(front,[0,y,.012],[W-.1,.02,.016],m.metal,.004);
 for(const x of [-.16,.16])for(const y of [-.18,.18]){const b=layer(front,new T.CylinderGeometry(.011,.011,.006,16),m.steel);b.rotation.x=Math.PI/2;b.position.set(x,y,.014);}

 for(const [id,x,sign] of [['pack-left',W/2,1],['pack-right',-W/2,-1]] as const){
  const g=part(a,id,[x,0,0],[sign*.19,0,0]);
  box(g,[0,0,0],[t,H,D],m.fabric,.014);
  box(g,[-sign*.014,0,0],[.012,H-.06,D-.06],inner,.008);
  for(const y of [-.2,.12]){const f=box(g,[sign*.012,y,.035],[.03,.07,.1],m.metal,.006);const b=layer(g,new T.CylinderGeometry(.009,.009,.008,16),m.steel);b.rotation.z=Math.PI/2;b.position.set(sign*.03,y,.07);}
 }

 const frame=part(a,'pack-frame',[0,0,-.08],[0,0,-.16]);
 for(const x of [-.19,.19])box(frame,[x,0,0],[.035,H-.06,.035],m.metal,.007);
 for(const y of [-.22,.22])box(frame,[0,y,0],[W-.08,.03,.03],m.metal,.006);
 for(const x of [-.16,.16]){const b=layer(frame,new T.CylinderGeometry(.012,.012,.012,18),m.steel);b.rotation.z=Math.PI/2;b.position.set(x,0,.02);}

 const oxygen=part(a,'pack-oxygen',[-.12,.02,.01],[-.24,0,.12]);
 layer(oxygen,new T.CapsuleGeometry(.075,.3,8,28),m.metal).rotation.z=Math.PI/2;
 for(const x of [-.08,.08])torus(oxygen,[x,0,0],.079,.006,m.steel,'x');
 const valve=layer(oxygen,new T.CylinderGeometry(.022,.026,.05,20),m.steel);valve.rotation.z=Math.PI/2;valve.position.set(.2,0,0);
 layer(oxygen,new T.TorusGeometry(.03,.006,8,28),m.rubber).rotation.y=Math.PI/2;

 const fan=part(a,'pack-fan',[.12,.18,.02],[.23,.04,.11]);
 box(fan,[0,0,0],[.19,.19,.11],m.metal,.012);
 const fanRing=layer(fan,new T.TorusGeometry(.064,.009,10,48),m.steel);fanRing.rotation.x=Math.PI/2;fanRing.position.set(0,0,-.06);
 for(const [x,y] of [[-.075,-.075],[.075,-.075],[-.075,.075],[.075,.075]]){const b=layer(fan,new T.CylinderGeometry(.008,.008,.01,16),m.steel);b.rotation.x=Math.PI/2;b.position.set(x,y,-.058);}
 const imp=part(a,'pack-impeller',[0,0,-.02],[0,0,.16],fan);
 const hub=layer(imp,new T.CylinderGeometry(.028,.028,.04,28),m.steel);hub.rotation.x=Math.PI/2;
 for(let i=0;i<10;i++){const angle=i*Math.PI/5;const blade=box(imp,[Math.cos(angle)*.055,Math.sin(angle)*.055,0],[.024,.11,.008],m.metal,.003);blade.rotation.z=angle-.7;}
 layer(imp,new T.SphereGeometry(.018,20,14),m.steel).position.z=-.025;

 const cooling=part(a,'pack-cooling',[.12,-.06,.02],[.23,-.04,.11]);
 box(cooling,[0,0,0],[.19,.17,.11],mat(m.metal,0x536e84),.012);
 for(let i=0;i<7;i++)box(cooling,[0,-.06+i*.02,.06],[.16,.007,.02],m.steel,.002);
 for(const x of [-.07,.07]){const pipe=layer(cooling,new T.CylinderGeometry(.009,.009,.12,16),m.rubber);pipe.rotation.x=Math.PI/2;pipe.position.set(x,.07,.02);}

 const electrical=part(a,'pack-electrical',[.1,-.24,.02],[.23,-.07,.11]);
 box(electrical,[0,0,0],[.2,.12,.1],mat(m.metal,0x647b5f),.01);
 for(const x of [-.06,0,.06]){const p=layer(electrical,new T.CylinderGeometry(.012,.012,.014,18),m.steel);p.rotation.x=Math.PI/2;p.position.set(x,.035,-.055);}
 box(electrical,[0,-.03,-.055],[.16,.012,.01],m.rubber,.003);

 a.root.userData.id='backpack';
 return finish(a);
}

/** Helmet shell with liner, visor and neck interface. */
export function buildHelmet(m:Mats,selected:string):Asset{
 const a=newAsset();
 const shell=part(a,'helmet',[0,0,0]);
 const outer=layer(shell,new T.SphereGeometry(.225,48,28),m.fabric);outer.scale.set(1,1.09,.9);
 const liner=part(a,'helmet-liner',[0,0,0],[0,0,.02]);
 const inner=layer(liner,new T.SphereGeometry(.207,40,24),mat(m.fabric,0x686d69));inner.scale.set(1,1.07,.88);
 const visor=part(a,'visor',[0,.02,.155],[0,0,.12]);
 const verts:number[]=[],uv:number[]=[],ind:number[]=[];
 for(let j=0;j<=32;j++)for(let i=0;i<=40;i++){const u=i/40*2-1,v=j/32*2-1;const x=.176*u*Math.sqrt(1-.22*v*v),y=.173*v*Math.sqrt(1-.2*u*u),z=.086*Math.sqrt(Math.max(0,1-.62*u*u-.37*v*v));verts.push(x,y,z);uv.push(i/40,j/32);if(j<32&&i<40){const k=j*41+i;ind.push(k,k+1,k+41,k+1,k+42,k+41);}}
 const vg=new T.BufferGeometry();vg.setAttribute('position',new T.Float32BufferAttribute(verts,3));vg.setAttribute('uv',new T.Float32BufferAttribute(uv,2));vg.setIndex(ind);vg.computeVertexNormals();
 layer(visor,vg,m.gold);
 const rim=part(a,'helmet-frame',[0,0,0]);
 for(const y of [-.2,-.18,-.16]){const r=layer(rim,new T.TorusGeometry(.174,.011,10,64),m.metal);r.rotation.x=Math.PI/2;r.position.y=y;}
 const neck=part(a,'neck-interface',[0,-.22,0],[0,-.08,0]);
 const nr=layer(neck,new T.TorusGeometry(.17,.018,12,64),m.rubber);nr.rotation.x=Math.PI/2;
 layer(neck,new T.CylinderGeometry(.168,.168,.03,48,1,true),m.metal).position.y=-.015;
 for(const sign of [-1,1]){const b=layer(rim,new T.CylinderGeometry(.009,.009,.014,18),m.steel);b.rotation.x=Math.PI/2;b.position.set(sign*.166,0,.02);}
 a.root.userData.id='helmet';return finish(a);
}

/** Torso shell with the same waist bridge used by the full suit, plus chest fittings. */
export function buildTorso(m:Mats,selected:string):Asset{
 const a=newAsset();
 const torso=part(a,'torso',[0,0,0]);
 garment(torso,.55,[.2,.225,.22,.245,.285,.22],.68,m.fabric,.008,0,1);
 garment(torso,.545,[.185,.21,.205,.23,.27,.205],.66,mat(m.fabric,0x4e6269),.004,0,1);
 ellipsoid(torso,[0,-.272,0],[.205,.018,.14],m.fabric,32);
 ellipsoid(torso,[0,.272,0],[.22,.018,.15],m.fabric,32);
 // Nested waist bridge: same physical torso ID, but it must not replace the root torso instance.
 const pelvis=new T.Group();pelvis.position.set(0,-.27,0);pelvis.userData.id='torso';torso.add(pelvis);
 garment(pelvis,.24,[.235,.225,.205,.19],.72,m.fabric,.008,0,1);
 const waist=garment(pelvis,.075,[.242,.246,.24,.232],.76,m.seam,.002,0,1);waist.position.y=.055;
 for(const y of [.075,-.075])outline(pelvis,[0,y,0],.232,.166,m.seam,.0025);
 const front=part(a,'torso-front',[0,.08,.16],[0,0,.16]);
 box(front,[0,0,0],[.255,.19,.035],m.fabric,.018);
 outline(front,[0,0,.02],.117,.083,m.seam,.002);
 for(const x of [-.145,.145]){box(front,[x,.02,.02],[.038,.32,.018],m.spacer,.006);}
 const back=part(a,'torso-back',[0,.03,-.14],[0,0,-.18]);
 box(back,[0,0,0],[.32,.38,.035],m.fabric,.035);outline(back,[0,0,-.02],.14,.18,m.seam,.003);
 const fitting=part(a,'chest-fitting',[.22,0,.1],[.14,0,.1]);
 box(fitting,[0,0,0],[.08,.09,.06],m.metal,.012);
 const attach=part(a,'chest-attachment',[-.2,0,.1],[-.14,0,.1]);
 const ring=layer(attach,new T.TorusGeometry(.04,.01,10,40),m.steel);ring.rotation.x=Math.PI/2;
 for(const x of [-.12,0,.12]){const housing=layer(torso,new T.CylinderGeometry(.032,.036,.035,24),m.metal);housing.rotation.x=Math.PI/2;housing.position.set(x,-.05,.19);}
 a.root.userData.id='torso';return finish(a);
}

/** Boot layers and tread with separate sole, forefoot and heel instances. */
export function buildBoot(m:Mats,side:Side,selected:string):Asset{
 const a=newAsset();
 const boot=part(a,`${side}-boot`,[0,0,0]);
 const upper=layer(boot,new T.CylinderGeometry(.1,.115,.22,40,1,true,0,Math.PI*1.5),m.fabric);upper.position.set(0,.1,-.05);upper.scale.z=1.2;
 box(boot,[0,.055,-.015],[.207,.2,.245],m.fabric,.055);
 const sole=part(a,`${side}-sole`,[0,-.072,.045],[0,-.12,0]);
 box(sole,[0,0,0],[.235,.039,.39],m.rubber,.024);
 for(let z=-.12;z<.24;z+=.035)box(sole,[0,-.025,z],[.225,.017,.016],m.rubber,.003);
 const fore=part(a,`${side}-forefoot`,[0,-.005,.105],[0,0,.14]);
 box(fore,[0,0,0],[.225,.14,.295],m.fabric,.065);
 for(const y of [.025,.08])box(fore,[0,y,.021],[.21,.021,.022],m.spacer,.006);
 const heelId=side==='left'?'heel':'right-heel';
 const heel=part(a,heelId,[0,-.015,-.095],[0,0,-.14]);
 box(heel,[0,0,0],[.209,.115,.12],m.pad,.025);
 tube(heel,[[-.095,0,.085],[-.10,.07,-.055],[-.08,.15,-.14]],.003,m.seam);
 a.root.userData.id=`${side}-boot`;return finish(a);
}

/** Glove detail uses the same physical glove builder as the full suit. */
export function buildGlove(m:Mats,side:Side,selected:string):Asset{
 const a=newAsset();
 makeGlove(a,m,side,[0,0,0]);
 const glove=a.instances.get(side==='left'?'glove':'right-glove');
 if(glove)a.instances.set(`${side}-glove`,glove);
 a.root.traverse(o=>{if(o.userData.id&&!a.instances.has(o.userData.id))a.instances.set(o.userData.id,o as T.Group);});
 return finish(a);
}

export function buildSuit(m:Mats):Asset{return buildExterior(m,1);}
