create or replace function public.hospitalops_finish_upload(target_workspace uuid, target_upload text, part_count integer)
returns jsonb language plpgsql security invoker set search_path = ''
as $fn$
declare
  changes jsonb;
  serialized text;
  received integer;
  receipt jsonb;
  requested integer;
  valid boolean;
  affected bigint;
  patient_change boolean;
begin
  if not exists (select 1 from public.hospitalops_members m where m.workspace_id = target_workspace and m.user_id = auth.uid()) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  if target_upload is null or target_upload !~ '^[0-9a-f]{64}$' or part_count is null or part_count<1 then
    raise exception 'Invalid upload identity' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(target_workspace::text,0));
  select payload into receipt from public.hospitalops_entries
    where workspace_id=target_workspace and entry_id='upload~'||target_upload||'~receipt';
  if receipt->>'committed'='true' then return receipt; end if;
  select count(*),string_agg(payload->>'text','' order by (payload->>'index')::integer)
    into received,serialized from public.hospitalops_entries
    where workspace_id=target_workspace and starts_with(entry_id,'upload~'||target_upload||'~part-')
      and (payload->>'index')::integer between 0 and part_count-1
      and entry_id='upload~'||target_upload||'~part-'||lpad(payload->>'index',10,'0');
  if received<>part_count or encode(sha256(convert_to(serialized,'UTF8')),'hex')<>target_upload then
    raise exception 'Upload incomplete or checksum mismatch' using errcode='22023';
  end if;
  changes:=serialized::jsonb;
  if changes is null or jsonb_typeof(changes) <> 'array' then
    raise exception 'Invalid batch size' using errcode = '22023';
  end if;
  requested := jsonb_array_length(changes);

  patient_change := exists(select 1 from jsonb_array_elements(changes) c where starts_with(c->>'id','record~patient-buckets~'));
  if patient_change then
    -- Serialize cross-bucket checks, including concurrent inserts into new buckets.
    perform pg_advisory_xact_lock(hashtextextended(target_workspace::text,0));
  end if;
  -- Materialize each payload once. Bulk statements avoid repeated per-entry work
  -- when patient buckets and the undo snapshot contain many megabytes.
  with incoming as materialized (
    select value->>'id' as id, (value->>'version')::bigint as expected,
      value->>'action' as action, value->'payload' as payload,
      value ? 'payload' as has_payload
    from jsonb_array_elements(changes)
  ), checked as materialized (
    select count(*) = count(distinct id) and coalesce(bool_and(
      id is not null and length(id) between 1 and 300 and not starts_with(id,'upload~') and
      ((action = 'write' and has_payload) or (action = 'delete' and expected is not null))
    ), true) as ok from incoming
  ), locked as materialized (
    select e.entry_id from public.hospitalops_entries e join incoming i on i.id=e.entry_id
    where e.workspace_id=target_workspace and (select ok from checked)
    order by e.entry_id for update of e
  ), updated as (
    update public.hospitalops_entries e set payload=i.payload, version=i.expected+1
    from incoming i where e.workspace_id=target_workspace and e.entry_id=i.id
      and i.action='write' and i.expected is not null and e.version=i.expected
      and (select ok from checked) and (select count(*) from locked)>=0
    returning e.entry_id
  ), inserted as (
    insert into public.hospitalops_entries(workspace_id,entry_id,payload)
    select target_workspace,i.id,i.payload from incoming i
    where i.action='write' and i.expected is null
      and (select ok from checked) and (select count(*) from locked)>=0
    order by i.id on conflict do nothing returning entry_id
  ), deleted as (
    delete from public.hospitalops_entries e using incoming i
    where e.workspace_id=target_workspace and e.entry_id=i.id
      and i.action='delete' and i.expected is not null and e.version=i.expected
      and (select ok from checked) and (select count(*) from locked)>=0
    returning e.entry_id
  )
  select (select ok from checked),
    (select count(*) from updated)+(select count(*) from inserted)+(select count(*) from deleted)
    into valid, affected;
  if not valid then
    raise exception 'Invalid entry change' using errcode='22023';
  end if;
  if affected <> requested then
    raise exception 'HospitalOps write conflict' using errcode='40001';
  end if;
  if patient_change and exists (
    select 1 from public.hospitalops_entries e
    cross join lateral jsonb_array_elements(e.payload->'rows') r
    where e.workspace_id=target_workspace and starts_with(e.entry_id,'record~patient-buckets~')
    group by btrim(r->>2),upper(btrim(r->>8)) having count(*)>1
  ) then
    raise exception 'Duplicate patient visit: registration and unit must be unique' using errcode='23505';
  end if;
  receipt:=jsonb_build_object('committed',true,'upload',target_upload,'changes',requested,'committedAt',now());
  insert into public.hospitalops_entries(workspace_id,entry_id,payload)
    values(target_workspace,'upload~'||target_upload||'~receipt',receipt);
  delete from public.hospitalops_entries where workspace_id=target_workspace
    and starts_with(entry_id,'upload~'||target_upload||'~part-');
  return receipt;
end;
$fn$;
revoke all on function public.hospitalops_finish_upload(uuid,text,integer) from public,anon;
grant execute on function public.hospitalops_finish_upload(uuid,text,integer) to authenticated;

