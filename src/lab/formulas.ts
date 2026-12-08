const units:Record<string,{scale:number;dimension:string}>={
 V:{scale:1,dimension:'V'},kV:{scale:1e3,dimension:'V'},mV:{scale:1e-3,dimension:'V'},
 A:{scale:1,dimension:'A'},mA:{scale:1e-3,dimension:'A'},uA:{scale:1e-6,dimension:'A'},nA:{scale:1e-9,dimension:'A'},
 F:{scale:1,dimension:'F'},pF:{scale:1e-12,dimension:'F'},nF:{scale:1e-9,dimension:'F'},uF:{scale:1e-6,dimension:'F'},
 C:{scale:1,dimension:'C'},uC:{scale:1e-6,dimension:'C'},nC:{scale:1e-9,dimension:'C'},
 ohm:{scale:1,dimension:'Ω'},Ω:{scale:1,dimension:'Ω'},kΩ:{scale:1e3,dimension:'Ω'},MΩ:{scale:1e6,dimension:'Ω'},GΩ:{scale:1e9,dimension:'Ω'},Mohm:{scale:1e6,dimension:'Ω'},
 s:{scale:1,dimension:'s'},ms:{scale:1e-3,dimension:'s'},us:{scale:1e-6,dimension:'s'},J:{scale:1,dimension:'J'},mJ:{scale:1e-3,dimension:'J'}
};
export function quantity(raw:string,dimension:string){
 const m=raw.trim().replaceAll('µ','u').match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*([A-Za-zΩ]+)?$/i);
 if(!m)throw Error('Use a number and unit, e.g. 50 kV, 100 MΩ, 200 pF. Expressions are not executed.');
 const u=m[2]?units[m[2]]:{scale:1,dimension};
 if(!u||u.dimension!==dimension)throw Error(`Expected ${dimension}; incompatible or unsupported unit`);
 const v=Number(m[1])*u.scale;if(!Number.isFinite(v)||Math.abs(v)>1e16)throw Error('Value out of range');return v;
}
export const equations={
 charge:{label:'V = Q / C',vars:{V:'V',Q:'C',C:'F'},assumption:'Single capacitance only. A mutual-capacitance network requires the matrix solver.'},
 current:{label:'I = ΔV / R',vars:{I:'A',V:'V',R:'Ω'},assumption:'Finite ohmic branch. RC equalization does not produce constant current.'},
 tau:{label:'τ = R C',vars:{tau:'s',R:'Ω',C:'F'},assumption:'One resistor and one effective capacitance; τ is not time to a threshold.'},
 discharge:{label:'V(t) = V₀ exp(−t / R C)',vars:{V:'V',V0:'V',t:'s',R:'Ω',C:'F'},assumption:'Simple source-free single RC discharge. Solve t for threshold time; polarity must agree.'},
 energy:{label:'E = ½ C V²',vars:{E:'J',C:'F',V:'V'},assumption:'Energy cannot determine voltage polarity: both ±V are solutions.'}
};
export type Equation=keyof typeof equations;
export function formula(kind:Equation,raw:Record<string,string>){
 const spec=equations[kind];if(!spec)throw Error('Unsupported equation; design manually');
 const missing=Object.keys(spec.vars).filter(k=>!raw[k]?.trim());
 if(missing.length!==1)throw Error(`Leave exactly one missing value; currently ${missing.length}. No values will be invented.`);
 const x:Record<string,number>={};for(const [k,u] of Object.entries(spec.vars))if(raw[k]?.trim())x[k]=quantity(raw[k],u);
 for(const k of ['R','C'])if(k in x&&x[k]<=0)throw Error(`${k} must be positive`);
 const k=missing[0];let v=NaN,alternatives:number[]=[];
 if(kind==='charge')v=k==='V'?x.Q/x.C:k==='Q'?x.V*x.C:x.Q/x.V;
 if(kind==='current')v=k==='I'?x.V/x.R:k==='V'?x.I*x.R:x.V/x.I;
 if(kind==='tau')v=k==='tau'?x.R*x.C:k==='R'?x.tau/x.C:x.tau/x.R;
 if(kind==='energy'){v=k==='E'?.5*x.C*x.V*x.V:k==='C'?2*x.E/(x.V*x.V):Math.sqrt(2*x.E/x.C);if(k==='V')alternatives=[v,-v];}
 if(kind==='discharge'){
  if(k==='V')v=x.V0*Math.exp(-x.t/(x.R*x.C));
  else if(k==='V0')v=x.V*Math.exp(x.t/(x.R*x.C));
  else{const z=-Math.log(x.V/x.V0);v=k==='t'?z*x.R*x.C:k==='R'?x.t/(z*x.C):x.t/(z*x.R);}
 }
 if(!Number.isFinite(v)||(['R','C','t','tau','E'].includes(k)&&v<0)||(['R','C'].includes(k)&&v===0))throw Error('No finite physical solution under this template’s assumptions');
 return {variable:k,value:v,unit:(spec.vars as Record<string,string>)[k],values:{...x,[k]:v},alternatives,assumption:spec.assumption};
}
