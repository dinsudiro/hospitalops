-- Count imported visit identities without returning existing patient records.
create or replace function public.hospitalops_preview_import(
  target_workspace uuid,
  incoming jsonb
)
returns jsonb
language plpgsql stable security invoker
set search_path = ''
as $$
declare answer jsonb;
begin
  if jsonb_typeof(incoming) is distinct from 'array' then
    raise exception 'Invalid visit identity list' using errcode = '22023';
  end if;
  if jsonb_array_length(incoming) > 2000 then
    raise exception 'At most 2000 visit identities per request' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.hospitalops_members
    where workspace_id = target_workspace and user_id = (select auth.uid())
  ) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  select jsonb_build_object('added', count(*) filter (where v.id is null),
                            'existing', count(*) filter (where v.id is not null))
  into answer
  from jsonb_to_recordset(incoming) as i(registration text, unit text)
  left join public.hospitalops_patient_visits v
    on v.workspace_id = target_workspace
   and v.registration = btrim(i.registration)
   and v.unit_key = upper(btrim(i.unit));
  return answer;
end;
$$;
revoke all on function public.hospitalops_preview_import(uuid,jsonb) from public,anon;
grant execute on function public.hospitalops_preview_import(uuid,jsonb) to authenticated;
