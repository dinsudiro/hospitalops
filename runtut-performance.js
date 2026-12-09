// Small reference-keyed caches. Inputs are replaced by the existing mutation paths.
export function memoizeBounded(compute,limit=4){
 const entries=[];
 return (...args)=>{const i=entries.findIndex(e=>e.args.length===args.length&&e.args.every((v,k)=>Object.is(v,args[k])));if(i>=0){const [e]=entries.splice(i,1);entries.unshift(e);return e.value;}const value=compute(...args);entries.unshift({args,value});if(entries.length>limit)entries.pop();return value;};
}
export function delayedTask(delay=220){let timer;return task=>{clearTimeout(timer);timer=setTimeout(task,delay);};}
