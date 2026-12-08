import {solve} from './solver';
self.onmessage=({data})=>{try{self.postMessage({id:data.id,run:solve(data.circuit,data.scenario)});}catch(e){self.postMessage({id:data.id,error:String(e)});}};
