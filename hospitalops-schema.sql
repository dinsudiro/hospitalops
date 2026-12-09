create table public.hospitalops_workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id),
  name text not null check (length(btrim(name)) between 1 and 60),
  created_at timestamptz not null default now()
);
create index hospitalops_workspaces_owner_idx on public.hospitalops_workspaces(owner_id);

create table public.hospitalops_members (
  workspace_id uuid not null references public.hospitalops_workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'manager')),
  primary key (workspace_id, user_id)
);
create index hospitalops_members_user_idx on public.hospitalops_members(user_id, workspace_id);

create table public.hospitalops_entries (
  workspace_id uuid not null references public.hospitalops_workspaces(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 300),
  payload jsonb not null,
  version bigint not null default 1 check (version > 0),
  primary key (workspace_id, entry_id)
);

alter table public.hospitalops_workspaces enable row level security;
alter table public.hospitalops_members enable row level security;
alter table public.hospitalops_entries enable row level security;
revoke all on public.hospitalops_workspaces, public.hospitalops_members, public.hospitalops_entries from public, anon, authenticated;
grant select, insert on public.hospitalops_workspaces, public.hospitalops_members to authenticated;
grant select, insert, delete on public.hospitalops_entries to authenticated;
grant update (payload, version) on public.hospitalops_entries to authenticated;

create policy hospitalops_members_own_select on public.hospitalops_members
  for select to authenticated using (user_id = (select auth.uid()));
create policy hospitalops_workspace_member_select on public.hospitalops_workspaces
  for select to authenticated using (owner_id = (select auth.uid()) or exists (
    select 1 from public.hospitalops_members m where m.workspace_id = id and m.user_id = (select auth.uid())
  ));
create policy hospitalops_workspace_owner_insert on public.hospitalops_workspaces
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy hospitalops_owner_grants_members on public.hospitalops_members
  for insert to authenticated with check (
    exists (select 1 from public.hospitalops_workspaces w
      where w.id = workspace_id and w.owner_id = (select auth.uid()))
    and ((role = 'owner' and user_id = (select auth.uid()))
      or (role = 'manager' and user_id <> (select auth.uid())))
  );
create policy hospitalops_member_entries on public.hospitalops_entries
  for all to authenticated using (exists (
    select 1 from public.hospitalops_members m
      where m.workspace_id = hospitalops_entries.workspace_id and m.user_id = (select auth.uid())
  )) with check (exists (
    select 1 from public.hospitalops_members m
      where m.workspace_id = hospitalops_entries.workspace_id and m.user_id = (select auth.uid())
  ));

create function public.hospitalops_create_workspace(workspace_name text)
returns uuid language plpgsql security invoker set search_path = ''
as $fn$
declare
  new_id uuid := gen_random_uuid();
  caller uuid := auth.uid();
begin
  if caller is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  insert into public.hospitalops_workspaces(id, owner_id, name) values (new_id, caller, btrim(workspace_name));
  insert into public.hospitalops_members(workspace_id, user_id, role) values (new_id, caller, 'owner');
  return new_id;
end;
$fn$;

create function public.hospitalops_save_entries(target_workspace uuid, changes jsonb)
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

revoke all on function public.hospitalops_create_workspace(text), public.hospitalops_save_entries(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.hospitalops_create_workspace(text), public.hospitalops_save_entries(uuid, jsonb) to authenticated;
create schema hospitalops_private;
revoke all on schema hospitalops_private from public,anon,authenticated;
grant usage on schema hospitalops_private to authenticated;
create function hospitalops_private.is_owner(target_workspace uuid)
returns boolean language sql stable security definer set search_path=''
as $fn$
  select auth.uid() is not null and exists (
    select 1 from public.hospitalops_workspaces w where w.id=target_workspace and w.owner_id=auth.uid()
  )
$fn$;
revoke all on function hospitalops_private.is_owner(uuid) from public,anon,authenticated;
grant execute on function hospitalops_private.is_owner(uuid) to authenticated;
alter policy hospitalops_owner_grants_members on public.hospitalops_members with check (
  hospitalops_private.is_owner(workspace_id)
  and ((role='owner' and user_id=(select auth.uid())) or (role='manager' and user_id<>(select auth.uid())))
);

-- Resumable upload finalization; staging uses the existing protected entries table.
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

create or replace function public.hospitalops_cancel_upload(target_workspace uuid,target_upload text)
returns void language plpgsql security invoker set search_path=''
as $fn$
begin
 if not exists(select 1 from public.hospitalops_members where workspace_id=target_workspace and user_id=auth.uid()) then raise exception 'Workspace access denied' using errcode='42501';end if;
 if target_upload is null or target_upload !~ '^[0-9a-f]{64}$' then raise exception 'Invalid upload identity' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(target_workspace::text,0));
 if exists(select 1 from public.hospitalops_entries where workspace_id=target_workspace and entry_id='upload~'||target_upload||'~receipt' and payload->>'committed'='true') then raise exception 'Upload already committed; resume to reload results' using errcode='55000';end if;
 delete from public.hospitalops_entries where workspace_id=target_workspace and starts_with(entry_id,'upload~'||target_upload||'~part-');
end;
$fn$;
revoke all on function public.hospitalops_cancel_upload(uuid,text) from public,anon;
grant execute on function public.hospitalops_cancel_upload(uuid,text) to authenticated;

-- Normalize patient persistence while retaining compatibility adapters and private originals.
create table public.hospitalops_patient_visits (
 id bigint generated always as identity primary key,
 workspace_id uuid not null references public.hospitalops_workspaces(id),
 row_number text,
 mrn text,
 registration text,
 sep_number text,
 patient_name text,
 admitted_on date,
 discharged_on date,
 source_category text,
 unit text,
 payer_name text,
 payer_group text,
 claim_tariff numeric,
 total_billing numeric,
 payer_type_source text,
 lab_exam_source text,
 doctor_name text,
 care_right text,
 care_class text,
 company_name text,
 policy_number text,
 employee_name text,
 division text,
 employee_group text,
 relationship text,
 insurance_detail text,
 total_insurance numeric,
 claim_detail numeric,
 billing_status text,
 source_metadata jsonb,
 unit_key text generated always as (upper(btrim(unit))) stored,
 source_length integer not null default 29,
 version bigint not null default 1 check(version>0),
 revenue numeric generated always as (coalesce(nullif(total_insurance,0),nullif(total_billing,0))) stored,
 unique(workspace_id,registration,unit_key),
 check(registration is not null and btrim(registration)<>'' and registration=btrim(registration)),
 check(unit is not null and btrim(unit)<>''),
 check(source_length between 13 and 29)
);
create table public.hospitalops_patient_values (
 workspace_id uuid not null references public.hospitalops_workspaces(id),
 entity_key text not null,
 field_values jsonb not null default '{}' check(jsonb_typeof(field_values)='object'),
 details jsonb not null default '{}',
 version bigint not null default 1 check(version>0),
 primary key(workspace_id,entity_key)
);
create index hospitalops_patient_discharge_idx on public.hospitalops_patient_visits(workspace_id,discharged_on);
create index hospitalops_patient_admission_idx on public.hospitalops_patient_visits(workspace_id,admitted_on);
create index hospitalops_patient_payer_idx on public.hospitalops_patient_visits(workspace_id,payer_name);
create index hospitalops_patient_mrn_idx on public.hospitalops_patient_visits(workspace_id,mrn);
create index hospitalops_patient_name_idx on public.hospitalops_patient_visits(workspace_id,patient_name text_pattern_ops);
alter table public.hospitalops_patient_visits enable row level security;
revoke all on public.hospitalops_patient_visits from public,anon,authenticated;
grant select,insert,update,delete on public.hospitalops_patient_visits to authenticated;
create policy member_hospitalops_patient_visits on public.hospitalops_patient_visits for all to authenticated
 using(exists(select 1 from public.hospitalops_members m where m.workspace_id=hospitalops_patient_visits.workspace_id and m.user_id=(select auth.uid())))
 with check(exists(select 1 from public.hospitalops_members m where m.workspace_id=hospitalops_patient_visits.workspace_id and m.user_id=(select auth.uid())));
alter table public.hospitalops_patient_values enable row level security;
revoke all on public.hospitalops_patient_values from public,anon,authenticated;
grant select,insert,update,delete on public.hospitalops_patient_values to authenticated;
create policy member_hospitalops_patient_values on public.hospitalops_patient_values for all to authenticated
 using(exists(select 1 from public.hospitalops_members m where m.workspace_id=hospitalops_patient_values.workspace_id and m.user_id=(select auth.uid())))
 with check(exists(select 1 from public.hospitalops_members m where m.workspace_id=hospitalops_patient_values.workspace_id and m.user_id=(select auth.uid())));
grant usage on sequence public.hospitalops_patient_visits_id_seq to authenticated;
create or replace function public.hospitalops_apply_patient_changes(target_workspace uuid,changes jsonb)
returns void language plpgsql security invoker set search_path='' as $fn$
declare ordinary jsonb; part jsonb; n bigint;expected_count bigint;patient_touched boolean;
begin
 if not exists(select 1 from public.hospitalops_members where workspace_id=target_workspace and user_id=auth.uid()) then raise exception 'Workspace access denied' using errcode='42501';end if;
 if changes is null or jsonb_typeof(changes)<>'array' then raise exception 'Invalid changes' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(target_workspace::text,0));
 patient_touched:=exists(select 1 from jsonb_array_elements(changes) c where starts_with(c->>'id','visit~') or starts_with(c->>'id','value~'));
 if exists(select 1 from jsonb_array_elements(changes) c where c->>'id' is null or c->>'action' not in ('write','delete') or (c->>'action'='write' and not c ? 'payload'))
 or exists(select 1 from jsonb_array_elements(changes) c where starts_with(c->>'id','archive~') or starts_with(c->>'id','upload~'))
 or (select count(*)<>count(distinct c->>'id') from jsonb_array_elements(changes) c) then raise exception 'Invalid changes' using errcode='22023';end if;
 if exists(select 1 from jsonb_array_elements(changes) c where starts_with(c->>'id','record~patient-buckets~') or starts_with(c->>'id','record~patient-extra-buckets~')) then raise exception 'Patient storage migrated; reload organization' using errcode='40001';end if;
 select coalesce(jsonb_agg(c),'[]') into ordinary from jsonb_array_elements(changes) c where not starts_with(c->>'id','visit~') and not starts_with(c->>'id','value~');
 for part in select jsonb_agg(value order by ordinality) from jsonb_array_elements(ordinary) with ordinality group by (ordinality-1)/1000 loop
  perform public.hospitalops_save_entries(target_workspace,part);
 end loop;
 -- Typed visit columns; payload exists only in transit, not as the stored patient source.
 select count(*) into expected_count from jsonb_array_elements(changes) c where starts_with(c->>'id','visit~');
 if exists(select 1 from jsonb_array_elements(changes) c where starts_with(c->>'id','visit~') and ((substring(c->>'id' from 7)::jsonb)<>jsonb_build_array(btrim(c->'payload'->>'registration'),upper(btrim(c->'payload'->>'unit')))) and c->>'action'='write') then raise exception 'Visit identity mismatch' using errcode='22023';end if;
 with incoming as materialized(
  select c->>'id' key,c->>'action' action,(c->>'version')::bigint expected,
   substring(c->>'id' from 7)::jsonb identity,c->'payload' payload
  from jsonb_array_elements(changes) c where starts_with(c->>'id','visit~')
 ), decoded as materialized(
  select i.*,v.* from incoming i cross join lateral jsonb_populate_record(null::public.hospitalops_patient_visits,i.payload) v
 ), updated as (
 update public.hospitalops_patient_visits e set row_number=d.row_number,mrn=d.mrn,registration=d.registration,sep_number=d.sep_number,patient_name=d.patient_name,admitted_on=d.admitted_on,discharged_on=d.discharged_on,source_category=d.source_category,unit=d.unit,payer_name=d.payer_name,payer_group=d.payer_group,claim_tariff=d.claim_tariff,total_billing=d.total_billing,payer_type_source=d.payer_type_source,lab_exam_source=d.lab_exam_source,doctor_name=d.doctor_name,care_right=d.care_right,care_class=d.care_class,company_name=d.company_name,policy_number=d.policy_number,employee_name=d.employee_name,division=d.division,employee_group=d.employee_group,relationship=d.relationship,insurance_detail=d.insurance_detail,total_insurance=d.total_insurance,claim_detail=d.claim_detail,billing_status=d.billing_status,source_metadata=d.source_metadata,source_length=coalesce(d.source_length,29),version=e.version+1
 from decoded d where e.workspace_id=target_workspace and e.registration=d.identity->>0 and e.unit_key=d.identity->>1 and d.action='write' and d.expected=e.version returning e.id
 ), inserted as (
 insert into public.hospitalops_patient_visits(workspace_id,row_number,mrn,registration,sep_number,patient_name,admitted_on,discharged_on,source_category,unit,payer_name,payer_group,claim_tariff,total_billing,payer_type_source,lab_exam_source,doctor_name,care_right,care_class,company_name,policy_number,employee_name,division,employee_group,relationship,insurance_detail,total_insurance,claim_detail,billing_status,source_metadata,source_length)
 select target_workspace,d.row_number,d.mrn,d.registration,d.sep_number,d.patient_name,d.admitted_on,d.discharged_on,d.source_category,d.unit,d.payer_name,d.payer_group,d.claim_tariff,d.total_billing,d.payer_type_source,d.lab_exam_source,d.doctor_name,d.care_right,d.care_class,d.company_name,d.policy_number,d.employee_name,d.division,d.employee_group,d.relationship,d.insurance_detail,d.total_insurance,d.claim_detail,d.billing_status,d.source_metadata,coalesce(d.source_length,29) from decoded d where d.action='write' and d.expected is null
 on conflict do nothing returning id
 ), deleted as (
 delete from public.hospitalops_patient_visits e using incoming d where e.workspace_id=target_workspace and e.registration=d.identity->>0 and e.unit_key=d.identity->>1 and d.action='delete' and d.expected=e.version returning e.id
 ) select (select count(*) from updated)+(select count(*) from inserted)+(select count(*) from deleted) into n;
 if n<>expected_count then raise exception 'Visit write conflict' using errcode='40001';end if;
 select count(*) into expected_count from jsonb_array_elements(changes) c where starts_with(c->>'id','value~');
 with incoming as materialized(select substring(c->>'id' from 7) key,c->>'action' action,(c->>'version')::bigint expected,c->'payload' payload from jsonb_array_elements(changes) c where starts_with(c->>'id','value~')),
 updated as(update public.hospitalops_patient_values e set field_values=i.payload->'field_values',details=coalesce(i.payload->'details','{}'),version=e.version+1 from incoming i where e.workspace_id=target_workspace and e.entity_key=i.key and i.action='write' and e.version=i.expected returning e.entity_key),
 inserted as(insert into public.hospitalops_patient_values(workspace_id,entity_key,field_values,details) select target_workspace,key,payload->'field_values',coalesce(payload->'details','{}') from incoming where action='write' and expected is null on conflict do nothing returning entity_key),
 deleted as(delete from public.hospitalops_patient_values e using incoming i where e.workspace_id=target_workspace and e.entity_key=i.key and i.action='delete' and e.version=i.expected returning e.entity_key)
 select (select count(*) from updated)+(select count(*) from inserted)+(select count(*) from deleted) into n;
 if n<>expected_count then raise exception 'Custom values write conflict' using errcode='40001';end if;
 if patient_touched then
  insert into public.hospitalops_entries(workspace_id,entry_id,payload) values(target_workspace,'system~patient-row-revision','{}') on conflict(workspace_id,entry_id) do update set version=hospitalops_entries.version+1;
 end if;
end;$fn$;
revoke all on function public.hospitalops_apply_patient_changes(uuid,jsonb) from public,anon;
grant execute on function public.hospitalops_apply_patient_changes(uuid,jsonb) to authenticated;
do $migration$
declare expected bigint;actual bigint;old_revenue numeric;new_revenue numeric;
begin
 lock table public.hospitalops_entries in share row exclusive mode;
 select count(*),sum(coalesce(nullif(nullif(r->>25,'')::numeric,0),nullif(nullif(r->>12,'')::numeric,0))) into expected,old_revenue from public.hospitalops_entries e cross join lateral jsonb_array_elements(e.payload->'rows') r where starts_with(e.entry_id,'record~patient-buckets~');
 insert into public.hospitalops_patient_visits(workspace_id,row_number,mrn,registration,sep_number,patient_name,admitted_on,discharged_on,source_category,unit,payer_name,payer_group,claim_tariff,total_billing,payer_type_source,lab_exam_source,doctor_name,care_right,care_class,company_name,policy_number,employee_name,division,employee_group,relationship,insurance_detail,total_insurance,claim_detail,billing_status,source_metadata,source_length)
 select e.workspace_id,r->>0,r->>1,r->>2,r->>3,r->>4,nullif(r->>5,'')::date,nullif(r->>6,'')::date,r->>7,r->>8,r->>9,r->>10,nullif(r->>11,'')::numeric,nullif(r->>12,'')::numeric,r->>13,r->>14,r->>15,r->>16,r->>17,r->>18,r->>19,r->>20,r->>21,r->>22,r->>23,r->>24,nullif(r->>25,'')::numeric,nullif(r->>26,'')::numeric,r->>27,r->28,jsonb_array_length(r) from public.hospitalops_entries e cross join lateral jsonb_array_elements(e.payload->'rows') r where starts_with(e.entry_id,'record~patient-buckets~');
 select count(*),sum(revenue) into actual,new_revenue from public.hospitalops_patient_visits;
 if actual<>expected or old_revenue is distinct from new_revenue then raise exception 'Patient migration reconciliation failed';end if;
 insert into public.hospitalops_patient_values(workspace_id,entity_key,field_values,details)
 select e.workspace_id,r->>'id',r->'values',r-'id'-'values' from public.hospitalops_entries e cross join lateral jsonb_array_elements(e.payload->'rows') r where starts_with(e.entry_id,'record~patient-extra-buckets~');
 -- Originals remain private and untouched for recovery, but cease to be active inputs.
 update public.hospitalops_entries set entry_id='archive~patient-rows-v1~'||entry_id,version=version+1 where starts_with(entry_id,'record~patient-buckets~') or starts_with(entry_id,'record~patient-extra-buckets~');
end;$migration$;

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
  perform public.hospitalops_apply_patient_changes(target_workspace,changes);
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

-- Bounded resumable upload protocol v2
-- Bounded JSON batches are decoded once into session-private staging relations.
-- One final transaction retains optimistic versions, uniqueness and rollback.
create or replace function public.hospitalops_finish_upload_v2(target_workspace uuid,target_upload text,batch_hashes text[])
returns jsonb language plpgsql security invoker set search_path='' set statement_timeout='55s' as $fn$
declare receipt jsonb;part record;decoded jsonb;n bigint;expected_count bigint;received integer:=0;ordinary jsonb;patient_touched boolean;
begin
 if not exists(select 1 from public.hospitalops_members m where m.workspace_id=target_workspace and m.user_id=auth.uid()) then raise exception 'Workspace access denied' using errcode='42501';end if;
 if target_upload is null or target_upload !~ '^[0-9a-f]{64}$' or batch_hashes is null or cardinality(batch_hashes)<1 or array_lower(batch_hashes,1)<>1 or exists(select 1 from unnest(batch_hashes) h where h is null or h !~ '^[0-9a-f]{64}$') then raise exception 'Invalid upload identity' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(target_workspace::text,0));
 select payload into receipt from public.hospitalops_entries where workspace_id=target_workspace and entry_id='upload~'||target_upload||'~receipt';
 if receipt->>'committed'='true' then return receipt;end if;
 drop table if exists pg_temp.runtut_incoming_upload;
 create temporary table runtut_incoming_upload(entry_key text primary key,action text not null,expected bigint,payload jsonb) on commit drop;
 for part in select entry_id,payload from public.hospitalops_entries where workspace_id=target_workspace and starts_with(entry_id,'upload~'||target_upload||'~batch-') order by entry_id loop
  if received>=cardinality(batch_hashes) or part.entry_id<>'upload~'||target_upload||'~batch-'||lpad(received::text,10,'0') or (part.payload->>'index')::integer is distinct from received or encode(sha256(convert_to(part.payload->>'text','UTF8')),'hex') is distinct from batch_hashes[received+1] then raise exception 'Upload incomplete or checksum mismatch' using errcode='22023';end if;
  decoded:=(part.payload->>'text')::jsonb;
  if decoded is null or jsonb_typeof(decoded)<>'array' or jsonb_array_length(decoded)<1 then raise exception 'Invalid upload batch' using errcode='22023';end if;
  insert into pg_temp.runtut_incoming_upload select c->>'id',c->>'action',(c->>'version')::bigint,c->'payload' from jsonb_array_elements(decoded) c;
  received:=received+1;
 end loop;
 if received<>cardinality(batch_hashes) then raise exception 'Upload incomplete' using errcode='22023';end if;
 if exists(select 1 from pg_temp.runtut_incoming_upload where entry_key is null or action not in ('write','delete') or (action='write' and payload is null) or starts_with(entry_key,'archive~') or starts_with(entry_key,'upload~') or starts_with(entry_key,'record~patient-buckets~') or starts_with(entry_key,'record~patient-extra-buckets~')) then raise exception 'Invalid upload changes' using errcode='22023';end if;
 analyze pg_temp.runtut_incoming_upload;
 -- Metadata/undo participate in the same transaction as visits and custom values.
 for ordinary in select jsonb_agg(jsonb_build_object('id',entry_key,'version',expected,'action',action,'payload',payload)) from (select *,row_number() over(order by entry_key) rn from pg_temp.runtut_incoming_upload where not starts_with(entry_key,'visit~') and not starts_with(entry_key,'value~')) t group by (rn-1)/1000 loop
  perform public.hospitalops_save_entries(target_workspace,ordinary);
 end loop;
 if exists(select 1 from pg_temp.runtut_incoming_upload where starts_with(entry_key,'visit~') and action='write' and substring(entry_key from 7)::jsonb is distinct from jsonb_build_array(btrim(payload->>'registration'),upper(btrim(payload->>'unit')))) then raise exception 'Visit identity mismatch' using errcode='22023';end if;
 drop table if exists pg_temp.runtut_visit_upload;
 create temporary table runtut_visit_upload on commit drop as
 select i.action,i.expected,substring(i.entry_key from 7)::jsonb->>0 as registration_key,substring(i.entry_key from 7)::jsonb->>1 as normalized_unit,v.row_number,v.mrn,v.registration,v.sep_number,v.patient_name,v.admitted_on,v.discharged_on,v.source_category,v.unit,v.payer_name,v.payer_group,v.claim_tariff,v.total_billing,v.payer_type_source,v.lab_exam_source,v.doctor_name,v.care_right,v.care_class,v.company_name,v.policy_number,v.employee_name,v.division,v.employee_group,v.relationship,v.insurance_detail,v.total_insurance,v.claim_detail,v.billing_status,v.source_metadata,v.source_length
 from pg_temp.runtut_incoming_upload i cross join lateral jsonb_populate_record(null::public.hospitalops_patient_visits,i.payload) v where starts_with(i.entry_key,'visit~');
 create unique index on runtut_visit_upload(registration_key,normalized_unit);
 analyze pg_temp.runtut_visit_upload;
 select count(*) into expected_count from pg_temp.runtut_visit_upload;
 patient_touched:=expected_count>0 or exists(select 1 from pg_temp.runtut_incoming_upload where starts_with(entry_key,'value~'));
 with updated as(update public.hospitalops_patient_visits e set row_number=d.row_number,mrn=d.mrn,registration=d.registration,sep_number=d.sep_number,patient_name=d.patient_name,admitted_on=d.admitted_on,discharged_on=d.discharged_on,source_category=d.source_category,unit=d.unit,payer_name=d.payer_name,payer_group=d.payer_group,claim_tariff=d.claim_tariff,total_billing=d.total_billing,payer_type_source=d.payer_type_source,lab_exam_source=d.lab_exam_source,doctor_name=d.doctor_name,care_right=d.care_right,care_class=d.care_class,company_name=d.company_name,policy_number=d.policy_number,employee_name=d.employee_name,division=d.division,employee_group=d.employee_group,relationship=d.relationship,insurance_detail=d.insurance_detail,total_insurance=d.total_insurance,claim_detail=d.claim_detail,billing_status=d.billing_status,source_metadata=d.source_metadata,source_length=d.source_length,version=e.version+1 from pg_temp.runtut_visit_upload d where e.workspace_id=target_workspace and e.registration=d.registration_key and e.unit_key=d.normalized_unit and d.action='write' and d.expected=e.version returning e.id),
 inserted as(insert into public.hospitalops_patient_visits(workspace_id,row_number,mrn,registration,sep_number,patient_name,admitted_on,discharged_on,source_category,unit,payer_name,payer_group,claim_tariff,total_billing,payer_type_source,lab_exam_source,doctor_name,care_right,care_class,company_name,policy_number,employee_name,division,employee_group,relationship,insurance_detail,total_insurance,claim_detail,billing_status,source_metadata,source_length) select target_workspace,d.row_number,d.mrn,d.registration,d.sep_number,d.patient_name,d.admitted_on,d.discharged_on,d.source_category,d.unit,d.payer_name,d.payer_group,d.claim_tariff,d.total_billing,d.payer_type_source,d.lab_exam_source,d.doctor_name,d.care_right,d.care_class,d.company_name,d.policy_number,d.employee_name,d.division,d.employee_group,d.relationship,d.insurance_detail,d.total_insurance,d.claim_detail,d.billing_status,d.source_metadata,d.source_length from pg_temp.runtut_visit_upload d where d.action='write' and d.expected is null on conflict do nothing returning id),
 deleted as(delete from public.hospitalops_patient_visits e using pg_temp.runtut_visit_upload d where e.workspace_id=target_workspace and e.registration=d.registration_key and e.unit_key=d.normalized_unit and d.action='delete' and d.expected=e.version returning e.id)
 select (select count(*) from updated)+(select count(*) from inserted)+(select count(*) from deleted) into n;
 if n<>expected_count then raise exception 'Visit write conflict' using errcode='40001';end if;
 select count(*) into expected_count from pg_temp.runtut_incoming_upload where starts_with(entry_key,'value~');
 with incoming as materialized(select substring(entry_key from 7) key,action,expected,payload from pg_temp.runtut_incoming_upload where starts_with(entry_key,'value~')),
 updated as(update public.hospitalops_patient_values e set field_values=i.payload->'field_values',details=coalesce(i.payload->'details','{}'),version=e.version+1 from incoming i where e.workspace_id=target_workspace and e.entity_key=i.key and i.action='write' and e.version=i.expected returning e.entity_key),
 inserted as(insert into public.hospitalops_patient_values(workspace_id,entity_key,field_values,details) select target_workspace,key,payload->'field_values',coalesce(payload->'details','{}') from incoming where action='write' and expected is null on conflict do nothing returning entity_key),
 deleted as(delete from public.hospitalops_patient_values e using incoming i where e.workspace_id=target_workspace and e.entity_key=i.key and i.action='delete' and e.version=i.expected returning e.entity_key)
 select (select count(*) from updated)+(select count(*) from inserted)+(select count(*) from deleted) into n;
 if n<>expected_count then raise exception 'Custom values write conflict' using errcode='40001';end if;
 if patient_touched then insert into public.hospitalops_entries(workspace_id,entry_id,payload) values(target_workspace,'system~patient-row-revision','{}') on conflict(workspace_id,entry_id) do update set version=hospitalops_entries.version+1;end if;
 select count(*) into n from pg_temp.runtut_incoming_upload;
 receipt:=jsonb_build_object('committed',true,'upload',target_upload,'changes',n,'protocol',2,'committedAt',now());
 insert into public.hospitalops_entries(workspace_id,entry_id,payload) values(target_workspace,'upload~'||target_upload||'~receipt',receipt);
 delete from public.hospitalops_entries where workspace_id=target_workspace and (starts_with(entry_id,'upload~'||target_upload||'~batch-') or starts_with(entry_id,'upload~'||target_upload||'~part-'));
 return receipt;
end;$fn$;
revoke all on function public.hospitalops_finish_upload_v2(uuid,text,text[]) from public,anon;
grant execute on function public.hospitalops_finish_upload_v2(uuid,text,text[]) to authenticated;
notify pgrst,'reload schema';

-- Reuse private legacy transfer parts on the server; only offsets/hashes travel.
create or replace function public.hospitalops_repack_upload_batch(target_workspace uuid,target_upload text,batch_index integer,source_ranges jsonb,expected_hash text)
returns boolean language plpgsql security invoker set search_path='' as $fn$
declare piece jsonb;source text;body text:='[';existing jsonb;entry text;part_index integer;start_at integer;take integer;
begin
 if not exists(select 1 from public.hospitalops_members where workspace_id=target_workspace and user_id=auth.uid()) then raise exception 'Workspace access denied' using errcode='42501';end if;
 if target_upload is null or target_upload !~ '^[0-9a-f]{64}$' or expected_hash is null or expected_hash !~ '^[0-9a-f]{64}$' or batch_index is null or batch_index<0 or source_ranges is null or jsonb_typeof(source_ranges)<>'array' or jsonb_array_length(source_ranges)=0 then raise exception 'Invalid repack request' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(target_workspace::text,0));
 if exists(select 1 from public.hospitalops_entries where workspace_id=target_workspace and entry_id='upload~'||target_upload||'~receipt' and payload->>'committed'='true') then return true;end if;
 entry:='upload~'||target_upload||'~batch-'||lpad(batch_index::text,10,'0');
 select payload into existing from public.hospitalops_entries where workspace_id=target_workspace and entry_id=entry;
 if existing is not null then
  if encode(sha256(convert_to(existing->>'text','UTF8')),'hex')=expected_hash then return true;end if;
  raise exception 'Repacked batch conflict' using errcode='40001';
 end if;
 for piece in select value from jsonb_array_elements(source_ranges) loop
  part_index:=(piece->>'index')::integer;start_at:=(piece->>'start')::integer;take:=(piece->>'length')::integer;
  if part_index is null or part_index<0 or start_at is null or start_at<1 or take is null or take<1 then raise exception 'Invalid source range' using errcode='22023';end if;
  select payload->>'text' into source from public.hospitalops_entries where workspace_id=target_workspace and entry_id='upload~'||target_upload||'~part-'||lpad(part_index::text,10,'0');
  if source is null then return false;end if;
  if start_at+take-1>char_length(source) then raise exception 'Source range exceeds part' using errcode='22023';end if;
  body:=body||substring(source from start_at for take);
 end loop;
 body:=body||']';
 if encode(sha256(convert_to(body,'UTF8')),'hex')<>expected_hash then raise exception 'Repacked batch checksum mismatch' using errcode='22023';end if;
 perform public.hospitalops_save_entries(target_workspace,jsonb_build_array(jsonb_build_object('id',entry,'version',null,'action','write','payload',jsonb_build_object('index',batch_index,'text',body))));
 return true;
end;$fn$;
revoke all on function public.hospitalops_repack_upload_batch(uuid,text,integer,jsonb,text) from public,anon;
grant execute on function public.hospitalops_repack_upload_batch(uuid,text,integer,jsonb,text) to authenticated;
notify pgrst,'reload schema';

create or replace function public.hospitalops_cancel_upload(target_workspace uuid,target_upload text)
returns void language plpgsql security invoker set search_path=''
as $fn$
begin
 if not exists(select 1 from public.hospitalops_members where workspace_id=target_workspace and user_id=auth.uid()) then raise exception 'Workspace access denied' using errcode='42501';end if;
 if target_upload is null or target_upload !~ '^[0-9a-f]{64}$' then raise exception 'Invalid upload identity' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(target_workspace::text,0));
 if exists(select 1 from public.hospitalops_entries where workspace_id=target_workspace and entry_id='upload~'||target_upload||'~receipt' and payload->>'committed'='true') then raise exception 'Upload already committed; resume to reload results' using errcode='55000';end if;
 delete from public.hospitalops_entries where workspace_id=target_workspace and (starts_with(entry_id,'upload~'||target_upload||'~part-') or starts_with(entry_id,'upload~'||target_upload||'~batch-'));
end;
$fn$;
revoke all on function public.hospitalops_cancel_upload(uuid,text) from public,anon;
grant execute on function public.hospitalops_cancel_upload(uuid,text) to authenticated;
