begin;
do $setup$
declare w uuid:=gen_random_uuid(); u uuid;
begin
 select user_id into u from public.hospitalops_members where role='owner' limit 1;
 insert into public.hospitalops_workspaces(id,owner_id,name) values(w,u,'Temporary dedup test');
 insert into public.hospitalops_members(workspace_id,user_id,role) values(w,u,'owner');
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 perform set_config('runtut.test.workspace',w::text,true);
end;
$setup$;
set local role authenticated;
set local statement_timeout='8s';
do $test$
declare w uuid:=current_setting('runtut.test.workspace')::uuid; r jsonb; rejected boolean:=false;
begin
 r:=jsonb_build_array(1,'synthetic-rm','synthetic-reg','','Synthetic patient','2026-11-01','2026-11-02','IGD','IGD');
 perform public.hospitalops_save_entries(w,jsonb_build_array(jsonb_build_object('id','record~patient-buckets~test-a','version',null,'action','write','payload',jsonb_build_object('id','test-a','rows',jsonb_build_array(r)))));
 begin
  perform public.hospitalops_save_entries(w,jsonb_build_array(
   jsonb_build_object('id','record~patient-buckets~test-b','version',null,'action','write','payload',jsonb_build_object('id','test-b','rows',jsonb_build_array(jsonb_set(r,'{8}','" igd "')))),
   jsonb_build_object('id','record~dedup-test~side-effect','version',null,'action','write','payload',jsonb_build_object('id','side-effect'))));
 exception when unique_violation then rejected:=true;
 end;
 if not rejected then raise exception 'Cross-bucket duplicate accepted';end if;
 if exists(select 1 from public.hospitalops_entries where workspace_id=w and entry_id in ('record~patient-buckets~test-b','record~dedup-test~side-effect')) then raise exception 'Partial batch remained';end if;
 -- Same registration in a different service is a separate visit.
 perform public.hospitalops_save_entries(w,jsonb_build_array(jsonb_build_object('id','record~patient-buckets~test-b','version',null,'action','write','payload',jsonb_build_object('id','test-b','rows',jsonb_build_array(jsonb_set(r,'{8}','"RAWAT INAP"'))))));
 -- A matched update does not create an extra visit.
 perform public.hospitalops_save_entries(w,jsonb_build_array(jsonb_build_object('id','record~patient-buckets~test-a','version',1,'action','write','payload',jsonb_build_object('id','test-a','rows',jsonb_build_array(r)))));
 if (select sum(jsonb_array_length(payload->'rows')) from public.hospitalops_entries where workspace_id=w and starts_with(entry_id,'record~patient-buckets~'))<>2 then raise exception 'Repeated save changed visit count';end if;
end;
$test$;
select 'PASS: authenticated duplicate rejection, full rollback, distinct services, matched update' as result;
rollback;
