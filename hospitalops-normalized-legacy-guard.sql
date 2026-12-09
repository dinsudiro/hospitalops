create or replace function public.hospitalops_save_entries(target_workspace uuid, changes jsonb)
returns void language plpgsql security invoker set search_path = ''
as $fn$
declare
  requested integer;
  valid boolean;
  affected bigint;
  patient_change boolean;
begin
  if not exists (select 1 from public.hospitalops_members m where m.workspace_id = target_workspace and m.user_id = auth.uid()) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  if changes is null or jsonb_typeof(changes) <> 'array' then
    raise exception 'Invalid batch size' using errcode = '22023';
  end if;
  requested := jsonb_array_length(changes);
  if requested > 1000 then
    raise exception 'Invalid batch size' using errcode = '22023';
  end if;
  if exists(select 1 from jsonb_array_elements(changes) c where starts_with(c->>'id','record~patient-buckets~') or starts_with(c->>'id','record~patient-extra-buckets~')) then raise exception 'Patient storage migrated; reload organization' using errcode='40001';end if;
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
      id is not null and length(id) between 1 and 300 and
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
end;
$fn$;
