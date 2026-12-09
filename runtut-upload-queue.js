// Private, organization/account-scoped recovery queue. Nothing here is a report source.
const database='runtut-upload-queue';
async function connect(){if(!globalThis.indexedDB)throw Error('Penyimpanan antrean upload tidak tersedia di browser ini.');return new Promise((resolve,reject)=>{const r=indexedDB.open(database,1);r.onupgradeneeded=()=>r.result.createObjectStore('jobs');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function transaction(mode,run){const db=await connect();try{return await new Promise((resolve,reject)=>{const tx=db.transaction('jobs',mode),store=tx.objectStore('jobs');let result;run(store,value=>result=value);tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Antrean upload belum tersimpan.'));});}finally{db.close();}}
export const uploadQueue={
 async meta(scope){return transaction('readonly',(s,set)=>{s.get(scope).onsuccess=e=>set(e.target.result||null)});},
 async get(scope){return transaction('readonly',(s,set)=>{s.get(scope+':payload').onsuccess=e=>set(e.target.result||null)});},
 async put(scope,job){try{return await transaction('readwrite',s=>{s.put({id:job.id,count:job.parts.length,createdAt:job.createdAt,patientCount:job.patientCount},scope);s.put(job,scope+':payload');});}catch{throw Error('Antrean upload belum dapat disimpan di perangkat. Periksa ruang penyimpanan browser lalu coba kembali.');}},
 async remove(scope){return transaction('readwrite',s=>{s.delete(scope);s.delete(scope+':payload');});}
};
