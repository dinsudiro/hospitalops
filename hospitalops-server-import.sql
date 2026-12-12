-- Applies staged imports and journals only affected records for server-side undo.
create or replace function public.hospitalops_commit_import(
  target_workspace uuid, target_upload text, batch_hashes text[]
) returns jsonb
language plpgsql security invoker set search_path='' set statement_timeout='55s'
as $$
declare
  batch record; part jsonb; received integer:=0; header jsonb; history_key text;
  receipt jsonb; revision bigint; chunk jsonb;
  added bigint; updated bigint; unchanged bigint; journal_count integer; custom_count bigint;
begin
  if not exists (select 1 from public.hospitalops_members
    where workspace_id=target_workspace and user_id=(select auth.uid()) and role in ('owner','manager')) then
    raise exception 'Import access denied' using errcode='42501';
  end if;
  if target_upload is null or target_upload !~ '^[0-9a-f]{64}$'
    or coalesce(cardinality(batch_hashes),0)=0 or array_lower(batch_hashes,1)<>1 then
    raise exception 'Invalid upload manifest' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(target_workspace::text,0));
  select payload into receipt from public.hospitalops_entries
    where workspace_id=target_workspace and entry_id='upload~'||target_upload||'~receipt';
  if receipt->>'committed'='true' then return receipt; end if;

  drop table if exists pg_temp.runtut_import_input;
  create temporary table runtut_import_input (
    key text primary key, expected bigint, payload jsonb not null
  ) on commit drop;
  for batch in select entry_id,payload from public.hospitalops_entries
    where workspace_id=target_workspace and starts_with(entry_id,'upload~'||target_upload||'~batch-')
    order by entry_id
  loop
    if batch.entry_id <> 'upload~'||target_upload||'~batch-'||lpad(received::text,10,'0')
      or received >= cardinality(batch_hashes)
      or encode(sha256(convert_to(batch.payload->>'text','UTF8')),'hex') is distinct from batch_hashes[received+1] then
      raise exception 'Upload incomplete or checksum mismatch' using errcode='22023';
    end if;
    part := (batch.payload->>'text')::jsonb;
    insert into pg_temp.runtut_import_input
      select case when starts_with(j->>'id','visit~') then 'visit~'||(substring(j->>'id' from 7)::jsonb)::text else j->>'id' end,
        (j->>'version')::bigint,j->'payload' from jsonb_array_elements(part) j;
    received := received+1;
  end loop;
  if received<>cardinality(batch_hashes) then raise exception 'Upload incomplete' using errcode='22023'; end if;
  select payload into header from pg_temp.runtut_import_input where key='import';
  if header is null or coalesce(header->>'mode','') not in ('merge','replace')
    or coalesce(header->>'id','') !~ '^[a-z0-9-]+$'
    or not exists(select 1 from pg_temp.runtut_import_input where starts_with(key,'visit~'))
    or exists(select 1 from pg_temp.runtut_import_input where key<>'import'
      and key !~ '^(visit~|value~|record~(ref-directory|patient-source-directory|patient-import-profiles)~[a-z0-9-]+$)') then
    raise exception 'Invalid import contents' using errcode='22023';
  end if;
  select version into revision from public.hospitalops_entries
    where workspace_id=target_workspace and entry_id='system~patient-row-revision';
  if coalesce(revision,0) is distinct from (header->>'revision')::bigint then
    raise exception 'Patient records changed during import' using errcode='40001';
  end if;
  history_key:='record~patient-imports~'||(header->>'id');
  if exists(select 1 from pg_temp.runtut_import_input where starts_with(key,'visit~')
    and substring(key from 7)::jsonb is distinct from jsonb_build_array(btrim(payload->>'registration'),upper(btrim(payload->>'unit')))) then
    raise exception 'Visit identity mismatch' using errcode='22023';
  end if;
  analyze pg_temp.runtut_import_input;

  drop table if exists pg_temp.runtut_import_delta;
  create temporary table runtut_import_delta (
    key text primary key, before_version bigint, before_payload jsonb, after_payload jsonb
  ) on commit drop;

  insert into pg_temp.runtut_import_delta
  select i.key,v.version,to_jsonb(v)-array['id','workspace_id','version','unit_key','revenue'],
    to_jsonb(n)-array['id','workspace_id','version','unit_key','revenue']
  from pg_temp.runtut_import_input i
  cross join lateral jsonb_populate_record(null::public.hospitalops_patient_visits,i.payload) n
  left join public.hospitalops_patient_visits v on v.workspace_id=target_workspace
    and v.registration=n.registration and v.unit_key=upper(btrim(n.unit))
  where starts_with(i.key,'visit~');
  select count(*) filter(where before_version is null),
    count(*) filter(where before_version is not null and before_payload is distinct from after_payload),
    count(*) filter(where before_payload=after_payload)
  into added,updated,unchanged from pg_temp.runtut_import_delta;
  delete from pg_temp.runtut_import_delta where before_payload=after_payload;

  if header->>'mode'='replace' then
    insert into pg_temp.runtut_import_delta
    select 'visit~'||jsonb_build_array(v.registration,v.unit_key)::text,v.version,
      to_jsonb(v)-array['id','workspace_id','version','unit_key','revenue'],null
    from public.hospitalops_patient_visits v
    where v.workspace_id=target_workspace and not exists(
      select 1 from pg_temp.runtut_import_input i
      where i.key='visit~'||jsonb_build_array(v.registration,v.unit_key)::text
    );
  end if;

  insert into pg_temp.runtut_import_delta
  select i.key,v.version,
    case when v.version is not null then jsonb_build_object('field_values',v.field_values,'details',v.details) end,
    jsonb_build_object('field_values',coalesce(v.field_values,'{}')||(
      case when v.field_values->>'patient-lab-exam' is not null then i.payload-'patient-lab-exam' else i.payload end
    ),'details',coalesce(v.details,'{}')||jsonb_build_object('updatedAt',now(),'updatedBy',header->>'actor'))
  from pg_temp.runtut_import_input i left join public.hospitalops_patient_values v
    on v.workspace_id=target_workspace and v.entity_key=substring(i.key from 7)
  where starts_with(i.key,'value~') and coalesce(v.field_values,'{}') is distinct from coalesce(v.field_values,'{}')||(
    case when v.field_values->>'patient-lab-exam' is not null then i.payload-'patient-lab-exam' else i.payload end
  );

  if exists(select 1 from pg_temp.runtut_import_input i left join public.hospitalops_entries e
    on e.workspace_id=target_workspace and e.entry_id=i.key
    where starts_with(i.key,'record~') and e.version is distinct from i.expected) then
    raise exception 'Import reference conflict' using errcode='40001';
  end if;
  insert into pg_temp.runtut_import_delta
  select i.key,e.version,e.payload,i.payload from pg_temp.runtut_import_input i left join public.hospitalops_entries e
    on e.workspace_id=target_workspace and e.entry_id=i.key
  where starts_with(i.key,'record~') and e.payload is distinct from i.payload;

  for chunk in select jsonb_agg(jsonb_build_object('id',key,'version',before_version,
    'action',case when after_payload is null then 'delete' else 'write' end,'payload',coalesce(after_payload,'{}'::jsonb)))
    from (select *,row_number() over(order by key) as rn from pg_temp.runtut_import_delta) d group by (rn-1)/1000
  loop
    perform public.hospitalops_apply_patient_changes(target_workspace,chunk);
  end loop;

  insert into public.hospitalops_entries(workspace_id,entry_id,payload)
  select target_workspace,'archive~import-undo~'||target_upload||'~'||lpad(((rn-1)/1000)::text,10,'0'),
    jsonb_agg(jsonb_build_object('id',key,'version',case when after_payload is not null then coalesce(before_version,0)+1 end,
      'action',case when before_payload is null then 'delete' else 'write' end,'payload',coalesce(before_payload,'{}'::jsonb)))
  from (select *,row_number() over(order by key) as rn from pg_temp.runtut_import_delta) d group by (rn-1)/1000;

  get diagnostics journal_count = row_count;
  select count(*) into custom_count from pg_temp.runtut_import_delta d
  cross join lateral jsonb_each(d.after_payload->'field_values') value
  where starts_with(d.key,'value~')
    and d.before_payload->'field_values'->value.key is distinct from value.value;
  if custom_count>0 then
    insert into public.hospitalops_entries(workspace_id,entry_id,payload) values(
      target_workspace,'record~patient-change-log~import-'||(header->>'id'),
      jsonb_build_object('id','import-'||(header->>'id'),'entity','import-custom','at',now(),
        'actor',header->>'actor','changes',jsonb_build_array(jsonb_build_object(
          'label','Isian custom dari upload','from',null,'to',custom_count))));
  end if;
  select version into revision from public.hospitalops_entries
    where workspace_id=target_workspace and entry_id='system~patient-row-revision';
  insert into public.hospitalops_entries(workspace_id,entry_id,payload) values(target_workspace,history_key,
    header-array['mode','revision']||jsonb_build_object('added',added,'updated',updated,'unchanged',unchanged,'uploadedAt',now(),
      'undo',jsonb_build_object('version',3,'upload',target_upload,'revision',coalesce(revision,0),'journals',journal_count)));
  receipt:=jsonb_build_object('committed',true,'import',header->>'id','added',added,'updated',updated,'unchanged',unchanged);
  insert into public.hospitalops_entries(workspace_id,entry_id,payload) values(target_workspace,'upload~'||target_upload||'~receipt',receipt);
  delete from public.hospitalops_entries where workspace_id=target_workspace
    and (starts_with(entry_id,'upload~'||target_upload||'~batch-') or starts_with(entry_id,'upload~'||target_upload||'~part-'));
  return receipt;
end;
$$;

create or replace function public.hospitalops_undo_import(target_workspace uuid, import_id text)
returns void language plpgsql security invoker set search_path='' set statement_timeout='55s'
as $$
declare history record; journal record; upload_id text; revision bigint;
begin
  if not exists (select 1 from public.hospitalops_members
    where workspace_id=target_workspace and user_id=(select auth.uid()) and role in ('owner','manager')) then
    raise exception 'Import access denied' using errcode='42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(target_workspace::text,0));
  select entry_id,payload,version into history from public.hospitalops_entries
    where workspace_id=target_workspace and starts_with(entry_id,'record~patient-imports~')
    order by (payload->>'uploadedAt')::timestamptz desc nulls last,entry_id desc limit 1 for update;
  if history.entry_id is distinct from 'record~patient-imports~'||import_id then
    raise exception 'Only the latest import can be undone' using errcode='40001';
  end if;
  if history.payload->>'undone'='true' then return; end if;
  if history.payload#>>'{undo,version}' is distinct from '3' then
    raise exception 'Unsupported import history' using errcode='22023';
  end if;
  upload_id:=history.payload#>>'{undo,upload}';
  if upload_id is null or upload_id !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid undo journal' using errcode='22023';
  end if;
  select version into revision from public.hospitalops_entries
    where workspace_id=target_workspace and entry_id='system~patient-row-revision';
  if coalesce(revision,0) is distinct from (history.payload#>>'{undo,revision}')::bigint then
    raise exception 'Patient records changed after import' using errcode='40001';
  end if;
  if (select count(*) from public.hospitalops_entries where workspace_id=target_workspace
    and starts_with(entry_id,'archive~import-undo~'||upload_id||'~'))
    is distinct from (history.payload#>>'{undo,journals}')::bigint then
    raise exception 'Import undo journal incomplete' using errcode='40001';
  end if;
  for journal in select payload from public.hospitalops_entries where workspace_id=target_workspace
    and starts_with(entry_id,'archive~import-undo~'||upload_id||'~') order by entry_id
  loop
    perform public.hospitalops_apply_patient_changes(target_workspace,journal.payload);
  end loop;
  update public.hospitalops_entries
    set payload=payload||'{"undone":true,"undo":null}'::jsonb,version=version+1
    where workspace_id=target_workspace and entry_id=history.entry_id;
  delete from public.hospitalops_entries where workspace_id=target_workspace
    and starts_with(entry_id,'archive~import-undo~'||upload_id||'~');
end;
$$;
revoke all on function public.hospitalops_commit_import(uuid,text,text[]) from public,anon;
revoke all on function public.hospitalops_undo_import(uuid,text) from public,anon;
grant execute on function public.hospitalops_commit_import(uuid,text,text[]) to authenticated;
grant execute on function public.hospitalops_undo_import(uuid,text) to authenticated;
notify pgrst,'reload schema';
