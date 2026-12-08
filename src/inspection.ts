import type {Part} from './model';
export const interiorParts=[
 ['pack-frame','Backpack frame','backpack'],['pack-oxygen','Oxygen storage module','backpack'],
 ['pack-fan','Fan assembly','backpack'],['pack-impeller','Fan impeller','pack-fan'],
 ['pack-cooling','Cooling module','backpack'],['pack-electrical','Electrical module','backpack'],
 ['helmet-liner','Helmet liner','helmet'],['neck-interface','Neck-ring interface','helmet'],
 ['chest-fitting','Chest fitting','torso'],['chest-attachment','Chest attachment','torso'],
 ...['left','right'].flatMap(s=>[[`${s}-shoulder`,`${s} shoulder joint`,`${s}-arm`],[`${s}-hip`,`${s} hip joint`,`${s}-leg`]])
];
export type DetailKind='wrist'|'knee'|'limb'|'backpack'|'helmet'|'torso'|'boot'|'glove'|'suit'|'exterior';
export type Inspection={
 part?:Part;trail:Part[];wrist:boolean;mode:'assembly interior'|'layer section'|'solid component'|'surface patch'|'exterior-only';
 key:string;group:string;detailKind:DetailKind;family:string;sectionAxis:'x'|'y'|'z';hasInterior:boolean;detailLabel:string;fitIds:string[];
};
const limbIds=(side:string,kind:'leg'|'arm')=>kind==='leg'
 ? [`${side}-thigh`,`${side}-knee`,`${side}-shin`,`${side}-hip`]
 : [`${side}-upper-arm`,`${side}-elbow`,`${side}-forearm`,`${side}-shoulder`];
export function inspectionFor(parts:Part[],id:string):Inspection{
 const part=parts.find(p=>p.id===id);
 const trail:Part[]=[];let cursor=part;const seen=new Set<string>();
 while(cursor&&!seen.has(cursor.id)){seen.add(cursor.id);trail.unshift(cursor);cursor=parts.find(p=>p.id===cursor!.parent);}
 const trailIds=new Set(trail.map(p=>p.id));
 const wrist=trailIds.has('wrist')||trailIds.has('bearing')||/^(ball|spacer)-\d+$/.test(id)||['inner','outer','seal','cuff'].includes(id);
 // Visor, panels and unmodeled skin patches are shown as stacked layer sections; their interior is illustrative.
 const layerPatches=['visor','helmet-frame','helmet-rim','pack-back','pack-front','pack-left','pack-right','tip','left-palm','right-palm'];
 let mode:'assembly interior'|'layer section'|'solid component'|'surface patch'|'exterior-only'=
 !part?'exterior-only':layerPatches.includes(id)||(part.kind==='patch'&&!part.node)?'layer section':part.kind==='patch'?'surface patch':part.kind==='assembly'||['helmet','torso','backpack','pack-fan'].includes(id)||/-boot$|-arm$|-leg$/.test(id)?'assembly interior':
 /bolt|ball|spacer|seal|impeller|fitting|attachment|frame|oxygen|cooling|electrical/.test(id)?'solid component':'layer section';
 const side=id.startsWith('right')?'right':'left';
 const isLeg=/-leg$/.test(id)||['thigh','knee','shin','hip'].some(x=>id.includes(`-${x}`));
 const isArm=/-arm$/.test(id)||['upper-arm','elbow','forearm','shoulder'].some(x=>id.includes(`-${x}`));
 let detailKind:DetailKind='exterior';
 if(id==='suit')detailKind='suit';
 else if(wrist)detailKind='wrist';
 else if(id==='backpack'||id.startsWith('pack-')||trailIds.has('backpack'))detailKind='backpack';
 else if(id==='helmet'||id.startsWith('helmet')||id==='visor'||id==='neck-interface'||trailIds.has('helmet'))detailKind='helmet';
 else if(id==='torso'||id==='torso-front'||id==='torso-back'||id.startsWith('chest-')||trailIds.has('torso'))detailKind='torso';
 else if(/-(boot|sole|forefoot|heel)$/.test(id)||id==='heel'||trailIds.has(`${side}-boot`))detailKind='boot';
 else if(/(^|-)glove$/.test(id)||/-(palm|thumb|index|middle|ring|little)(-pad)?$/.test(id)||id==='tip'||trailIds.has(`${side}-glove`)||trailIds.has('glove'))detailKind='glove';
 else if(id.includes('knee'))detailKind='knee';
 else if(isLeg||isArm)detailKind='limb';
 // Every seated detail assembly is cut through its local front/back axis; a generic
 // fastener is cut across its shank instead.
 const sectionAxis:Inspection['sectionAxis']=detailKind==='exterior'?'x':'z';
 const detailLabel=detailKind==='wrist'?(id.startsWith('ball')||id.startsWith('bolt')?'Wrist bearing / fastener detail · illustrative':'Apollo-inspired wrist · illustrative dimensions'):
  detailKind==='knee'?'Dedicated knee inspection · illustrative garment layers':
  detailKind==='limb'?'Dedicated limb inspection · illustrative garment layers':
  detailKind==='backpack'?'Backpack shell, modules and mounting points':
  detailKind==='helmet'?'Helmet shell, visor and liner':
  detailKind==='torso'?'Torso garment layers and chest fittings':
  detailKind==='boot'?'Boot layers and tread':
  detailKind==='glove'?'Glove and finger layers':
  detailKind==='suit'?'Complete illustrative suit':'No dedicated interior asset — exterior shown';
 let fitIds:string[]=[];
 if(detailKind==='knee'||detailKind==='limb')fitIds=limbIds(side,isArm?'arm':'leg');
 else if(detailKind==='backpack')fitIds=['backpack','pack-back','pack-front','pack-left','pack-right','pack-frame','pack-oxygen','pack-fan','pack-impeller','pack-cooling','pack-electrical'];
 else if(detailKind==='helmet')fitIds=['helmet','visor','helmet-liner','neck-interface'];
 else if(detailKind==='torso')fitIds=['torso','torso-front','torso-back','chest-fitting','chest-attachment'];
 else if(detailKind==='boot')fitIds=[`${side}-boot`,`${side}-sole`,`${side}-forefoot`,side==='left'?'heel':'right-heel'];
 else if(detailKind==='glove')fitIds=[`${side}-glove`,`${side}-palm`,`${side}-thumb-pad`,`${side}-index-pad`,`${side}-middle-pad`,`${side}-ring-pad`,`${side}-little-pad`];
 else if(detailKind==='wrist')fitIds=[];
 else fitIds=[id];
 const family=wrist?'wrist':detailKind==='knee'||detailKind==='limb'?(isArm?`${side}-arm`:`${side}-leg`):detailKind==='backpack'?'backpack':detailKind==='helmet'?'helmet':detailKind==='torso'?'torso':detailKind==='boot'?`${side}-boot`:detailKind==='glove'?`${side}-glove`:detailKind==='suit'?'suit':'generic';
 return {part,trail,wrist,mode,key:id,group:wrist?'wrist':detailKind==='backpack'?'backpack':detailKind==='helmet'?'helmet':detailKind==='boot'?'boot':mode,
  detailKind,family,sectionAxis,hasInterior:detailKind!=='exterior',detailLabel,fitIds};
}
