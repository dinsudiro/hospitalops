begin;
do $setup$
declare w uuid:=gen_random_uuid();u uuid;
begin
 select user_id into u from public.hospitalops_members where role='owner' limit 1;
 insert into public.hospitalops_workspaces(id,owner_id,name) values(w,u,'Temporary bounded upload test');
 insert into public.hospitalops_members(workspace_id,user_id,role) values(w,u,'owner');
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 perform set_config('runtut.test.workspace',w::text,true);
end;$setup$;
set local role authenticated;
set local statement_timeout='55s';
do $test$
declare w uuid:=current_setting('runtut.test.workspace')::uuid;h text:=repeat('a',64);body text;hash text;r jsonb;rejected boolean;initial_id bigint;
begin
 r:=jsonb_build_object('registration','SYNTH-1','unit','IGD','patient_name','Synthetic patient 🏥','admitted_on','2026-01-01','total_insurance',100,'total_billing',900,'source_length',29);
 body:=jsonb_build_array(jsonb_build_object('id','visit~["SYNTH-1","IGD"]','version',null,'action','write','payload',r),jsonb_build_object('id','value~visit:["SYNTH-1","IGD"]','version',null,'action','write','payload',jsonb_build_object('field_values',jsonb_build_object('care','Surgical'))))::text;
 hash:=encode(sha256(convert_to(body,'UTF8')),'hex');
 -- Repackage legacy parts inside the same private workspace; no raw patient export.
 perform public.hospitalops_save_entries(w,jsonb_build_array(jsonb_build_object('id','upload~'||h||'~part-0000000000','version',null,'action','write','payload',jsonb_build_object('index',0,'text',substring(body from 1 for 100))),jsonb_build_object('id','upload~'||h||'~part-0000000001','version',null,'action','write','payload',jsonb_build_object('index',1,'text',substring(body from 101)))));
 rejected:=false;begin perform public.hospitalops_repack_upload_batch(w,h,0,jsonb_build_array(jsonb_build_object('index',0,'start',2,'length',99),jsonb_build_object('index',1,'start',1,'length',char_length(body)-101)),repeat('0',64));exception when sqlstate '22023' then rejected:=true;end;
 if not rejected then raise exception 'Repack checksum accepted corrupt batch';end if;
 if not public.hospitalops_repack_upload_batch(w,h,0,jsonb_build_array(jsonb_build_object('index',0,'start',2,'length',99),jsonb_build_object('index',1,'start',1,'length',char_length(body)-101)),hash) then raise exception 'Legacy part reuse failed';end if;
 if not public.hospitalops_repack_upload_batch(w,h,0,jsonb_build_array(jsonb_build_object('index',0,'start',2,'length',99)),hash) then raise exception 'Repack retry failed';end if;

 rejected:=false;begin perform public.hospitalops_finish_upload_v2(w,h,array[repeat('0',64)]);exception when sqlstate '22023' then rejected:=true;end;
 if not rejected or exists(select 1 from public.hospitalops_patient_visits where workspace_id=w) then raise exception 'Checksum/atomicity failed';end if;
 perform public.hospitalops_finish_upload_v2(w,h,array[hash]);
 select id into initial_id from public.hospitalops_patient_visits where workspace_id=w;
 if not exists(select 1 from public.hospitalops_patient_visits where workspace_id=w and revenue=100 and version=1) or not exists(select 1 from public.hospitalops_patient_values where workspace_id=w and field_values->>'care'='Surgical') then raise exception 'Typed visit/custom value/revenue failed';end if;
 perform public.hospitalops_finish_upload_v2(w,h,array[hash]);
 if (select count(*) from public.hospitalops_patient_visits where workspace_id=w)<>1 then raise exception 'Retry duplicated visit';end if;
 h:=repeat('b',64);
 body:=jsonb_build_array(jsonb_build_object('id','record~bounded-test~metadata','version',null,'action','write','payload',jsonb_build_object('id','metadata')),jsonb_build_object('id','visit~["SYNTH-1","IGD"]','version',99,'action','write','payload',r))::text;
 hash:=encode(sha256(convert_to(body,'UTF8')),'hex');
 perform public.hospitalops_save_entries(w,jsonb_build_array(jsonb_build_object('id','upload~'||h||'~batch-0000000000','version',null,'action','write','payload',jsonb_build_object('index',0,'text',body))));
 rejected:=false;begin perform public.hospitalops_finish_upload_v2(w,h,array[hash]);exception when sqlstate '40001' then rejected:=true;end;
 if not rejected or exists(select 1 from public.hospitalops_entries where workspace_id=w and entry_id='record~bounded-test~metadata') or not exists(select 1 from public.hospitalops_patient_visits where id=initial_id and version=1) then raise exception 'Version conflict did not roll back whole activation';end if;
 rejected:=false;begin perform public.hospitalops_finish_upload_v2(gen_random_uuid(),h,array[hash]);exception when insufficient_privilege then rejected:=true;end;
 if not rejected then raise exception 'Membership guard failed';end if;
 rejected:=false;begin perform public.hospitalops_finish_upload_v2(w,h,array[hash,hash]);exception when sqlstate '22023' then rejected:=true;end;
 if not rejected then raise exception 'Missing batch accepted';end if;
 if public.hospitalops_repack_upload_batch(w,repeat('f',64),0,jsonb_build_array(jsonb_build_object('index',0,'start',1,'length',1)),hash) then raise exception 'Missing legacy part accepted';end if;
 -- Successful update retains native ID and uses Billing only when insurance is zero.
 h:=repeat('d',64);body:=jsonb_build_array(jsonb_build_object('id','visit~["SYNTH-1","IGD"]','version',1,'action','write','payload',jsonb_set(r,'{total_insurance}','0')))::text;
 hash:=encode(sha256(convert_to(body,'UTF8')),'hex');
 perform public.hospitalops_save_entries(w,jsonb_build_array(jsonb_build_object('id','upload~'||h||'~batch-0000000000','version',null,'action','write','payload',jsonb_build_object('index',0,'text',body))));
 perform public.hospitalops_finish_upload_v2(w,h,array[hash]);
 if not exists(select 1 from public.hospitalops_patient_visits where id=initial_id and revenue=900 and version=2) then raise exception 'Native ID/fallback/update failed';end if;
 h:=repeat('e',64);body:=jsonb_build_array(jsonb_build_object('id','visit~["SYNTH-1","IGD"]','version',2,'action','delete'))::text;
 hash:=encode(sha256(convert_to(body,'UTF8')),'hex');
 perform public.hospitalops_save_entries(w,jsonb_build_array(jsonb_build_object('id','upload~'||h||'~batch-0000000000','version',null,'action','write','payload',jsonb_build_object('index',0,'text',body))));
 perform public.hospitalops_finish_upload_v2(w,h,array[hash]);
 if exists(select 1 from public.hospitalops_patient_visits where id=initial_id) or not exists(select 1 from public.hospitalops_patient_values where workspace_id=w and entity_key='visit:["SYNTH-1","IGD"]') then raise exception 'Delete/custom history retention failed';end if;
end;$test$;
-- Stage 100,000 synthetic visits in bounded JSON arrays (no real patient data).
do $stage$
declare w uuid:=current_setting('runtut.test.workspace')::uuid;body text;hashes text[]:='{}';i int;
begin
 for i in 0..199 loop
  select jsonb_agg(jsonb_build_object('id','visit~'||jsonb_build_array('BULK-'||n,'IGD')::text,'version',null,'action','write','payload',jsonb_build_object('registration','BULK-'||n,'unit','IGD','mrn','00-01-02','patient_name','Synthetic patient','doctor_name','Synthetic doctor','admitted_on','2026-01-01','discharged_on','2026-01-02','source_category','IGD','payer_name','Synthetic payer','payer_type_source','Asuransi','total_insurance',100,'total_billing',900,'source_length',29,'source_metadata',jsonb_build_object('sourceInput','IGD'))) order by n)::text into body from generate_series(i*500+1,(i+1)*500) n;
  hashes:=array_append(hashes,encode(sha256(convert_to(body,'UTF8')),'hex'));
  perform public.hospitalops_save_entries(w,jsonb_build_array(jsonb_build_object('id','upload~'||repeat('c',64)||'~batch-'||lpad(i::text,10,'0'),'version',null,'action','write','payload',jsonb_build_object('index',i,'text',body))));
 end loop;
 perform set_config('runtut.test.hashes',array_to_json(hashes)::text,true);
end;$stage$;
do $large$
declare w uuid:=current_setting('runtut.test.workspace')::uuid;t timestamptz:=clock_timestamp();hashes text[];r jsonb;
begin
 select array_agg(value) into hashes from jsonb_array_elements_text(current_setting('runtut.test.hashes')::jsonb);
 r:=public.hospitalops_finish_upload_v2(w,repeat('c',64),hashes);
 if (select count(*) from public.hospitalops_patient_visits where workspace_id=w and starts_with(registration,'BULK-'))<>100000 then raise exception 'Bulk count mismatch';end if;
 if (select sum(revenue) from public.hospitalops_patient_visits where workspace_id=w and starts_with(registration,'BULK-'))<>10000000 then raise exception 'Revenue mismatch';end if;
 perform set_config('runtut.test.duration',extract(epoch from clock_timestamp()-t)::text,true);
end;$large$;
select 'PASS bounded batch checksum, typed/custom values, single-source revenue, receipt idempotency, missing parts, version rollback, workspace isolation and 100000-visit activation' result,current_setting('runtut.test.duration') as activation_seconds;
rollback;
