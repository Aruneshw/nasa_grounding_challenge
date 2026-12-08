import {useEffect,useLayoutEffect,useRef,useState,forwardRef,useImperativeHandle} from 'react';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import type {Part,Project} from './model';
import type {Sample} from './physics';
import {buildExterior,buildWrist,makeMaterials,type Asset} from './evaGeometry';
import {surfaces,patchValue,densityLimit} from './surfaces';
import {buildInspection} from './interiorGeometry';
import {inspectionFor} from './inspection';
export type ViewHandle={frame:()=>void;reset:()=>void;image:()=>string|undefined;locate:()=>void;project:(id:string)=>{x:number;y:number}|null};
type Props={parts:Part[];project:Project;selected:string;explode:boolean;explodeAmount?:number;viewMode?:'assembly'|'charge';section:boolean;sectionOffset?:number;sectionFlip?:boolean;transparent:boolean;isolated:boolean;hidden:string[];ortho:boolean;quality:number;pixelRatio:number;textureSize:number;cpu:boolean;overlay:string;sample?:Sample;pin:boolean;measure:boolean;onSelect:(id:string,point?:[number,number,number])=>void;onPin:(id:string,point:[number,number,number])=>void;onStatus:(s:string)=>void;onMeasure:(s:string)=>void};
export const Viewport=forwardRef<ViewHandle,Props>((props,ref)=>{
 const host=useRef<HTMLDivElement>(null),left=useRef<HTMLDivElement>(null),right=useRef<HTMLDivElement>(null),label=useRef<HTMLDivElement>(null),leader=useRef<SVGPathElement>(null),anchor=useRef<SVGCircleElement>(null),engine=useRef<any>(null),latest=useRef(props);latest.current=props;
 const [failure,setFailure]=useState(''),[picks,setPicks]=useState<string[]>([]),[inspection,setInspection]=useState(false);
 const charge=props.viewMode==='charge';
 const resolved=inspectionFor(props.parts,props.selected);
 const exploded=!!props.explode&&(props.explodeAmount??0)>0;
 const inspectionMode=props.section?'section':exploded?'exploded':'assembled';
 const parentName=resolved.trail.at(-2)?.name;
 const cameraMemory=useRef(new Map<string,{position:T.Vector3;target:T.Vector3}>());
 const assetKey=props.project.assets.map(a=>`${a.name}:${a.data?.length}:${a.units}:${a.axis}`).join('|');
 useImperativeHandle(ref,()=>({
 frame:()=>{engine.current?.frame(props.selected);setInspection(true);},
 reset:()=>{engine.current?.reset();setInspection(false);},
 locate:()=>{engine.current?.locate();setInspection(false);},
 project:id=>engine.current?.project(id)??null,
 image:()=>{const e=engine.current;if(!e)return;e.render();const canvas=document.createElement('canvas');canvas.width=e.renderer.domElement.width;canvas.height=e.renderer.domElement.height+80;const c=canvas.getContext('2d')!;c.fillStyle='#18232c';c.fillRect(0,0,canvas.width,canvas.height);c.drawImage(e.renderer.domElement,0,60);c.fillStyle='white';c.font='18px Arial';c.fillText(`Lunar Suit Charge Lab · ${charge?'Surface charge':'Assembly'} · ${props.selected}`,18,25);c.font='13px Arial';c.fillText(`Original illustrative exterior / reconstructed wrist · ${props.sample?.t.toFixed(3)??'—'} s · ${charge?'σ = Q/A, ±20 µC/m²; hatched = unknown':'Dimensions and electrical inputs assumed'}`,18,48);return canvas.toDataURL('image/png');}
 }),[props]);
 useLayoutEffect(()=>{
  if(props.cpu){setFailure('CPU analysis / 2D mode selected');props.onStatus('CPU solver · 3D disabled');return;}
  const el=host.current!;let renderer:T.WebGLRenderer;
  try{renderer=new T.WebGLRenderer({antialias:props.quality>0,preserveDrawingBuffer:true,alpha:false});}catch{setFailure('3D acceleration unavailable. Tree, plots and CPU solver remain usable.');return;}
  setFailure('');renderer.setPixelRatio(Math.min(props.pixelRatio,devicePixelRatio));renderer.setClearColor(0xd1d5d6);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;renderer.localClippingEnabled=true;renderer.shadowMap.enabled=props.quality>0;renderer.shadowMap.type=T.PCFSoftShadowMap;
  el.appendChild(renderer.domElement);renderer.domElement.setAttribute('aria-label','Interactive 3D EVA views');
  const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pmrem.fromScene(room,.07);room.dispose();pmrem.dispose();
  const m=makeMaterials();
  const context=buildExterior(m,props.quality),wrist=buildInspection(props.parts,props.selected,m,props.project.packageId==='generic'),back=buildExterior(m,props.quality);
  const all=[context,wrist,back];
  // Neutral clothing is lit by soft sources; environment primarily reveals hardware roughness.
  function scene(asset:Asset){
   const scene=new T.Scene();scene.background=new T.Color(0xd1d5d6);scene.environment=env.texture;scene.environmentIntensity=.65;scene.add(asset.root);
   scene.add(new T.HemisphereLight(0xe9f2ff,0x7b7467,.65));
   const key=new T.DirectionalLight(0xfff3db,1.5);key.position.set(-2,4,3);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-2;key.shadow.camera.right=2;key.shadow.camera.top=3;key.shadow.camera.bottom=-1;key.shadow.normalBias=.005;key.shadow.bias=-.0002;key.shadow.radius=3;scene.add(key);
   const fill=new T.DirectionalLight(0xc2d8f2,1.2);fill.position.set(2,2,-3);scene.add(fill);
   const floor=new T.Mesh(new T.PlaneGeometry(10,10),new T.ShadowMaterial({opacity:.14}));floor.rotation.x=-Math.PI/2;floor.position.y=asset===wrist?-.46:.005;floor.receiveShadow=true;scene.add(floor);
   return scene;
  }
  const contextScene=scene(context),detailScene=scene(wrist),backScene=scene(back);
  const camera=new T.PerspectiveCamera(35,1,.002,30),contextCamera=new T.PerspectiveCamera(31,1,.02,30),frontCamera=new T.OrthographicCamera(-1,1,1,-1,.01,30),backCamera=new T.OrthographicCamera(-1,1,1,-1,.01,30),orthoCamera=new T.OrthographicCamera(-1,1,1,-1,.001,30);
  let detailCamera:T.PerspectiveCamera|T.OrthographicCamera=props.ortho?orthoCamera:camera;
  const controlLeft=new OrbitControls(contextCamera,left.current!),controlRight=new OrbitControls(detailCamera,right.current!);controlLeft.enableDamping=false;controlRight.enableDamping=false;controlLeft.minDistance=.4;controlRight.minDistance=.025;controlRight.maxDistance=6;
  let needsRender=true,disposed=false;
  const dirty=()=>{needsRender=true;};controlLeft.addEventListener('change',dirty);controlRight.addEventListener('change',dirty);
  const clip=new T.Plane(new T.Vector3(0,0,-1),0);
  const noteGroup=new T.Group(),wireGroup=new T.Group();detailScene.add(noteGroup);contextScene.add(wireGroup);
  const cyan=new T.MeshBasicMaterial({color:0x00bdd4,depthTest:false,transparent:true,opacity:.9});
  const wristOutline=new T.Mesh(new T.TorusGeometry(.097,.004,8,64),cyan);wristOutline.rotation.x=Math.PI/2;wristOutline.position.set(.416,.969,0);wristOutline.renderOrder=10;contextScene.add(wristOutline);
  const selectionBox=new T.Box3Helper(new T.Box3(),0xd59722);selectionBox.visible=false;detailScene.add(selectionBox);
 const contextOutline=new T.Box3Helper(new T.Box3(),0x00bdd4);contextOutline.visible=false;contextScene.add(contextOutline);
 let locatedFor='';
  const hatchCanvas=document.createElement('canvas');hatchCanvas.width=hatchCanvas.height=64;const hc=hatchCanvas.getContext('2d')!;hc.fillStyle='#c5c8c6';hc.fillRect(0,0,64,64);hc.strokeStyle='#565e65';hc.lineWidth=5;for(let x=-64;x<128;x+=16){hc.beginPath();hc.moveTo(x,0);hc.lineTo(x+64,64);hc.stroke();}
  const hatch=new T.CanvasTexture(hatchCanvas);hatch.wrapS=hatch.wrapT=T.RepeatWrapping;hatch.repeat.set(3,5);
  // Section cap and cut-plane handle live in the detail scene and are rebuilt locally.
  const capGroup=new T.Group();capGroup.renderOrder=6;detailScene.add(capGroup);
  const capBase=new T.MeshStandardMaterial({map:hatch,color:0xcfd2cc,roughness:.9,metalness:0,side:T.DoubleSide,transparent:true,opacity:.78,depthWrite:false});
  const planeLineMat=new T.LineBasicMaterial({color:0x1d6d7d,transparent:true,opacity:.8});
  let detailBounds=new T.Box3();
  const blue=new T.Color('#205fc1'),neutral=new T.Color('#dddcd2'),orange=new T.Color('#ed751e');
  let width=1,height=1,split=.32,mode=latest.current.viewMode??'assembly',focusId='';
  const getRect=(pane:number)=>pane===0?{x:0,w:width*split}:{x:width*split,w:width*(1-split)};
  const visible=(id:string)=>all.flatMap(a=>[...a.instances.entries()].filter(([key])=>key===id).map(([,o])=>o));
  const isDescendant=(child:T.Object3D,parent:T.Object3D)=>{let c:T.Object3D|null=child;while(c){if(c===parent)return true;c=c.parent;}return false;};
  const detailDirection=(kind:string)=>kind==='backpack'?new T.Vector3(.9,.35,-3):kind==='knee'||kind==='limb'?new T.Vector3(.55,.18,3):kind==='wrist'?new T.Vector3(.65,.35,3):new T.Vector3(.7,.35,3);
  function fit(cam:T.PerspectiveCamera|T.OrthographicCamera,obj:T.Object3D|T.Box3,aspect:number,dir:T.Vector3,padding=1.15,ctrl?:OrbitControls){
   let bounds:T.Box3;
   if(obj instanceof T.Box3)bounds=obj.clone();
   else{obj.updateWorldMatrix(true,true);bounds=new T.Box3().setFromObject(obj);}
   const center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());
   if(bounds.isEmpty())return;
   const distance=Math.max(size.y,size.x/aspect,size.z)*padding;
   if(cam instanceof T.PerspectiveCamera){cam.aspect=aspect;const d=distance/(2*Math.tan(cam.fov*Math.PI/360));cam.position.copy(center).add(dir.normalize().multiplyScalar(d));cam.near=Math.max(.0002,d/1000);cam.far=Math.max(20,d*20);}
   else{cam.left=-distance*aspect/2;cam.right=distance*aspect/2;cam.top=distance/2;cam.bottom=-distance/2;cam.position.copy(center).add(dir.normalize().multiplyScalar(5));}
   cam.lookAt(center);cam.updateProjectionMatrix();ctrl?.target.copy(center);ctrl?.update();dirty();
  }
  function frontBack(){
   const aspect=(width/2)/height,span=Math.max(2.7,1.1/aspect);for(const [cam,z] of [[frontCamera,5],[backCamera,-5]] as const){cam.left=-span*aspect/2;cam.right=span*aspect/2;cam.top=span/2;cam.bottom=-span/2;cam.position.set(0,.92,z);cam.lookAt(0,.92,0);cam.updateProjectionMatrix();}
  }
  function reset(){
   focusId='';locatedFor='';contextOutline.visible=false;
   fit(contextCamera,context.root,width*split/height,new T.Vector3(1.1,.2,4),1.10,controlLeft);
   fit(detailCamera,wrist.root,width*(1-split)/height,detailDirection(resolved.detailKind),resolved.wrist?1.18:1.22,controlRight);frontBack();dirty();
  }
  function frame(id:string){
   if(mode==='charge'){focusId='';dirty();return;}
   const object=wrist.instances.get(id);
   if(object){
    focusId=id;
    let box:T.Box3;
    if(resolved.wrist){
     // Keep the seated races around a selected ball or fastener.
     box=new T.Box3().setFromObject(object);
     const pad=id.startsWith('bolt')?6:id.startsWith('ball')?4.2:1.45;
     fit(detailCamera,box,width*(1-split)/height,new T.Vector3(id.startsWith('bolt')?.2:.65,.35,3),pad,controlRight);
     selectionBox.visible=id.startsWith('bolt')||id.startsWith('ball');
    }else{
     // Frame the selected context together with its adjacent physical parts.
     box=new T.Box3();
     for(const fitId of resolved.fitIds){const o=wrist.instances.get(fitId);if(o)box.expandByObject(o);}
     if(box.isEmpty())box.setFromObject(object);
     fit(detailCamera,box,width*(1-split)/height,detailDirection(resolved.detailKind),1.18,controlRight);
     selectionBox.visible=resolved.detailKind!=='suit'&&resolved.detailKind!=='exterior';
    }
    const size=box.getSize(new T.Vector3()).length();if(size<.001)reset();
    selectionBox.box.copy(box);
   }else{const o=context.instances.get(id);if(o)fit(contextCamera,o,width*split/height,new T.Vector3(.4,.2,3),1.5,controlLeft);}
   dirty();
  }
  function locate(){
   fit(contextCamera,context.root,width*split/height,new T.Vector3(1.1,.2,4),1.1,controlLeft);
   wristOutline.visible=resolved.wrist;locatedFor=resolved.wrist?'':props.selected;
   const ancestor=resolved.trail.slice().reverse().find(p=>context.instances.has(p.id));
   contextOutline.visible=!resolved.wrist&&!!ancestor;
   if(ancestor)contextOutline.box.setFromObject(context.instances.get(ancestor.id)!);
   dirty();
  }
  function project(id:string){
   const isSurface=mode==='charge',pane=isSurface?0:wrist.instances.has(id)?1:0,asset=isSurface?context:pane===1?wrist:context,cam=isSurface?frontCamera:pane===1?detailCamera:contextCamera,o=asset.instances.get(id);if(!o)return null;
   const bounds=new T.Box3().setFromObject(o),v=bounds.getCenter(new T.Vector3()).project(cam),r=getRect(pane),rect=el.getBoundingClientRect();return{x:rect.left+r.x+(v.x+1)*r.w/2,y:rect.top+(1-v.y)*height/2};
  }
  function updateLabel(){
   const point=project(latest.current.selected);const show=point&&mode==='assembly'&&!latest.current.isolated;
   if(!label.current||!leader.current||!anchor.current)return;
   label.current.style.display=show?'block':'none';leader.current.style.display=show?'block':'none';anchor.current.style.display=show?'block':'none';
   if(!show||!point)return;const r=el.getBoundingClientRect(),x=point.x-r.left,y=point.y-r.top,lx=Math.min(width-220,Math.max(width*split+15,x+30)),ly=Math.max(65,Math.min(height-90,y-100));
   label.current.style.left=`${lx}px`;label.current.style.top=`${ly}px`;leader.current.setAttribute('d',`M${x},${y} L${lx+12},${ly+45}`);anchor.current.setAttribute('cx',String(x));anchor.current.setAttribute('cy',String(y));
  }
  function measureDetail(){
   wrist.root.updateWorldMatrix(true,true);
   detailBounds.setFromObject(wrist.root);
  }
  function placeInPlane(obj:T.Object3D,axis:'x'|'y'|'z',pos:T.Vector3){
   if(axis==='x')obj.rotation.y=Math.PI/2;
   else if(axis==='y')obj.rotation.x=Math.PI/2;
   obj.position.copy(pos);
  }
  function updateSection(){
   const p=latest.current,section=!!p.section&&mode==='assembly';
   capGroup.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.LineSegments){o.geometry.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];for(const m of mats)if(m!==planeLineMat)m.dispose();}});
   capGroup.clear();capGroup.visible=section;
   if(!section)return;
   const axis=resolved.sectionAxis,b=detailBounds;
   if(b.isEmpty()){capGroup.visible=false;return;}
   const min=b.min[axis],max=b.max[axis],t=T.MathUtils.clamp(p.sectionOffset??.5,0,1),coord=min+(max-min)*t;
   const flip=!!p.sectionFlip,normal=new T.Vector3(axis==='x'?-1:0,axis==='y'?-1:0,axis==='z'?-1:0);
   clip.set(flip?normal.clone().multiplyScalar(-1):normal,flip?-coord:coord);
   const center=b.getCenter(new T.Vector3()),size=b.getSize(new T.Vector3()),pos=center.clone();
   if(axis==='x')pos.x=coord;else if(axis==='y')pos.y=coord;else pos.z=coord;
   const u=axis==='x'?size.z:axis==='y'?size.x:size.x;
   const v=axis==='y'?size.z:size.y;
   const maxR=Math.max(.001,Math.min(u,v)*.46);
   const ringDetail=['knee','limb','wrist','glove','boot','helmet'].includes(resolved.detailKind);
   if(ringDetail){
    // Hollow limb/wrist section: four concentric material walls around a real cavity.
    const fractions=[[1,.94],[.93,.86],[.85,.78],[.77,.7]] as const;
    const colors=[0xc8c5ba,0xc6b58e,0x7f8b86,0x4e6269];
    fractions.forEach(([outerF,innerF],i)=>{
     const ring=new T.Mesh(new T.RingGeometry(maxR*innerF,maxR*outerF,64),capBase.clone());
     ring.material.color.setHex(colors[i]);ring.material.opacity=.9;
     placeInPlane(ring,axis,pos);capGroup.add(ring);
    });
    const cavity=new T.Mesh(new T.CircleGeometry(maxR*.7,64),new T.MeshStandardMaterial({color:0x2c353a,side:T.DoubleSide,roughness:.95}));
    placeInPlane(cavity,axis,pos);cavity.position.add(normal.clone().multiplyScalar(.0006));capGroup.add(cavity);
   }else{
    const tbar=Math.min(u,v)*.055;
    const add=(sx:number,sy:number,sz:number,px:number,py:number,pz:number)=>{const m=new T.Mesh(new T.BoxGeometry(sx,sy,sz),capBase.clone());m.position.set(px,py,pz);capGroup.add(m);};
    if(axis==='z'){add(u,tbar,.003,pos.x,pos.y+v/2,pos.z);add(u,tbar,.003,pos.x,pos.y-v/2,pos.z);add(tbar,v,.003,pos.x+u/2,pos.y,pos.z);add(tbar,v,.003,pos.x-u/2,pos.y,pos.z);}
    else if(axis==='x'){add(.003,tbar,u,pos.x,pos.y+v/2,pos.z);add(.003,tbar,u,pos.x,pos.y-v/2,pos.z);add(.003,v,tbar,pos.x,pos.y,pos.z+u/2);add(.003,v,tbar,pos.x,pos.y,pos.z-u/2);}
    else{add(tbar,.003,v,pos.x+u/2,pos.y,pos.z);add(tbar,.003,v,pos.x-u/2,pos.y,pos.z);add(u,.003,tbar,pos.x,pos.y,pos.z+v/2);add(u,.003,tbar,pos.x,pos.y,pos.z-v/2);}
    const hatchPlane=new T.Mesh(new T.PlaneGeometry(u*.94,v*.94),capBase.clone());hatchPlane.material.opacity=.25;placeInPlane(hatchPlane,axis,pos);hatchPlane.position.add(normal.clone().multiplyScalar(.0006));capGroup.add(hatchPlane);
   }
   const outlineMesh=new T.LineSegments(new T.EdgesGeometry(new T.PlaneGeometry(u,v)),planeLineMat);
   placeInPlane(outlineMesh,axis,pos);capGroup.add(outlineMesh);
   el.dataset.sectionPlane=`${axis}:${coord.toFixed(4)}`;
  }
  function render(){
   renderer.shadowMap.enabled=mode==='assembly'&&latest.current.quality>0;
   renderer.setScissorTest(true);
   for(let pane=0;pane<2;pane++){
    const r=getRect(pane);renderer.setViewport(r.x,0,r.w,height);renderer.setScissor(r.x,0,r.w,height);
    const s=mode==='charge'?(pane===0?contextScene:backScene):(pane===0?contextScene:detailScene),cam=mode==='charge'?(pane===0?frontCamera:backCamera):(pane===0?contextCamera:detailCamera);
    renderer.render(s,cam);
   }renderer.setScissorTest(false);updateLabel();
   // Deterministic readouts used by the selection, section and camera-restore regressions.
   el.dataset.camera=`${detailCamera.position.toArray().map(n=>n.toFixed(4)).join(',')}|${controlRight.target.toArray().map(n=>n.toFixed(4)).join(',')}`;
   el.dataset.contextCamera=`${contextCamera.position.toArray().map(n=>n.toFixed(4)).join(',')}|${controlLeft.target.toArray().map(n=>n.toFixed(4)).join(',')}`;
   el.dataset.detailKind=resolved.detailKind;
   el.dataset.detailFamily=resolved.family;
   el.dataset.detailIds=[...wrist.instances.keys()].join(',');
   el.dataset.inspectionMode=inspectionMode;
   el.dataset.detailPose=[...wrist.instances.values()].filter(o=>o.userData.assembled).map(o=>`${o.userData.id}:${o.position.toArray().map(n=>n.toFixed(4)).join(':')}`).join('|');
   // Screen-space centres of mounted detail instances, used by pick and framing regressions.
   const rect=el.getBoundingClientRect(),dr=getRect(1);
   el.dataset.detailPoints=[...wrist.instances.entries()].map(([id,o])=>{const v=new T.Box3().setFromObject(o).getCenter(new T.Vector3()).project(detailCamera);return `${id}:${Math.round(rect.left+dr.x+(v.x+1)*dr.w/2)}:${Math.round(rect.top+(1-v.y)*height/2)}`;}).join('|');
  }
  function resize(){
   const nw=el.clientWidth,nh=el.clientHeight;if(!nw||!nh)return;
   const changed=nw!==width||nh!==height;
   width=nw;height=nh;renderer.setSize(width,height);split=mode==='charge'?.5:.32;
   left.current!.style.width=`${split*100}%`;right.current!.style.left=`${split*100}%`;right.current!.style.width=`${(1-split)*100}%`;
   // The ResizeObserver fires once with unchanged dimensions after mount; do not overwrite a restored camera.
   if(!changed)return;
   const previousFocus=focusId;reset();if(previousFocus)frame(previousFocus);dirty();
  }
  const ro=new ResizeObserver(resize);ro.observe(el);
  // Use scoped controls; each camera receives gestures only inside its own pane.
  let down:[number,number]=[0,0],first:T.Vector3|null=null;
  const onDown=(e:PointerEvent)=>{down=[e.clientX,e.clientY];};
  const onClick=(event:MouseEvent)=>{
   if(Math.hypot(event.clientX-down[0],event.clientY-down[1])>5)return;
   const b=el.getBoundingClientRect(),x=event.clientX-b.left,y=event.clientY-b.top,pane=x<width*split?0:1,r=getRect(pane);
   const cam=mode==='charge'?(pane===0?frontCamera:backCamera):(pane===0?contextCamera:detailCamera),asset=mode==='charge'?(pane===0?context:back):(pane===0?context:wrist);
   const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((x-r.x)/r.w*2-1,1-y/height*2),cam);
   const hits=ray.intersectObject(asset.root,true).filter(h=>{let o:T.Object3D|null=h.object;while(o){if(!o.visible)return false;o=o.parent;}return h.object.userData.id&&(!latest.current.section||clip.distanceToPoint(h.point)>=0);});
   if(!hits.length)return;const hit=hits[0];let id=mode==='charge'?(hit.object.userData.patch??hit.object.userData.id):hit.object.userData.id;
   const aliases:Record<string,string>={'helmet-rim':'helmet-frame','right-wrist':'right-cuff-patch'};
   id=aliases[id]??id;
   if(!latest.current.parts.some(part=>part.id===id)){
    const patchId=hit.object.userData.patch;
    if(latest.current.parts.some(part=>part.id===patchId))id=patchId;
    else if(!latest.current.project.assets.some(a=>id.startsWith(`${a.name}:mesh-`)))return;
   }
   const ids=[...new Set(hits.map(h=>mode==='charge'?(h.object.userData.patch??h.object.userData.id):h.object.userData.id))] as string[];setPicks(ids.slice(0,8));
   const root=asset.instances.get(id)??hit.object;const point=root.worldToLocal(hit.point.clone()).toArray() as [number,number,number];
   if(latest.current.measure){
    if(latest.current.project.packageId!=='generic'){latest.current.onMeasure('Unknown flight scale: this reconstruction has illustrative dimensions.');return;}
    if(!first){first=hit.point.clone();latest.current.onMeasure('First point set. Pick the second surface point.');}else{latest.current.onMeasure(`${(first.distanceTo(hit.point)*1000).toFixed(2)} mm · modeled geometry`);first=null;}return;
   }
   latest.current.onSelect(id,point);
   if(latest.current.pin)latest.current.onPin(id,point);
   else if(mode==='assembly'&&pane===0&&['wrist','left-cuff-patch','bolt-seat'].includes(id)){reset();}
   dirty();
  };
  for(const pane of [left.current!,right.current!]){pane.addEventListener('pointerdown',onDown);pane.addEventListener('click',onClick);}
  const gl=renderer.getContext(),extension=gl.getExtension('WEBGL_debug_renderer_info');props.onStatus(extension?String(gl.getParameter(extension.UNMASKED_RENDERER_WEBGL)):'WebGL2; renderer withheld');
  const lost=(e:Event)=>{e.preventDefault();setFailure('Graphics context lost. CPU solver and 2D contacts remain available.');};renderer.domElement.addEventListener('webglcontextlost',lost);
  const installed=props.project.assets.filter(x=>x.data&&(!x.packageId||x.packageId===props.project.packageId)&&(!props.parts.length||props.selected.startsWith(`${x.name}:mesh-`)));
  for(const asset of installed){
   const loader=new GLTFLoader(new T.LoadingManager().setURLModifier(url=>{if(!url.startsWith('data:')&&!url.startsWith('blob:'))throw Error('Only embedded assets are supported.');return url;}));
   const bytes=Uint8Array.from(atob(asset.data!.split(',')[1]),c=>c.charCodeAt(0));
   loader.parse(bytes.buffer,'',gltf=>{
    if(disposed)return;
    const root=gltf.scene;root.scale.setScalar(asset.units);if(asset.axis==='Z-up')root.rotation.x=-Math.PI/2;
    let index=0;root.traverse(o=>{if(o instanceof T.Mesh){const id=`${asset.name}:mesh-${index++}`;o.userData.id=id;wrist.instances.set(id,o as unknown as T.Group);for(const mat of Array.isArray(o.material)?o.material:[o.material]){const tex=mat.map;if(tex?.image?.width>props.textureSize){const c=document.createElement('canvas');c.width=c.height=props.textureSize;c.getContext('2d')!.drawImage(tex.image,0,0,c.width,c.height);tex.image=c;tex.needsUpdate=true;}}}});
    for(const o of [...wrist.root.children])o.visible=false;wrist.root.add(root);reset();dirty();
   },error=>latest.current.onStatus(`Asset load error: ${String(error)}`));
  }
  function update(){
   const p=latest.current,newMode=p.viewMode??'assembly';
   if(mode!==newMode){mode=newMode;resize();}
   controlLeft.enabled=controlRight.enabled=mode==='assembly';wristOutline.visible=mode==='assembly'&&resolved.wrist;
   if(locatedFor&&locatedFor!==p.selected){locatedFor='';contextOutline.visible=false;}
   const hidden=new Set(p.hidden),selected=new Set([p.selected]),trail=new Set(resolved.trail.map(x=>x.id));
   for(let i=0;i<8;i++)for(const part of p.parts){if(part.parent&&hidden.has(part.parent))hidden.add(part.id);if(part.parent&&selected.has(part.parent))selected.add(part.id);}
   const overlay=mode==='charge'?(p.overlay==='potential'?'potential':'charge'):p.overlay;
   const overlayNetwork=Object.values(p.project.runs).find(r=>r?.samples.includes(p.sample!))?.network??p.project.network;
   const amount=p.explode?T.MathUtils.clamp(p.explodeAmount??0,0,1):0;
   for(const asset of all){
    const selObjs=[...selected].map(s=>asset.instances.get(s)).filter((o):o is T.Group=>!!o);
    const keepRoot=(o:T.Object3D)=>asset!==wrist||!p.isolated||selected.has(String(o.userData.id))||selObjs.some(s=>isDescendant(s,o));
    for(const [id,o] of asset.instances){
     // Keep the full-suit context assembled; only the detail assembly moves.
     if(o.parent===asset.root)o.visible=!hidden.has(id)&&keepRoot(o);
     if(asset===wrist&&o.userData.assembled&&o.userData.exploded)o.position.lerpVectors(o.userData.assembled as T.Vector3,o.userData.exploded as T.Vector3,amount);
    }
    const selectedObject=asset===wrist?wrist.instances.get(p.selected):undefined;
    asset.root.traverse(o=>{if(!(o instanceof T.Mesh))return;const id=o.userData.id,patch=o.userData.patch;const material=o.material as T.MeshStandardMaterial;
     if(!material.color)return;
     if(!o.userData.baseColor){o.userData.baseColor=material.color.clone();o.userData.baseMetal=material.metalness;o.userData.baseRough=material.roughness;o.userData.baseSide=material.side;}
     material.color.copy(o.userData.baseColor);material.metalness=o.userData.baseMetal??0;material.roughness=o.userData.baseRough??.8;material.map=null;material.clippingPlanes=p.section&&asset===wrist?[clip]:[];material.transparent=p.transparent&&asset===wrist;material.opacity=material.transparent?.35:1;
     material.side=asset===wrist&&p.section?T.DoubleSide:(o.userData.baseSide??T.FrontSide);
     if(overlay==='charge'||overlay==='potential'){
      const value=patchValue(patch??id,overlayNetwork,p.sample);
      const physical=p.parts.find(part=>part.id===id),node=physical?.node;
      const v=value?(overlay==='charge'?value.density:value.relative):overlay==='potential'&&node&&p.sample?.v[node]!==undefined?p.sample.v[node]-(p.sample.v.lander??0):undefined;
      material.metalness=0;material.roughness=.83;
      if(v===undefined){material.map=hatch;material.color.setHex(0xffffff);}else{const t=Math.min(1,Math.abs(v)/(overlay==='charge'?densityLimit:100100));material.color.copy(neutral).lerp(v<0?blue:orange,t);}
     }else if(id===p.selected&&asset===wrist&&resolved.mode==='solid component'){material.color.setHex(0xe9a022);material.metalness=.65;material.roughness=.3;}
     // Highlight the selected physical instance (and its meshes) in the detail scene.
     const selectedHere=asset===wrist&&(id===p.selected||(selectedObject&&isDescendant(o,selectedObject)));
     material.emissive.setHex(asset===context&&(selected.has(id)||trail.has(id))&&mode==='assembly'?0x005b72:selectedHere&&mode==='assembly'?0x2a6f7a:0);material.needsUpdate=true;
    });
   }
   // Local-coordinate pins are transformed after every explosion change.
   noteGroup.clear();for(const note of p.project.notes){const o=wrist.instances.get(note.part);if(!o)continue;o.updateWorldMatrix(true,false);const pin=new T.Mesh(new T.SphereGeometry(.0025,10,8),new T.MeshBasicMaterial({color:0x02aac3}));pin.position.copy(o.localToWorld(new T.Vector3(...note.point)));noteGroup.add(pin);}
   const selectedObject=wrist.instances.get(p.selected);
   if(selectedObject){selectionBox.box.setFromObject(selectedObject);selectionBox.visible=mode==='assembly'&&(resolved.detailKind==='knee'||resolved.detailKind==='limb'||(resolved.detailKind==='wrist'&&(p.selected.startsWith('ball')||p.selected.startsWith('bolt')))||(resolved.detailKind==='backpack'&&p.selected!=='backpack'));}else selectionBox.visible=false;
   measureDetail();updateSection();
   wireGroup.clear();
   for(const mod of p.project.modules){
    const box=new T.Mesh(new T.BoxGeometry(.12,.14,.09),m.metal.clone());box.position.set(.31,1.45,-.25);box.userData.id=mod.id;wireGroup.add(box);
    for(const eid of mod.elements){const edge=p.project.network.edges.find(e=>e.id===eid);if(!edge)continue;const target=context.instances.get(p.parts.find(part=>part.node===edge.a)?.id??'wrist');if(!target)continue;
     const start=box.position.clone(),end=target.getWorldPosition(new T.Vector3()),current=p.sample?.i[eid]??0;
     const line=new T.Line(new T.BufferGeometry().setFromPoints([start,end]),new T.LineDashedMaterial({color:0x10738a,dashSize:.025,gapSize:.015}));line.computeLineDistances();wireGroup.add(line);
     if(current){const dir=end.clone().sub(start).normalize().multiplyScalar(current>0?1:-1);wireGroup.add(new T.ArrowHelper(dir,start.clone().lerp(end,.5),.09,0x10738a,.03,.018));}
    }
   }
   dirty();
  }
  engine.current={renderer,frame,reset,locate,project,render,update,contextCamera,detailCamera,context,wrist};
  resize();update();reset();
  const saved=cameraMemory.current.get(`${props.project.packageId}:${props.selected}`);
  if(saved){detailCamera.position.copy(saved.position);controlRight.target.copy(saved.target);controlRight.update();}
  else if(resolved.wrist&&(resolved.mode==='solid component'||/^(bolt|ball)-/.test(props.selected)))frame(props.selected);
  let raf=0;const loop=()=>{if(needsRender){render();needsRender=false;}raf=requestAnimationFrame(loop);};loop();
  return()=>{cameraMemory.current.set(`${props.project.packageId}:${props.selected}`,{position:detailCamera.position.clone(),target:controlRight.target.clone()});disposed=true;cancelAnimationFrame(raf);ro.disconnect();controlLeft.dispose();controlRight.dispose();for(const pane of [left.current,right.current]){pane?.removeEventListener('pointerdown',onDown);pane?.removeEventListener('click',onClick);}all.forEach(a=>a.dispose());m.cloth.dispose();hatch.dispose();env.dispose();renderer.dispose();renderer.domElement.remove();engine.current=null;};
 },[props.parts,props.selected,props.cpu,props.ortho,props.quality,props.textureSize,assetKey]);
 useEffect(()=>{engine.current?.update();},[props.selected,props.explode,props.explodeAmount,props.viewMode,props.section,props.sectionOffset,props.sectionFlip,props.transparent,props.isolated,props.hidden,props.overlay,props.sample,props.project.notes,props.project.modules,props.project.network,props.pixelRatio]);
 return <div className={`view-wrap ${charge?'surface-view':''}`} data-mode={inspectionMode}>
  <div className="viewport" ref={host}/><div ref={left} className="orbit-pane orbit-left" aria-label={charge?'Front suit view':'Context suit view'}/><div ref={right} className="orbit-pane orbit-right" aria-label={charge?'Back suit view':'Selected assembly detail view'}/>
  <div className="pane-heading pane-heading-left"><strong>{charge?'FRONT':'Full-suit context'}</strong><span>Original illustrative EVA exterior · permanently assembled</span></div>
  <div className="pane-heading pane-heading-right" style={{left:charge?'52%':'34%'}}><strong>{charge?'BACK':`${resolved.part?.name??props.selected} · ${resolved.mode} · ${inspectionMode.toUpperCase()}`}</strong><span>{charge?'Same patches · same time · same signed scale':`${resolved.detailLabel}${parentName?` · parent assembly: ${parentName}`:' · parent assembly: full suit'}`}</span><nav style={{pointerEvents:'auto'}}>{resolved.trail.map(p=><button key={p.id} onClick={()=>props.onSelect(p.id)}>{p.name}</button>)}</nav></div>
  {!charge&&props.section&&<div className="section-labels"><strong>SECTION · {resolved.sectionAxis.toUpperCase()} cut</strong><span>Outer wall</span><span>Insulation / bladder</span><span>Cavity</span><span>Local cut plane</span></div>}
  <svg className="selection-leader"><path ref={leader} fill="none" stroke="#34454d" strokeWidth="1.5"/><circle ref={anchor} r="4" fill="#ffb537" stroke="#34454d"/></svg>
  <div ref={label} className="anchored-label"><strong>{props.parts.find(p=>p.id===props.selected)?.name??props.selected}</strong><small>{props.selected} · physical instance</small></div>
  {!charge&&inspection&&<button className="return-assembly" onClick={()=>{engine.current?.reset();setInspection(false);}}>Return to assembly</button>}
  {!charge&&!inspection&&resolved.wrist&&<div className="assembly-labels"><span>Fabric cuff</span><span>Inner race</span><span>Balls & spacers</span><span>Outer race</span><span>Seal</span></div>}
  {!charge&&!inspection&&!resolved.wrist&&resolved.detailKind==='knee'&&<div className="assembly-labels"><span>Thigh garment</span><span>Outer fabric</span><span>Insulation</span><span>Bladder</span><span>Liner</span><span>Shin garment</span></div>}
  {!charge&&!inspection&&!resolved.wrist&&resolved.detailKind==='limb'&&<div className="assembly-labels"><span>Upper arm</span><span>Outer fabric</span><span>Insulation</span><span>Liner</span><span>Forearm</span></div>}
  {!charge&&!inspection&&resolved.detailKind==='backpack'&&<div className="assembly-labels"><span>Rear cover (open)</span><span>Oxygen</span><span>Fan</span><span>Cooling</span><span>Electrical</span><span>Frame</span></div>}
  {!charge&&!inspection&&resolved.detailKind==='helmet'&&<div className="assembly-labels"><span>Shell</span><span>Visor</span><span>Liner</span><span>Neck ring</span></div>}
  {!charge&&!inspection&&resolved.detailKind==='torso'&&<div className="assembly-labels"><span>Chest plate</span><span>Outer garment</span><span>Waist bridge</span><span>Back panel</span></div>}
  {!charge&&!inspection&&resolved.detailKind==='boot'&&<div className="assembly-labels"><span>Upper</span><span>Forefoot</span><span>Heel</span><span>Sole / tread</span></div>}
  {!charge&&!inspection&&resolved.detailKind==='glove'&&<div className="assembly-labels"><span>Palm</span><span>Fingers</span><span>Contact pads</span><span>Cuff</span></div>}
  {charge&&<div className="signed-legend"><strong>{props.overlay==='potential'?'Potential relative to lander · V':'Surface charge density · µC/m²'}</strong><div className="scale-steps">{Array.from({length:31},(_,i)=>{const t=(i-15)/15;const n=new T.Color('#dddcd2').lerp(new T.Color(t<0?'#205fc1':'#ed751e'),Math.abs(t));return <i key={i} style={{background:n.getStyle()}}/>;})}</div><div className="legend-ticks"><span>{props.overlay==='potential'?'−100,100':'−20'}</span><span>0</span><span>{props.overlay==='potential'?'+100,100':'+20'}</span></div><small><b className="hatch-swatch"/> Unmodeled · patch averages, not a continuous field · t = {props.sample?.t.toFixed(3)??'—'} s</small></div>}
  {failure&&<div className="fallback"><h2>Electrical workbench</h2><p>{failure}</p><svg viewBox="0 0 620 250">{Array.from({length:12},(_,i)=><g key={i} onClick={()=>props.onSelect(`ball-${String(i+1).padStart(2,'0')}`)}><path d={`M60 40 V${45+i*15} H540 V40`} fill="none" stroke="#71818c"/><circle cx="300" cy={45+i*15} r="6" fill={props.selected===`ball-${String(i+1).padStart(2,'0')}`?'#ffb33d':'#33c5db'}/><text x="315" y={49+i*15}>{String(i+1).padStart(2,'0')}</text></g>)}</svg></div>}
  {picks.length>1&&<div className="pick-list"><label>Overlapping parts<select aria-label="Overlapping parts" value={props.selected} onChange={e=>props.onSelect(e.target.value)}>{picks.map(id=><option key={id} value={id}>{props.parts.find(p=>p.id===id)?.name??id}</option>)}</select></label><button onClick={()=>setPicks([])}>Close</button></div>}
 </div>;
});
