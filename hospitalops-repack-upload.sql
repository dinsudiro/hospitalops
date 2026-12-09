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
