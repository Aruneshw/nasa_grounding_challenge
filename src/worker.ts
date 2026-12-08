import {simulate} from './physics';
self.onmessage=({data})=>{try{self.postMessage({id:data.id,result:simulate(data.network)});}catch(error){self.postMessage({id:data.id,error:String(error)});}};
