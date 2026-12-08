// Undo stores only changed preimages, with original ordering for exact restoration.
// Patient bucket preimages are compared per visit, not duplicated wholesale.
const visit=r=>JSON.stringify([String(r[2]??'').trim(),String(r[8]??'').trim().toUpperCase()]);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const copy=v=>structuredClone(v);
const byId=rows=>new Map(rows.map(r=>[r.id,r]));
export function compactImportUndo(before,after){
 const modules={};
 for(const [module,oldList] of Object.entries(before)){
  const newList=after[module]||[];if(equal(oldList,newList))continue;
  const oldMap=byId(oldList),newMap=byId(newList);
  const patch={order:oldList.map(r=>r.id),remove:newList.filter(r=>!oldMap.has(r.id)).map(r=>r.id),restore:[]};
  for(const old of oldList){const current=newMap.get(old.id);if(equal(old,current))continue;
   if(module!=='patient-buckets'){patch.restore.push(copy(old));continue;}
   const oldRows=new Map(old.rows.map(r=>[visit(r),r])),currentRows=new Map((current?.rows||[]).map(r=>[visit(r),r]));
   const {rows,...meta}=old;
   patch.restore.push({id:old.id,meta:copy(meta),order:rows.map(visit),restore:rows.filter(r=>!equal(r,currentRows.get(visit(r)))).map(copy),remove:[...currentRows.keys()].filter(k=>!oldRows.has(k))});
  }
  modules[module]=patch;
 }
 return {version:2,modules};
}
export function restoreImportUndo(undo,current){
 if(undo?.version!==2||!undo.modules)throw Error('Riwayat pembatalan tidak valid.');
 const restored={};
 for(const [module,patch] of Object.entries(undo.modules)){
  const map=byId(current[module]||[]);for(const id of patch.remove)map.delete(id);
  for(const old of patch.restore){if(module!=='patient-buckets'){map.set(old.id,copy(old));continue;}
   const rows=new Map((map.get(old.id)?.rows||[]).map(r=>[visit(r),r]));for(const k of old.remove)rows.delete(k);for(const r of old.restore)rows.set(visit(r),copy(r));
   if(old.order.some(k=>!rows.has(k)))throw Error('Data pembatalan belum lengkap.');
   map.set(old.id,{...copy(old.meta),rows:old.order.map(k=>rows.get(k))});
  }
  if(patch.order.some(id=>!map.has(id)))throw Error('Riwayat pembatalan belum lengkap.');
  restored[module]=patch.order.map(id=>map.get(id));
 }
 return restored;
}
