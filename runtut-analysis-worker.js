import {analyze} from './hospitalops-analytics.js?v=20261209-smooth1';
let source=[],revision=0;
self.onmessage=({data})=>{
 if(data.type==='source'){source=data.rows;revision=data.revision;return;}
 if(data.revision!==revision)return;
 try{const result=analyze(source,data.config,data.dashboard);delete result.source;self.postMessage({id:data.id,revision,result});}
 catch(error){self.postMessage({id:data.id,revision,error:error.message});}
};
