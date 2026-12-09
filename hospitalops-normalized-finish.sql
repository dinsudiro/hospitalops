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

