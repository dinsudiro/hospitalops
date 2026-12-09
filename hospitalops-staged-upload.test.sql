begin;
do $setup$
declare w uuid:=gen_random_uuid();u uuid;
begin
 select user_id into u from public.hospitalops_members where role='owner' limit 1;
 insert into public.hospitalops_workspaces(id,owner_id,name) values(w,u,'Temporary staged upload test');
 insert into public.hospitalops_members(workspace_id,user_id,role) values(w,u,'owner');
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 perform set_config('runtut.test.workspace',w::text,true);
end;
$setup$;
set local role authenticated;
set local statement_timeout='8s';
do $test$
declare w uuid:=current_setting('runtut.test.workspace')::uuid;body text;hash text;split integer;result jsonb;committed_hash text;rejected boolean;v bigint;
begin
 select jsonb_agg(jsonb_build_object('id','record~synthetic-upload~row-'||i,'version',null,'action','write','payload',jsonb_build_object('id','row-'||i,'value',i)))::text into body from generate_series(1,1400) i;
 hash:=encode(sha256(convert_to(body,'UTF8')),'hex');split:=length(body)/2;
 perform public.hospitalops_save_entries(w,jsonb_build_array(jsonb_build_object('id','upload~'||hash||'~part-0000000000','version',null,'action','write','payload',jsonb_build_object('index',0,'text',left(body,split)))));
 if exists(select 1 from public.hospitalops_entries where workspace_id=w and starts_with(entry_id,'record~synthetic-upload~')) then raise exception 'Incomplete upload leaked into reports';end if;
 rejected:=false;begin perform public.hospitalops_finish_upload(w,hash,2);exception when sqlstate '22023' then rejected:=true;end;
 if not rejected then raise exception 'Incomplete upload accepted';end if;
 perform public.hospitalops_save_entries(w,jsonb_build_array(jsonb_build_object('id','upload~'||hash||'~part-0000000001','version',null,'action','write','payload',jsonb_build_object('index',1,'text',substring(body from split+1)))));
 result:=public.hospitalops_finish_upload(w,hash,2);
 if result->>'committed'<>'true' or (select count(*) from public.hospitalops_entries where workspace_id=w and starts_with(entry_id,'record~synthetic-upload~'))<>1400 then raise exception 'Complete staged upload failed';end if;
 committed_hash:=hash;
 perform public.hospitalops_finish_upload(w,hash,2);
 rejected:=false;begin perform public.hospitalops_cancel_upload(w,committed_hash);exception when sqlstate '55000' then rejected:=true;end;
 if not rejected then raise exception 'Committed upload was cancelled';end if;
 if exists(select 1 from public.hospitalops_entries where workspace_id=w and starts_with(entry_id,'record~synthetic-upload~') and version<>1) then raise exception 'Retry applied twice';end if;
 if exists(select 1 from public.hospitalops_entries where workspace_id=w and starts_with(entry_id,'upload~'||hash||'~part-')) then raise exception 'Committed staging parts were not cleaned';end if;
 -- A stale member of a mixed batch rolls back every active write and retains staging.
 body:=jsonb_build_array(jsonb_build_object('id','record~synthetic-upload~row-1','version',1,'action','write','payload',jsonb_build_object('id','row-1','value','wrong')),jsonb_build_object('id','record~synthetic-upload~row-2','version',999,'action','write','payload',jsonb_build_object('id','row-2')))::text;
 hash:=encode(sha256(convert_to(body,'UTF8')),'hex');
 perform public.hospitalops_save_entries(w,jsonb_build_array(jsonb_build_object('id','upload~'||hash||'~part-0000000000','version',null,'action','write','payload',jsonb_build_object('index',0,'text',body))));
 rejected:=false;begin perform public.hospitalops_finish_upload(w,hash,1);exception when sqlstate '40001' then rejected:=true;end;
 if not rejected or not exists(select 1 from public.hospitalops_entries where workspace_id=w and entry_id='record~synthetic-upload~row-1' and version=1 and payload->>'value'='1') then raise exception 'Partial writes survived conflict';end if;
 if exists(select 1 from public.hospitalops_entries where workspace_id=w and entry_id='upload~'||hash||'~receipt') then raise exception 'False completion receipt';end if;
 rejected:=false;begin perform public.hospitalops_cancel_upload(w,hash);exception when others then raise;end;
 if exists(select 1 from public.hospitalops_entries where workspace_id=w and starts_with(entry_id,'upload~'||hash||'~part-')) then raise exception 'Cancelled staging retained';end if;
 -- Original uniqueness guard still applies to the entire staged transaction.
 body:=jsonb_build_array(jsonb_build_object('id','record~patient-buckets~test-a','version',null,'action','write','payload',jsonb_build_object('id','test-a','rows',jsonb_build_array(jsonb_build_array(1,'rm','reg','','Synthetic','2026-11-01','2026-11-02','IGD','IGD')))),jsonb_build_object('id','record~patient-buckets~test-b','version',null,'action','write','payload',jsonb_build_object('id','test-b','rows',jsonb_build_array(jsonb_build_array(1,'rm','reg','','Synthetic','2026-11-01','2026-11-02','IGD',' igd ')))))::text;
 hash:=encode(sha256(convert_to(body,'UTF8')),'hex');
 perform public.hospitalops_save_entries(w,jsonb_build_array(jsonb_build_object('id','upload~'||hash||'~part-0000000000','version',null,'action','write','payload',jsonb_build_object('index',0,'text',body))));
 rejected:=false;begin perform public.hospitalops_finish_upload(w,hash,1);exception when unique_violation then rejected:=true;end;
 if not rejected or exists(select 1 from public.hospitalops_entries where workspace_id=w and starts_with(entry_id,'record~patient-buckets~')) then raise exception 'Duplicate visit guard failed';end if;
 rejected:=false;begin perform public.hospitalops_finish_upload(gen_random_uuid(),hash,1);exception when insufficient_privilege then rejected:=true;end;
 if not rejected then raise exception 'Other workspace access allowed';end if;
end;
$test$;
select 'PASS: authenticated 1400 changes, partial invisibility, resume, idempotent receipt, conflict rollback, dedup and organization isolation' as result;
rollback;
