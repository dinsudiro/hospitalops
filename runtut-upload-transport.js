export function splitUploadText(text,size=192*1024){
 const parts=[];for(let from=0;from<text.length;){let end=Math.min(from+size,text.length);if(end<text.length&&/[\uD800-\uDBFF]/.test(text[end-1]))end--;if(end<=from)throw Error('Ukuran bagian tidak valid.');parts.push(text.slice(from,end));from=end;}return parts;
}
export async function prepareUpload(changes,patientCount=0){const text=JSON.stringify(changes),hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)),id=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');return {id,parts:splitUploadText(text),patientCount,createdAt:new Date().toISOString()};}
export async function transmitUpload(job,api,onProgress=()=>{}){
 if(await api.committed(job.id)){onProgress({phase:'done',sent:job.parts.length,total:job.parts.length});return;}
 const existing=new Set(await api.parts(job.id));
 for(let i=0;i<job.parts.length;i++){
  if(!existing.has(i))await api.write(job.id,i,job.parts[i]);
  onProgress({phase:'transfer',sent:i+1,total:job.parts.length,patientCount:job.patientCount});
 }
 onProgress({phase:'commit',sent:job.parts.length,total:job.parts.length,patientCount:job.patientCount});
 await api.finish(job.id,job.parts.length);
 onProgress({phase:'done',sent:job.parts.length,total:job.parts.length,patientCount:job.patientCount});
}
