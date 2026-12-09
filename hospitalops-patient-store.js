import {visitKey,hashKey,clean} from './hospitalops-patient-model.js?v=20261209-smooth1';

// Older imports used different bucket hashes. Identity belongs to the visit,
// never to the bucket containing it. Prefer the expanded source on legacy reads.
export function uniquePatientRows(rows){
 const visits=new Map();
 for(const row of rows){
  if(!clean(row[2])||!clean(row[8]))throw Error('Registrasi dan unit kunjungan wajib terisi.');
  const key=visitKey(row),old=visits.get(key);
  if(!old||row.length>=old.length)visits.set(key,row);
 }
 return [...visits.values()];
}
export function mergePatientBuckets(buckets,incoming,{replace=false}={}){
 const visits=new Map(uniquePatientRows(replace?[]:buckets.flatMap(b=>b.rows||[])).map(r=>[visitKey(r),r]));
 const seen=new Set();
 for(const row of incoming){
  const key=visitKey(row);
  if(!clean(row[2])||!clean(row[8])||seen.has(key))throw Error('Upload memiliki kunjungan ganda atau identitas tidak lengkap.');
  seen.add(key);visits.set(key,row);
 }
 const grouped=new Map();
 for(const row of visits.values()){
  const id=hashKey(visitKey(row));
  if(!grouped.has(id))grouped.set(id,{id,rows:[]});
  grouped.get(id).rows.push(row);
 }
 return [...grouped.values()].sort((a,b)=>a.id.localeCompare(b.id));
}
