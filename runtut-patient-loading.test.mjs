import fs from 'node:fs';import vm from 'node:vm';import path from 'node:path';import assert from 'node:assert/strict';
const reads=[],writes=[];let fail=false;
const row={registration:'1',unit:'IGD',source_length:29,patient_name:'Synthetic',admitted_on:'2026-01-01',discharged_on:'2026-01-01',total_billing:900,total_insurance:100,version:1};
const client={auth:{},from(table){const filters=[],q={select(...x){filters.push(['select',...x]);return q},eq(...x){filters.push(['eq',...x]);return q},not(...x){filters.push(['not',...x]);return q},like(...x){filters.push(['like',...x]);return q},order(){return q},limit(){return q},range(...x){filters.push(['range',...x]);return q},ilike(...x){filters.push(['ilike',...x]);return q},gt(){return q},maybeSingle(){return q},then(resolve,reject){reads.push({table,filters});let data=[],count=null,error=null;if(table==='hospitalops_members')data={role:'owner',workspace:{name:'Synthetic org'}};if(table==='hospitalops_entries'){if(filters.some(f=>f.includes('system~patient-row-revision')))data={version:1};else if(filters.some(f=>f[0]==='like'))data=[{entry_id:'record~patient-imports~history',payload:{id:'history',undo:{test:true}},version:3}];else data=[{entry_id:'settings~email',payload:'',version:1}];}if(table==='hospitalops_patient_visits'){if(fail)error={message:'interrupted'};else{data=[row];count=1;}}return Promise.resolve({data,count,error}).then(resolve,reject)}};return q},rpc(name,args){writes.push({name,args});return Promise.resolve({data:name==='hospitalops_patient_cursor_page'?{rows:[row],more:false}:null,error:null})}};
const context=vm.createContext({console,Date,Intl,URL,URLSearchParams,setTimeout,clearTimeout}),cache=new Map();async function load(file){if(file.startsWith('https:')||path.basename(file.split('?')[0])==='supabase-sdk-2.119.0.mjs')return new vm.SyntheticModule(['createClient'],function(){this.setExport('createClient',()=>client)},{context});file=path.resolve(file.split('?')[0]);if(cache.has(file))return cache.get(file);const m=new vm.SourceTextModule(fs.readFileSync(file,'utf8'),{context,identifier:file});cache.set(file,m);await m.link((s,p)=>load(s.startsWith('https:')?s:path.resolve(path.dirname(p.identifier),s)));return m;}
const m=await load('supabase-client.js');await m.evaluate();const {loadOrganization,loadOrganizationPatients,loadPatientImportHistory,loadFilteredPatientPage,saveChanges,withoutPatientRecords}=m.namespace;
const workspace=await loadOrganization('org','user',0,{deferPatients:true});assert.equal(workspace.patientsReady,false);assert(!reads.some(r=>r.table==='hospitalops_patient_visits'),'opening shell does not fetch all patients');assert(reads.find(r=>r.table==='hospitalops_entries').filters.some(f=>f.includes('record~patient-dedup-backups~%')),'backup payload excluded');assert(!workspace.data.records['patient-imports']);
const a=loadOrganizationPatients(workspace),b=loadOrganizationPatients(workspace);await Promise.all([a,b]);assert.equal(reads.filter(r=>r.table==='hospitalops_patient_visits').length,1,'coalesce concurrent loads');assert.equal(workspace.patientsReady,true);assert.equal(workspace.data.records['patient-buckets'].flatMap(b=>b.rows).length,1);assert(!workspace.data.records['patient-imports']);await loadPatientImportHistory(workspace);assert(workspace.data.records['patient-imports'][0].undo.test);const before=structuredClone(workspace.data);workspace.data.email='updated';await saveChanges(workspace,before);assert.equal(writes[0].args.changes.length,1);assert.equal(writes[0].args.changes[0].id,'settings~email','no absent archive deletion or patient rewrite');
const pending=await loadOrganization('other','user',0,{deferPatients:true});fail=true;await assert.rejects(loadOrganizationPatients(pending));assert(!pending.patientsReady);assert(!pending.data.records['patient-buckets'],'failed fetch never activates partial dataset');fail=false;await loadOrganizationPatients(pending);assert(pending.patientsReady);console.log('PASS: deferred shell, archive exclusion, coalesced patient load, preserved undo, metadata-only delta, atomic activation and retry.');

const deferred=await loadOrganization('org','user',0,{deferPatients:true});
const metadataBefore=structuredClone(withoutPatientRecords(deferred.data));
await loadOrganizationPatients(deferred);
deferred.data.email='changed while visits were loading';
await saveChanges(deferred,metadataBefore,{metadataOnly:true});
assert.deepEqual(Array.from(writes.at(-1).args.changes,c=>c.id),['settings~email']);
console.log('PASS: concurrent visit activation does not leak into an operational settings write.');

const page = await loadFilteredPatientPage(workspace, '12345', {search:'pasien',basis:'admitted',unit:'IGD'});
assert.equal(page.rows.length, 1);
assert.equal(writes.at(-1).name, 'hospitalops_patient_cursor_page');
const {target_workspace,before_id,filters} = writes.at(-1).args;
assert.equal(target_workspace,'org');
assert.equal(before_id,'12345');
assert.deepEqual(filters,{search:'pasien',basis:'admitted',unit:'IGD'});
console.log('PASS: filtered patient page sends workspace and filters in one RPC.');
