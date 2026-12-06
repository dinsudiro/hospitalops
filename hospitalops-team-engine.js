import {visitKey,patientKey} from './hospitalops-patient-model.js?v=20261125-flex1';
import {volumeContribution} from './hospitalops-target-engine.js?v=20261206-careclass1';
export const splitKey=row=>visitKey(row);
export function allocationBucket(key,prefix='team-split-'){let hash=2166136261;for(const c of key)hash=Math.imul(hash^c.charCodeAt(0),16777619);return prefix+((hash>>>0)%32)}
export const allocationFor=(buckets,row)=>buckets.find(b=>b.id===allocationBucket(splitKey(row)))?.values?.[splitKey(row)]||null;
export function validateShares(shares,members,primaryPicId,{old=null}={}){
 if(!Array.isArray(shares)||!shares.length||shares.length>8)throw Error('Pilih 1–8 PIC dalam pembagian.');
 const ids=new Set(),result=shares.map(s=>{const member=members.find(m=>m.id===s.picId);if(!member)throw Error('PIC tidak tersedia.');if(member.active===false&&!old?.shares?.some(p=>p.picId===s.picId))throw Error('PIC nonaktif hanya dapat dipertahankan pada pembagian lama.');if(ids.has(s.picId))throw Error('PIC yang sama tidak boleh dipilih dua kali.');ids.add(s.picId);
 const percent=String(s.percent??'').trim().replace(',','.');if(!/^\d+(?:\.\d{1,2})?$/.test(percent))throw Error('Persentase harus angka dengan maksimal 2 desimal.');const bp=Math.round(Number(percent)*100);if(bp<=0||bp>10000)throw Error('Persentase PIC harus lebih dari 0 hingga 100.');return {picId:member.id,bp,name:member.name,username:member.username||'',userId:member.userId||''}});
 if(result.reduce((s,p)=>s+p.bp,0)!==10000)throw Error('Total pembagian kontribusi harus tepat 100%.');
 if(!ids.has(primaryPicId))throw Error('PIC utama penanganan harus menjadi peserta pembagian.');return result;
}
export function allocationStatus(allocation,row,members){
 if(!allocation||allocation.cleared)return 'unassigned';if(allocation.patientKey!==patientKey(row))return 'identityMismatch';
 try{validateShares((allocation.shares||[]).map(s=>({picId:s.picId,percent:s.bp/100})),members,allocation.primaryPicId,{old:allocation});return 'valid'}catch{return 'invalid'}
}
// Largest remainder allocation conserves every cent, including negative corrections.
export function splitRevenue(amount,shares){
 if(amount===null)return shares.map(s=>({picId:s.picId,amount:null}));const cents=Math.round(Math.abs(amount)*100),sign=amount<0?-1:1;
 const parts=shares.map(s=>{const exact=cents*s.bp/10000;return {picId:s.picId,cents:Math.floor(exact),remainder:exact-Math.floor(exact)}});let remaining=cents-parts.reduce((s,p)=>s+p.cents,0);
 const order=[...parts].sort((a,b)=>b.remainder-a.remainder||a.picId.localeCompare(b.picId));for(let i=0;i<remaining;i++)order[i%order.length].cents++;
 return parts.map(p=>({picId:p.picId,amount:sign*p.cents/100}));
}
function metric(){return {handled:0,volume:0,revenue:0,missingVolume:0,missingRevenue:0,volumeExcluded:0,entries:[],services:new Map()}}
export function teamContributions(report,{members=[],allocations=[],targets=[],unit='kunjungan',indicatorId='',resolveAllocation=null}={}){
 const people=new Map(members.map(m=>[m.id,{...metric(),id:m.id,member:m}])),eligible=metric(),unassigned=metric(),assigned=metric(),issues=[],items=[];
 for(const entry of report.entries){const rule=report.metrics.find(m=>m.id===entry.id)?.rule;if(entry.status!=='allocated'||!rule){issues.push(entry);continue}if((rule.unit||'kunjungan')!==unit||indicatorId&&entry.id!==indicatorId)continue;
  const contribution=volumeContribution(entry.row,rule),allocation=resolveAllocation?resolveAllocation(entry.row):allocationFor(allocations,entry.row),status=allocationStatus(allocation,entry.row,members),value=contribution.value,item={...entry,key:splitKey(entry.row),rule,contribution,allocation,allocationStatus:status};items.push(item);
  const update=(b,volume,revenue)=>{b.handled++;if(volume===null)b.missingVolume++;else b.volume+=volume;if(revenue===null)b.missingRevenue++;else b.revenue+=revenue;if(contribution.excluded)b.volumeExcluded++;b.entries.push(item)};
  const amount=entry.revenue===null?null:Math.round(entry.revenue*100)/100;update(eligible,value,amount);
  if(status!=='valid'){update(unassigned,value,amount);continue}update(assigned,value,amount);
  const revenueParts=splitRevenue(amount,allocation.shares);
  for(const share of allocation.shares){const p=people.get(share.picId),revenue=revenueParts.find(x=>x.picId===share.picId).amount,volume=value===null?null:value*share.bp/10000;if(!p)continue;
   update(p,volume,revenue);const s=p.services.get(entry.id)||{...metric(),id:entry.id,name:rule.name};update(s,volume,revenue);p.services.set(entry.id,s);
  }
 }
 const list=[...people.values()].map(p=>{const t=targets.find(t=>t.picId===p.id&&t.unit===unit&&t.month===report.month)||{},targetVolume=t.volume??null,targetRevenue=t.revenue??null;return {...p,services:[...p.services.values()].sort((a,b)=>b.volume-a.volume||b.revenue-a.revenue||a.name.localeCompare(b.name)),targetVolume,targetRevenue,volumeAttainment:!indicatorId&&!p.missingVolume&&targetVolume>0?p.volume/targetVolume*100:null,revenueAttainment:!indicatorId&&!p.missingRevenue&&targetRevenue>0?p.revenue/targetRevenue*100:null}});
 return {people:list,eligible,assigned,unassigned,issues,items,unit,indicatorId};
}
export function sortTeam(people,sort='revenue'){const key={revenue:'revenue',volume:'volume',volumeTarget:'volumeAttainment',revenueTarget:'revenueAttainment'}[sort]||'revenue';return [...people].sort((a,b)=>{const x=a[key],y=b[key];return x===null||y===null?x===y?a.member.name.localeCompare(b.member.name):x===null?1:-1:y-x||a.member.name.localeCompare(b.member.name)})}
export function prepareAllocations(rows,values,{buckets=[],logs=[],members=[],actor='',at=new Date().toISOString(),unique=()=>crypto.randomUUID(),resolvePrevious=null}={}){
 if(!rows.length||rows.length>200)throw Error('Pilih 1–200 kunjungan.');if(new Set(rows.map(splitKey)).size!==rows.length)throw Error('Kunjungan terpilih berulang.');
 const prepared=rows.map(row=>{const key=splitKey(row),old=allocationFor(buckets,row)||resolvePrevious?.(row)||null,shares=values.clear?[]:validateShares(values.shares,members,values.primaryPicId,{old});const accountPicId=values.accountPicByKey?.[key]??values.accountPicId;if(accountPicId&&!members.some(m=>m.id===accountPicId))throw Error('PIC account tidak tersedia.');const account=members.find(m=>m.id===accountPicId);
  const next={key,patientKey:patientKey(row),primaryPicId:values.clear?'':values.primaryPicId,accountPicId:values.clear?'':accountPicId||'',accountPicName:account?.name||'',shares,note:String(values.note||'').trim(),cleared:!!values.clear,updatedAt:at,actor};if(next.note.length>700)throw Error('Catatan maksimal 700 karakter.');return {key,old,next}});
 const nextBuckets=new Map(buckets.map(b=>[b.id,{...b,values:{...(b.values||{})}}])),nextLogs=new Map(logs.map(b=>[b.id,{...b,items:[...(b.items||[])]}]));
 for(const {key,old,next} of prepared){const id=allocationBucket(key),bucket=nextBuckets.get(id)||{id,values:{}};bucket.values[key]=next;nextBuckets.set(id,bucket);const logId=allocationBucket(key,'team-history-'),log=nextLogs.get(logId)||{id:logId,items:[]};log.items.push({id:unique(),key,at,actor,before:old,after:next});nextLogs.set(logId,log)}
 return {buckets:[...nextBuckets.values()],logs:[...nextLogs.values()],count:prepared.length};
}
