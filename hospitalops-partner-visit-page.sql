-- Detail shares the payer, period and organization scope of the statistics.
create or replace function public.hospitalops_partner_visit_page(
  target_workspace uuid, partner_name text, discharged_from date, discharged_to date,
  page_number integer default 1
)
returns jsonb language sql stable security invoker set search_path = ''
as $$
with ref as materialized (
  select case when count(distinct lower(regexp_replace(btrim(item->>'type'),'[[:space:]]+',' ','g'))) > 1
    then 'Perlu diperiksa' else max(item->>'type') end payer_type
  from public.hospitalops_entries e
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(e.payload->'rows')='array' then e.payload->'rows' else '[]'::jsonb end
  ) item
  where e.workspace_id=target_workspace and e.entry_id like 'record~ref-directory~%'
    and lower(regexp_replace(btrim(item->>'name'),'[[:space:]]+',' ','g')) =
      lower(regexp_replace(btrim(partner_name),'[[:space:]]+',' ','g'))
), scope as materialized (
  select coalesce((select payload from public.hospitalops_entries
   where workspace_id=target_workspace and entry_id='record~analysis-scope~main'), '{}'::jsonb) rules
), candidates as materialized (
  select v.id,v.patient_name,v.mrn,v.registration,v.unit,v.discharged_on,v.revenue
  from public.hospitalops_patient_visits v cross join ref cross join scope
  cross join lateral (
   select lower(regexp_replace(btrim(coalesce(nullif(ref.payer_type,''),nullif(v.payer_type_source,''),'Belum terpetakan')),'[[:space:]]+',' ','g')) normalized_type
  ) t
  where v.workspace_id=target_workspace and v.discharged_on between discharged_from and discharged_to
    and btrim(partner_name)<>''
    and lower(regexp_replace(btrim(v.payer_name),'[[:space:]]+',' ','g')) =
      lower(regexp_replace(btrim(partner_name),'[[:space:]]+',' ','g'))
    and not exists (
      select 1 from jsonb_array_elements_text(
       case when jsonb_typeof(scope.rules->'excludedTypes')='array' then scope.rules->'excludedTypes' else '["JKN"]'::jsonb end
      ) e(value) where lower(regexp_replace(btrim(e.value),'[[:space:]]+',' ','g'))=t.normalized_type
    )
    and (scope.rules->'excludeUnmapped' is distinct from 'true'::jsonb
      or t.normalized_type not in ('','—','-','belum terpetakan','perlu diperiksa'))
  order by v.discharged_on desc,v.id desc limit 26
  offset ((greatest(1,least(coalesce(page_number,1),10000))::bigint-1)*25)
)
select jsonb_build_object('more',(select count(*)=26 from candidates),
 'rows',coalesce((select jsonb_agg(to_jsonb(r) - 'id' order by r.discharged_on desc,r.id desc)
  from (select * from candidates order by discharged_on desc,id desc limit 25) r),'[]'::jsonb));
$$;
revoke all on function public.hospitalops_partner_visit_page(uuid,text,date,date,integer) from public,anon;
grant execute on function public.hospitalops_partner_visit_page(uuid,text,date,date,integer) to authenticated;
