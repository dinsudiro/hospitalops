import {discardQueuedUpload} from './runtut-upload-recovery.js?v=20261211-cancel1';
import {visitFields,visitRecord,visitRow,visitEntry,valueRecord,valueRow,bucketRows} from './hospitalops-patient-row-adapter.js?v=20261209-smooth1';
import {uploadQueue} from './runtut-upload-queue.js?v=20261209-rows1';
import {prepareBoundedUpload,upgradeUpload,transmitUpload,splitUploadText} from './runtut-upload-transport.js?v=20261209-uploadv2';
import { createClient } from './supabase-sdk-2.119.0.mjs';
import {createAuth} from './hospitalops-auth.js?v=20261211-read-cursor1';
import { supabaseUrl, publishableKey } from './supabase-config.js';

const client = createClient(supabaseUrl, publishableKey, {
  auth: { storageKey: 'hospitalops-supabase-auth', flowType: 'pkce' }
});
const auth=createAuth(client);
function unwrap({data, error}) {
  if (error) throw error;
  return data;
}
export const watchUser=auth.watch;
export const login=auth.login;
export const register=auth.register;
export const logout=auth.logout;
export const resetPassword=auth.resetPassword;
export const updatePassword=auth.updatePassword;
export const resendConfirmation=auth.resend;
export async function listOrganizations(uid) {
  return unwrap(await client.from('hospitalops_members')
    .select('role,workspace:hospitalops_workspaces(id,name)').eq('user_id',uid))
    .filter(member=>member.workspace).map(member=>({...member.workspace,role:member.role})).sort((a,b)=>a.name.localeCompare(b.name));
}
export async function createOrganization(uid, name) {
  return unwrap(await client.rpc('hospitalops_create_workspace',{workspace_name:name}));
}
async function membership(uid,id) {
  return unwrap(await client.from('hospitalops_members').select('role,workspace:hospitalops_workspaces(name)')
    .eq('workspace_id',id).eq('user_id',uid).maybeSingle());
}
export async function joinOrganization(uid,id) {
  if (!(await membership(uid,id))) throw new Error('Organisasi tidak ditemukan atau UID Anda belum ditambahkan.');
}
export async function grantManager(id,uid) {
  unwrap(await client.from('hospitalops_members').insert({workspace_id:id,user_id:uid,role:'manager'}));
}

export function entriesFromData(data) {
  const entries=new Map();
  for(const [module,rows] of Object.entries(data.records)){
    if(module==='patient-buckets'){for(const bucket of rows)for(const row of bucket.rows||[])entries.set(visitEntry(row),visitRecord(row));continue;}
    if(module==='patient-extra-buckets'){for(const bucket of rows)for(const row of bucket.rows||[])entries.set('value~'+row.id,valueRecord(row));continue;}
    for(const row of rows)entries.set('record~'+module+'~'+row.id,row);
  }
  for(const row of data.ads)entries.set('ad~'+row.id,row);
  for(const [month,values] of Object.entries(data.leadCosts)){
    for(const [campaign,cost] of Object.entries(values))entries.set('cost~'+month+'~'+campaign,cost);
  }
  for(const key of ['disabled','custom','email','emailOn','patients'])entries.set('settings~'+key,data[key]);
  return entries;
}
function emptyData() {
  return {records:{},ads:[],leadCosts:{},disabled:[],custom:[],email:'',emailOn:false,patients:{out:[],in:[]}};
}
export async function loadOrganization(id,uid,attempt=0,{deferPatients=false}={}) {
  const member=await membership(uid,id);
  if(!member?.workspace)throw new Error('Akses organisasi belum tersedia.');
  const pendingUpload=uploadQueue.meta(uid+':'+id).catch(()=>null);
  const data=emptyData(),baseline=new Map();
  let after=null;
  for(;;){
    let request=client.from('hospitalops_entries').select('entry_id,payload,version')
      .eq('workspace_id',id).not('entry_id','like','upload~%').not('entry_id','like','archive~%').not('entry_id','like','record~patient-dedup-backups~%').not('entry_id','like','record~analysis-scope-ref-backups~%').not('entry_id','like','record~patient-imports~%').not('entry_id','like','record~patient-buckets~%').not('entry_id','like','record~patient-extra-buckets~%').order('entry_id').limit(500);
    if(after!==null)request=request.gt('entry_id',after);
    const items=unwrap(await request);
    for(const {entry_id,payload:value,version} of items){
      const [kind,key,sub]=entry_id.split('~');
      baseline.set(entry_id,version);
      if(key==='patient-buckets'||key==='patient-extra-buckets')continue;
      if(kind==='record'&&/^[a-z0-9-]+$/.test(key)&&/^[a-z0-9-]+$/.test(sub)&&value?.id===sub)(data.records[key]??=[]).push(value);
      if(kind==='ad'&&value?.id===key)data.ads.push(value);
      if(kind==='cost'&&/^\d{4}-\d{2}$/.test(key)&&/^[a-z0-9-]+$/.test(sub)&&Number.isFinite(value))(data.leadCosts[key]??={})[sub]=value;
      if(kind==='settings'&&['disabled','custom','email','emailOn','patients'].includes(key))data[key]=value;
    }
    if(items.length<500)break;
    after=items.at(-1).entry_id;
  }
  const workspace={id,uid,name:member.workspace.name,role:member.role,data,baseline,patientsReady:false};
  workspace.uploadPending=await pendingUpload;
  if(!deferPatients){await loadOrganizationPatients(workspace);await loadPatientImportHistory(workspace);}
  return workspace;
}
export async function previewPatientImport(workspace,rows,signal){
 const totals={added:0,existing:0};
 for(let offset=0;offset<rows.length;offset+=2000){
  signal.throwIfAborted();
  const incoming=rows.slice(offset,offset+2000).map(row=>({registration:row[2],unit:row[8]}));
  const result=unwrap(await client.rpc('hospitalops_preview_import',{
   target_workspace:workspace.id,incoming
  }).abortSignal(signal));
  totals.added+=result.added;
  totals.existing+=result.existing;
 }
 return totals;
}
export async function loadFilteredPatientPage(workspace,before,filters,signal){
 const request=client.rpc('hospitalops_patient_cursor_page',{target_workspace:workspace.id,before_id:before,filters});
 return unwrap(await (signal?request.abortSignal(signal):request));
}
export async function loadPartnerStatistics(workspace,{from,to,page,signal}){
 const request=client.rpc('hospitalops_partner_statistics',{
  target_workspace:workspace.id,discharged_from:from,discharged_to:to,page_number:page
 });
 return unwrap(await (signal?request.abortSignal(signal):request));
}
export async function loadPartnerVisitPage(workspace,{partner,from,to,page,signal}){
 const request=client.rpc('hospitalops_partner_visit_page',{
  target_workspace:workspace.id,partner_name:partner,discharged_from:from,discharged_to:to,page_number:page
 });
 return unwrap(await (signal?request.abortSignal(signal):request));
}
export async function loadRfmSummary(workspace,{defaults,categories},partner=null){
 return unwrap(await client.rpc('hospitalops_rfm_summary',{
  target_workspace:workspace.id,default_rule:defaults,category_rules:categories,quality_payer:partner
 }));
}
export async function loadOverviewGroups(workspace){
 return unwrap(await client.rpc('hospitalops_overview_summary',{target_workspace:workspace.id}));
}
export async function loadPatientTotals(workspace){
 return unwrap(await client.rpc('hospitalops_patient_totals',{target_workspace:workspace.id,filters:{}}));
}

export async function loadOrganizationPatients(workspace,onProgress=()=>{},signal){
 if(workspace.patientsReady)return workspace;
 if(workspace.patientLoading)return workspace.patientLoading;
 workspace.patientLoading=readPatientData(workspace,onProgress,signal).then(()=>workspace).finally(()=>{workspace.patientLoading=null;});
 return workspace.patientLoading;
}
export async function loadPatientImportHistory(workspace){
 if(workspace.importHistoryReady)return;
 if(!workspace.importHistoryLoading){
  workspace.importHistoryLoading=(async()=>{
   const entries=unwrap(await client.from('hospitalops_entries').select('entry_id,payload,version')
    .eq('workspace_id',workspace.id).like('entry_id','record~patient-imports~%').order('entry_id'));
   workspace.data.records['patient-imports']=entries.map(entry=>entry.payload);
   for(const entry of entries)workspace.baseline.set(entry.entry_id,entry.version);
   workspace.importHistoryReady=true;
  })().finally(()=>{workspace.importHistoryLoading=null;});
 }
 await workspace.importHistoryLoading;
}
async function readPatientData(workspace,onProgress,signal,attempt=0){
 const {id}=workspace,data=emptyData(),baseline=new Map();
 const read=async request=>{
  signal?.throwIfAborted();
  const result=await (signal?request.abortSignal(signal):request);
  signal?.throwIfAborted();
  return unwrap(result);
 };
 const revision=()=>read(client.from('hospitalops_entries').select('version').eq('workspace_id',id).eq('entry_id','system~patient-row-revision').maybeSingle());
 const startRevision=(await revision())?.version||0;
  const visits=[],pageSize=1000,visitSelect=['version','source_length',...visitFields].join(',');
  let afterId=null;
  for(;;){
   let request=client.from('hospitalops_patient_visits').select('id,'+visitSelect).eq('workspace_id',id).order('id').limit(pageSize);
   if(afterId!==null)request=request.gt('id',afterId);
   const list=await read(request);
   for(const record of list){const row=visitRow(record);visits.push(row);baseline.set(visitEntry(row),record.version);}
   onProgress({loaded:visits.length});
   if(list.length<pageSize)break;
   afterId=list.at(-1).id;
  }
  data.records['patient-buckets']=bucketRows(visits);
  const values=[];let entityAfter=null;
  for(;;){let q=client.from('hospitalops_patient_values').select('entity_key,field_values,details,version').eq('workspace_id',id).order('entity_key').limit(500);if(entityAfter!==null)q=q.gt('entity_key',entityAfter);const list=await read(q);for(const record of list){values.push(valueRow(record));baseline.set('value~'+record.entity_key,record.version);}if(list.length<500)break;entityAfter=list.at(-1).entity_key;}
  data.records['patient-extra-buckets']=bucketRows(values,'extra-');
  if(((await revision())?.version||0)!==startRevision){if(attempt<1)return readPatientData(workspace,onProgress,signal,attempt+1);throw Error('Data pasien sedang diperbarui. Buka ulang organisasi setelah upload selesai.');}
  Object.assign(workspace.data.records,data.records);for(const [key,version] of baseline)workspace.baseline.set(key,version);
  workspace.patientsReady=true;
}

export async function saveModuleVisibility(workspace){
 const id='settings~disabled';
 const change={id,version:workspace.baseline.get(id)??null,action:'write',payload:workspace.data.disabled};
 const result=await client.rpc('hospitalops_apply_patient_changes',{target_workspace:workspace.id,changes:[change]});
 if(result.error?.code==='40001')throw Object.assign(new Error('Pengaturan modul berubah di sesi lain. Buka ulang workspace lalu coba lagi.'),{code:'hospitalops/conflict'});
 unwrap(result);
 workspace.baseline.set(id,(change.version??0)+1);
}

export const patientRecordKeys=['patient-buckets','patient-extra-buckets','patient-imports'];
export function withoutPatientRecords(data){
 const records={...data.records};
 for(const key of patientRecordKeys)delete records[key];
 return {...data,records};
}

export async function saveChanges(workspace,before,{resumable=false,onProgress=()=>{},patientCount=0,metadataOnly=false}={}) {
  const prior=entriesFromData(before),next=entriesFromData(metadataOnly?withoutPatientRecords(workspace.data):workspace.data);
  const ids=[...new Set([...prior.keys(),...next.keys()])].filter(id=>JSON.stringify(prior.get(id))!==JSON.stringify(next.get(id)));
  if(!ids.length)return;
  const changes=ids.map(id=>({
    id, version:workspace.baseline.get(id)??null,
    ...(next.has(id)?{action:'write',payload:next.get(id)}:{action:'delete'})
  }));
  let result;
  if(resumable){
    const scope=queueScope(workspace);if(await uploadQueue.meta(scope))throw Error('Ada upload tertunda. Tutup dialog dan pilih Lanjutkan upload tertunda sebelum mengunggah data lain.');
    onProgress({phase:'prepare',sent:0,total:0});const job=await prepareBoundedUpload(changes,patientCount,{onProgress});await uploadQueue.put(scope,job);workspace.uploadPending={id:job.id,count:job.parts.length,patientCount};
    await transmitUpload(job,stageApi(workspace,job.version,job.serverImport),onProgress);
    await uploadQueue.remove(scope);workspace.uploadPending=null;result={data:null,error:null};
  }else result=await client.rpc('hospitalops_apply_patient_changes',{target_workspace:workspace.id,changes});
  if(result.error?.code==='40001'){
    throw Object.assign(new Error('Data ini berubah di sesi lain. Buka ulang workspace lalu coba lagi.'),{code:'hospitalops/conflict'});
  }
  unwrap(result);
  workspace.patientList=null;
  for(const change of changes){
    if(change.action==='delete')workspace.baseline.delete(change.id);
    else workspace.baseline.set(change.id,(change.version??0)+1);
  }
}

export async function manageStaffAccounts(body){
 const {data,error}=await client.functions.invoke('hospitalops-accounts',{body});
 if(error){let detail;try{detail=await error.context?.json()}catch{}throw Object.assign(new Error(detail?.error?.message||'Layanan akun staf belum aktif.'),{code:detail?.error?.code||'accounts_unavailable'});}
 if(data?.error)throw new Error(data.error.message);return data;
}

export async function saveServerPatientImport(workspace,{rows,header,custom,metadata},onProgress){
 const scope=queueScope(workspace);
 if(await uploadQueue.meta(scope))throw Error('Ada upload tertunda. Lanjutkan atau batalkan antrean sebelum mengunggah lagi.');
 const revision=unwrap(await client.from('hospitalops_entries').select('version')
  .eq('workspace_id',workspace.id).eq('entry_id','system~patient-row-revision').maybeSingle());
 const changes=[{id:'import',payload:{...header,revision:revision?.version??0}},...metadata];
 for(const row of rows)changes.push({id:visitEntry(row),payload:visitRecord(row)});
 for(const [entity,values] of custom)changes.push({id:'value~'+entity,payload:values});
 const job={...await prepareBoundedUpload(changes,rows.length,{onProgress}),serverImport:true};
 await uploadQueue.put(scope,job);
 workspace.uploadPending={id:job.id,count:job.parts.length,patientCount:rows.length};
 await transmitUpload(job,stageApi(workspace,2,true),onProgress);
 await uploadQueue.remove(scope);
 workspace.uploadPending=null;
}
export async function undoServerPatientImport(workspace,importId){
 const result=await client.rpc('hospitalops_undo_import',{target_workspace:workspace.id,import_id:importId});
 if(result.error?.code==='40001')throw Error('Data atau referensi telah berubah setelah impor. Undo ditolak agar perubahan baru tetap tersimpan.');
 unwrap(result);
}
function queueScope(workspace){if(!workspace.uid)throw Error('Identitas akun upload belum tersedia. Buka ulang organisasi.');return workspace.uid+':'+workspace.id;}
function stageApi(workspace,version=1,serverImport=false){
 const suffix=version===2?'batch-':'part-';
 const entryId=(id,kind,i)=>'upload~'+id+'~'+kind+String(i).padStart(10,'0');
 const repack=async(id,index,ranges,hash)=>unwrap(await client.rpc('hospitalops_repack_upload_batch',{
  target_workspace:workspace.id,target_upload:id,batch_index:index,source_ranges:ranges,expected_hash:hash
 }).abortSignal(AbortSignal.timeout(20000)));
 async function writePart(id,kind,index,text){
  const entry_id=entryId(id,kind,index);
  const result=await client.rpc('hospitalops_save_entries',{target_workspace:workspace.id,changes:[
   {id:entry_id,version:null,action:'write',payload:{index,text}}
  ]}).abortSignal(AbortSignal.timeout(20000));
  if(result.error?.code==='40001'){
   const existing=unwrap(await client.from('hospitalops_entries').select('payload')
    .eq('workspace_id',workspace.id).eq('entry_id',entry_id).maybeSingle().abortSignal(AbortSignal.timeout(20000)));
   if(existing?.payload?.text===text)return;
  }
  unwrap(result);
 }
 return {
  async committed(id,signal){let request=client.from('hospitalops_entries').select('payload').eq('workspace_id',workspace.id).eq('entry_id','upload~'+id+'~receipt').maybeSingle();if(signal)request=request.abortSignal(signal);const value=unwrap(await request);return value?.payload?.committed===true;},
  async parts(id){const out=[];let after=null;for(;;){let q=client.from('hospitalops_entries').select('entry_id').eq('workspace_id',workspace.id).like('entry_id','upload~'+id+'~'+suffix+'%').order('entry_id').limit(500);if(after)q=q.gt('entry_id',after);const list=unwrap(await q);for(const r of list)out.push(Number(r.entry_id.split(suffix)[1]));if(list.length<500)break;after=list.at(-1).entry_id;}return out;},
  async write(id,index,text,ranges,hash){
   if(version===2&&ranges&&await repack(id,index,ranges,hash))return;
   if(version!==2||new TextEncoder().encode(text).byteLength<=256*1024){
    await writePart(id,suffix,index,text);
    return;
   }
   // The current finalizer consumes a complete batch. Rebuild it from bounded requests
   // in the existing private staging area, preserving the original batch hash and ID.
   const pieces=splitUploadText(text.slice(1,-1),48*1024);
   const first=1000000000+index*4096;
   if(pieces.length>=4096||first+pieces.length>2147483647)throw Error('Bagian upload terlalu besar untuk dipulihkan.');
   const sources=[];
   for(const [offset,piece] of pieces.entries()){
    const partIndex=first+offset;
    await writePart(id,'part-',partIndex,piece);
    sources.push({index:partIndex,start:1,length:[...piece].length});
   }
   if(!await repack(id,index,sources,hash))throw Error('Bagian upload belum lengkap. Lanjutkan upload tertunda untuk mencoba lagi.');
  },
  async finish(id,count,hashes){const result=await client.rpc(serverImport?'hospitalops_commit_import':version===2?'hospitalops_finish_upload_v2':'hospitalops_finish_upload',version===2?{target_workspace:workspace.id,target_upload:id,batch_hashes:hashes}:{target_workspace:workspace.id,target_upload:id,part_count:count});if(result.error?.code==='40001')throw Object.assign(new Error('Data organisasi berubah selama upload. Batalkan antrean, buka ulang organisasi, lalu unggah kembali agar perubahan terbaru tetap aman.'),{code:'hospitalops/conflict'});unwrap(result);}
 };
}
export async function resumePatientUpload(workspace,{onProgress=()=>{}}={}){
 const scope=queueScope(workspace);let job=await uploadQueue.get(scope);if(!job)throw Error('Antrean upload tidak ditemukan di perangkat ini.');
 if(await stageApi(workspace).committed(job.id)){await uploadQueue.remove(scope);workspace.uploadPending=null;return;}
 if(job.version!==2){onProgress({phase:'upgrade',sent:0,total:job.parts.length});job=await upgradeUpload(job,onProgress);await uploadQueue.put(scope,job);workspace.uploadPending={id:job.id,count:job.parts.length,patientCount:job.patientCount};}
 await transmitUpload(job,stageApi(workspace,job.version,job.serverImport),onProgress);await uploadQueue.remove(scope);workspace.uploadPending=null;
}

export async function discardPatientUpload(workspace,options={}){
 const scope=queueScope(workspace),result=await discardQueuedUpload({meta:()=>uploadQueue.meta(scope),committed:(id,signal)=>stageApi(workspace).committed(id,signal),cancel:async(id,signal)=>unwrap(await client.rpc('hospitalops_cancel_upload',{target_workspace:workspace.id,target_upload:id}).abortSignal(signal)),remove:()=>uploadQueue.remove(scope)},options);
 workspace.uploadPending=null;return result;
}

export async function mfaStatus(verifiedUser){
 const level=unwrap(await client.auth.mfa.getAuthenticatorAssuranceLevel());
 if(Array.isArray(verifiedUser?.factors)){
  const verified=verifiedUser.factors.filter(f=>f.status==='verified');
  return {...level,nextLevel:verified.length?'aal2':level.nextLevel,factors:verified.filter(f=>f.factor_type==='totp')};
 }
 const factors=unwrap(await client.auth.mfa.listFactors());
 return {...level,factors:(factors.totp||[]).filter(f=>f.status==='verified')};
}
export async function enrollMfa(){return unwrap(await client.auth.mfa.enroll({factorType:'totp',friendlyName:'runtut '+new Date().toISOString().slice(0,19)}));}
export async function verifyMfa(factorId,code){if(!/^\d{6}$/.test(String(code||'').trim()))throw Error('Masukkan 6 digit kode autentikator.');return unwrap(await client.auth.mfa.challengeAndVerify({factorId,code:String(code).trim()}));}
