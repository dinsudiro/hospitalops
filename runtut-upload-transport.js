export function splitUploadText(text,size=192*1024){
 const parts=[];for(let from=0;from<text.length;){let end=Math.min(from+size,text.length);if(end<text.length&&/[\uD800-\uDBFF]/.test(text[end-1]))end--;if(end<=from)throw Error('Ukuran bagian tidak valid.');parts.push(text.slice(from,end));from=end;}return parts;
}
export async function prepareUpload(changes,patientCount=0){const text=JSON.stringify(changes),hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)),id=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');return {id,parts:splitUploadText(text),patientCount,createdAt:new Date().toISOString()};}
export async function transmitUpload(job,api,onProgress=()=>{}){
 if(await api.committed(job.id)){onProgress({phase:'done',sent:job.parts.length,total:job.parts.length});return;}
 const existing=new Set(await api.parts(job.id));
 for(let i=0;i<job.parts.length;i++){
  if(!existing.has(i))await api.write(job.id,i,job.parts[i],job.sourceRanges?.[i],job.hashes?.[i]);
  onProgress({phase:'transfer',sent:i+1,total:job.parts.length,patientCount:job.patientCount});
 }
 onProgress({phase:'commit',sent:job.parts.length,total:job.parts.length,patientCount:job.patientCount});
 await api.finish(job.id,job.parts.length,job.hashes);
 onProgress({phase:'done',sent:job.parts.length,total:job.parts.length,patientCount:job.patientCount});
}

const digest=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),v=>v.toString(16).padStart(2,'0')).join('');
export async function prepareBoundedUpload(changes,patientCount=0,{id,createdAt,onProgress=()=>{}}={}){
 if(!Array.isArray(changes)||!changes.length)throw Error('Tidak ada perubahan untuk disimpan.');
 const parts=[];let rows=[],length=2;
 for(let i=0;i<changes.length;i++){
  const text=JSON.stringify(changes[i]);
  if(rows.length&&(length+text.length+1>192*1024||rows.length>=500)){parts.push('['+rows.join(',')+']');rows=[];length=2;}
  rows.push(text);length+=text.length+1;
 }
 if(rows.length)parts.push('['+rows.join(',')+']');
 const hashes=[];for(let i=0;i<parts.length;i++){hashes.push(await digest(parts[i]));onProgress({phase:'prepare',sent:i+1,total:parts.length,patientCount});}
 return {version:2,id:id||await digest(JSON.stringify(hashes)),parts,hashes,patientCount,createdAt:createdAt||new Date().toISOString()};
}
export async function upgradeUpload(job,onProgress=()=>{}){
 if(job.version===2)return job;
 const text=job.parts.join('');if(await digest(text)!==job.id)throw Error('Integritas antrean upload tidak cocok. File sumber perlu diunggah ulang.');
 const next=await prepareBoundedUpload(JSON.parse(text),job.patientCount,{id:job.id,createdAt:job.createdAt,onProgress});
 const points=s=>{let n=0;for(const c of s)n++;return n;};
 const ranges=[];let global=1,partIndex=0,partStart=0,exact=true;
 for(const batch of next.parts){const inner=batch.slice(1,-1),end=global+inner.length,segments=[];
  if(text.slice(global,end)!==inner){exact=false;break;}
  while(partIndex<job.parts.length&&partStart+job.parts[partIndex].length<=global){partStart+=job.parts[partIndex].length;partIndex++;}
  let position=global,index=partIndex,base=partStart;
  while(position<end){const original=job.parts[index],from=position-base,to=Math.min(original.length,end-base);segments.push({index,start:points(original.slice(0,from))+1,length:points(original.slice(from,to))});position=base+to;if(position<end){base+=original.length;index++;}}
  ranges.push(segments);global=end+1;
 }
 if(exact&&ranges.length===next.parts.length)next.sourceRanges=ranges;
 return next;
}
