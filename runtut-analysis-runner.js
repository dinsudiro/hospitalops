// A worker owns one data revision; edits send configuration only, not all rows.
export function createAnalysisRunner(notify,{workerFactory=()=>new Worker(new URL('./runtut-analysis-worker.js?v=20261209-smooth1',import.meta.url),{type:'module'}),available=typeof Worker!=='undefined'}={}){
 let worker=null,source=null,revision=0,serial=0,failed=false;const jobs=new Map();
 function terminate(){worker?.terminate();worker=null;source=null;revision++;jobs.clear();}
 function request(rows,config,dashboard){
  if(!available||failed)return undefined;
  if(!worker){try{worker=workerFactory();worker.onmessage=({data})=>{if(data.revision!==revision)return;const job=[...jobs.values()].find(j=>j.id===data.id);if(!job)return;if(data.error){failed=true;terminate();notify();return;}job.result=data.result;notify();};worker.onerror=()=>{failed=true;terminate();notify();};}catch{failed=true;return undefined;}}
  if(rows!==source){source=rows;revision++;jobs.clear();worker.postMessage({type:'source',revision,rows});}
  const key=JSON.stringify([config,dashboard]);if(jobs.has(key))return jobs.get(key).result??null;
  const id=++serial;jobs.set(key,{id});if(jobs.size>32)jobs.delete(jobs.keys().next().value);worker.postMessage({type:'calculate',revision,id,config,dashboard});return null;
 }
 return {request,reset:terminate};
}
