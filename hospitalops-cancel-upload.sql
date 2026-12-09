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
