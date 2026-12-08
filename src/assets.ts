/** Inspect the glTF JSON without running any asset-provided code. */
export function inspectGLTF(bytes:ArrayBuffer,name:string){
 let doc:any;
 if(name.toLowerCase().endsWith('.glb')){
  const dv=new DataView(bytes);if(dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2)throw Error('Only glTF 2.0 GLB is supported');
  const length=dv.getUint32(12,true),type=dv.getUint32(16,true);
  if(type!==0x4e4f534a||length>bytes.byteLength-20)throw Error('GLB JSON chunk invalid');
  doc=JSON.parse(new TextDecoder().decode(bytes.slice(20,20+length)));
 }else doc=JSON.parse(new TextDecoder().decode(bytes));
 if(doc.asset?.version!=='2.0')throw Error('Only glTF 2.0 is supported.');
 if([...(doc.buffers??[]),...(doc.images??[])].some((x:any)=>x.uri&&!x.uri.startsWith('data:')))throw Error('External glTF resources must be embedded as data URIs or GLB.');
 if(doc.extensionsRequired?.some((x:string)=>['KHR_draco_mesh_compression','EXT_meshopt_compression','KHR_texture_basisu'].includes(x)))throw Error('Compressed asset requires optional decoders. Export an uncompressed GLB for offline use.');
 const mapping:Record<string,string>={},hierarchy:{id:string;name:string;parent:string|null;mesh?:number;definition?:string}[]=[];
 let meshIndex=0;
 function visit(index:number,parent:string|null,ancestors=new Set<number>()){
  if(ancestors.has(index))throw Error('Cyclic glTF hierarchy');const a=new Set(ancestors);a.add(index);
  const n=doc.nodes?.[index];if(!n)throw Error(`Missing glTF node ${index}`);
  const id=`${name}:node-${index}`;hierarchy.push({id,name:n.name??`Node ${index}`,parent,mesh:n.mesh,definition:n.mesh!==undefined?`${name}:mesh-definition-${n.mesh}`:undefined});
  if(n.mesh!==undefined)for(const [pi] of (doc.meshes[n.mesh].primitives??[]).entries())mapping[`${name}:mesh-${meshIndex++}`]=`${n.name??`Mesh ${n.mesh}`}${doc.meshes[n.mesh].primitives.length>1?` / primitive ${pi}`:''}`;
  for(const child of n.children??[])visit(child,id,a);
 }
 const scene=doc.scenes?.[doc.scene??0];for(const index of scene?.nodes??[])visit(index,null);
 return {mapping,hierarchy,document:doc};
}
