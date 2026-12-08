begin;
do $setup$
declare w uuid; u uuid;
begin
  select workspace_id,user_id into w,u from public.hospitalops_members where role='owner' order by workspace_id limit 1;
  if w is null then raise exception 'An existing owner workspace is required for the rollback-only test'; end if;
  perform set_config('request.jwt.claim.sub',u::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
  perform set_config('runtut.test.workspace',w::text,true);
  perform set_config('runtut.test.prefix','record~upload-capacity-test~'||gen_random_uuid()::text||'-',true);
  perform set_config('runtut.test.other_workspace',gen_random_uuid()::text,true);
end;
$setup$;
set local role authenticated;
do $test$
declare
  target uuid:=current_setting('runtut.test.workspace')::uuid;
  prefix text:=current_setting('runtut.test.prefix');
  changes jsonb;
  rejected boolean;
  actual bigint;
begin
  select jsonb_agg(jsonb_build_object('id',prefix||lpad(i::text,4,'0'),'version',null,'action','write','payload',jsonb_build_object('id','synthetic-'||i,'marker','original'))) into changes from generate_series(1,1000) i;
  perform public.hospitalops_save_entries(target,changes);
  select count(*) into actual from public.hospitalops_entries where workspace_id=target and starts_with(entry_id,prefix);
  if actual<>1000 then raise exception 'Expected all 1000 synthetic changes';end if;

  -- The first row changes, then a stale write fails. The whole call must roll back.
  rejected:=false;
  begin
    perform public.hospitalops_save_entries(target,jsonb_build_array(
      jsonb_build_object('id',prefix||'0001','version',1,'action','write','payload',jsonb_build_object('marker','should-not-remain')),
      jsonb_build_object('id',prefix||'9999','version',99,'action','write','payload','{}'::jsonb)));
  exception when sqlstate '40001' then rejected:=true;end;
  if not rejected or not exists(select 1 from public.hospitalops_entries where workspace_id=target and entry_id=prefix||'0001' and version=1 and payload->>'marker'='original') then raise exception 'Partial write remained after conflict';end if;

  -- Exercise all three bulk branches with valid optimistic versions.
  perform public.hospitalops_save_entries(target,jsonb_build_array(
    jsonb_build_object('id',prefix||'0001','version',1,'action','write','payload',jsonb_build_object('marker','updated')),
    jsonb_build_object('id',prefix||'0002','version',1,'action','delete'),
    jsonb_build_object('id',prefix||'1001','version',null,'action','write','payload',jsonb_build_object('marker','new'))));
  if not exists(select 1 from public.hospitalops_entries where workspace_id=target and entry_id=prefix||'0001' and version=2 and payload->>'marker'='updated')
     or exists(select 1 from public.hospitalops_entries where workspace_id=target and entry_id=prefix||'0002')
     or not exists(select 1 from public.hospitalops_entries where workspace_id=target and entry_id=prefix||'1001' and version=1) then raise exception 'Mixed bulk save failed';end if;

  rejected:=false;
  begin
    perform public.hospitalops_save_entries(target,changes||jsonb_build_array(jsonb_build_object('id',prefix||'1001','version',null,'action','write','payload','{}'::jsonb)));
  exception when sqlstate '22023' then rejected:=true;end;
  if not rejected then raise exception 'The 1001-change upper bound was not enforced';end if;

  rejected:=false;
  begin perform public.hospitalops_save_entries(current_setting('runtut.test.other_workspace')::uuid,'[]'::jsonb);
  exception when sqlstate '42501' then rejected:=true;end;
  if not rejected then raise exception 'Cross-workspace save was not denied';end if;
end;
$test$;
rollback;
select 'PASS: authenticated 1000-change save; conflict rollback; 1001 cap; workspace guard; all synthetic writes rolled back' as result;
