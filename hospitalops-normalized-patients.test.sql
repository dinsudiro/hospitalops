begin;
do $setup$
declare w uuid:=gen_random_uuid();u uuid;
begin
 select user_id into u from public.hospitalops_members where role='owner' limit 1;
 insert into public.hospitalops_workspaces(id,owner_id,name) values(w,u,'Temporary normalized patient test');
 insert into public.hospitalops_members(workspace_id,user_id,role) values(w,u,'owner');
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 perform set_config('runtut.test.workspace',w::text,true);
end;$setup$;
set local role authenticated;
set local statement_timeout='8s';
do $test$
declare w uuid:=current_setting('runtut.test.workspace')::uuid;r jsonb;rejected boolean;revision bigint;new_id bigint;body text;hash text;
begin
 r:=jsonb_build_object('registration','TEST-1','unit','IGD','patient_name','Synthetic patient','mrn','00-01-02','admitted_on','2026-11-01','discharged_on','2026-11-02','total_insurance',100,'total_billing',900,'source_length',29,'source_metadata',jsonb_build_object('sourceInput','IGD'));
 perform public.hospitalops_apply_patient_changes(w,jsonb_build_array(jsonb_build_object('id','visit~["TEST-1","IGD"]','version',null,'action','write','payload',r),jsonb_build_object('id','value~visit:["TEST-1","IGD"]','version',null,'action','write','payload',jsonb_build_object('field_values',jsonb_build_object('care','Surgical'),'details',jsonb_build_object('updatedBy','Synthetic manager')))));
 select id into new_id from public.hospitalops_patient_visits where workspace_id=w and registration='TEST-1';
 if not exists(select 1 from public.hospitalops_patient_visits where id=new_id and revenue=100 and total_billing=900 and version=1) then raise exception 'Typed values or revenue priority failed';end if;
 if not exists(select 1 from public.hospitalops_patient_values where workspace_id=w and entity_key='visit:["TEST-1","IGD"]' and field_values->>'care'='Surgical') then raise exception 'Custom fields missing';end if;
 perform public.hospitalops_apply_patient_changes(w,jsonb_build_array(jsonb_build_object('id','visit~["TEST-1","IGD"]','version',1,'action','write','payload',jsonb_set(r,'{total_insurance}','0'))));
 if not exists(select 1 from public.hospitalops_patient_visits where id=new_id and revenue=900 and version=2) then raise exception 'Update/fallback/id preservation failed';end if;
 rejected:=false;begin perform public.hospitalops_apply_patient_changes(w,jsonb_build_array(jsonb_build_object('id','record~normalized-test~partial','version',null,'action','write','payload',jsonb_build_object('id','partial')),jsonb_build_object('id','visit~["TEST-1","IGD"]','version',1,'action','write','payload',r)));exception when sqlstate '40001' then rejected:=true;end;
 if not rejected or exists(select 1 from public.hospitalops_entries where workspace_id=w and entry_id='record~normalized-test~partial') then raise exception 'Mixed transaction was not atomic';end if;
 rejected:=false;begin perform public.hospitalops_apply_patient_changes(w,jsonb_build_array(jsonb_build_object('id','visit~["TEST-1","IGD"]','version',null,'action','write','payload',r)));exception when sqlstate '40001' then rejected:=true;end;
 if not rejected then raise exception 'Duplicate visit accepted';end if;
 rejected:=false;begin perform public.hospitalops_apply_patient_changes(w,jsonb_build_array(jsonb_build_object('id','visit~["OTHER","IGD"]','version',null,'action','write','payload',r)));exception when sqlstate '22023' then rejected:=true;end;
 if not rejected then raise exception 'Mismatched identity accepted';end if;
 rejected:=false;begin perform public.hospitalops_apply_patient_changes(gen_random_uuid(),'[]');exception when insufficient_privilege then rejected:=true;end;
 if not rejected then raise exception 'Workspace guard failed';end if;
 -- Finalization uses the same normalized dispatcher and remains idempotent.
 body:=jsonb_build_array(jsonb_build_object('id','visit~["TEST-1","IGD"]','version',2,'action','write','payload',jsonb_set(r,'{total_insurance}','300')))::text;
 hash:=encode(sha256(convert_to(body,'UTF8')),'hex');
 perform public.hospitalops_save_entries(w,jsonb_build_array(jsonb_build_object('id','upload~'||hash||'~part-0000000000','version',null,'action','write','payload',jsonb_build_object('index',0,'text',body))));
 perform public.hospitalops_finish_upload(w,hash,1);perform public.hospitalops_finish_upload(w,hash,1);
 if not exists(select 1 from public.hospitalops_patient_visits where id=new_id and version=3 and revenue=300) then raise exception 'Normalized staged finalization or receipt failed';end if;
 select jsonb_agg(jsonb_build_object('id','visit~'||jsonb_build_array('BULK-'||i,'IGD')::text,'version',null,'action','write','payload',jsonb_set(r,'{registration}',to_jsonb('BULK-'||i))))::text into body from generate_series(1,2000) i;
 hash:=encode(sha256(convert_to(body,'UTF8')),'hex');
 perform public.hospitalops_save_entries(w,jsonb_build_array(jsonb_build_object('id','upload~'||hash||'~part-0000000000','version',null,'action','write','payload',jsonb_build_object('index',0,'text',body))));
 perform public.hospitalops_finish_upload(w,hash,1);
 if (select count(*) from public.hospitalops_patient_visits where workspace_id=w and starts_with(registration,'BULK-'))<>2000 then raise exception 'Large normalized import failed';end if;
 perform public.hospitalops_apply_patient_changes(w,jsonb_build_array(jsonb_build_object('id','visit~["TEST-1","IGD"]','version',3,'action','delete')));
 if exists(select 1 from public.hospitalops_patient_visits where id=new_id) then raise exception 'Delete failed';end if;
 if not exists(select 1 from public.hospitalops_patient_values where workspace_id=w and entity_key='visit:["TEST-1","IGD"]') then raise exception 'Source replacement deleted custom history';end if;
 rejected:=false;begin perform public.hospitalops_save_entries(w,jsonb_build_array(jsonb_build_object('id','record~patient-buckets~old','version',null,'action','write','payload',jsonb_build_object('id','old','rows','[]'::jsonb))));exception when sqlstate '40001' then rejected:=true;end;
 if not rejected then raise exception 'Old client could restore legacy buckets';end if;
end;$test$;
select 'PASS typed visits, custom JSONB, priority/fallback, stable ID, versions, atomic rollback, duplicates, identities, workspace guard, retained custom history and old-client rejection' result;
rollback;
