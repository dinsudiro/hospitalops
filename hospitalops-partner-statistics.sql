-- Callers retain their existing workspace and MFA permissions through RLS.
create or replace function public.hospitalops_partner_statistics(
  target_workspace uuid,
  discharged_from date,
  discharged_to date,
  page_number integer default 1
)
returns jsonb language sql stable security invoker set search_path = ''
as $$
with ref as materialized (
  select lower(regexp_replace(btrim(item->>'name'),'[[:space:]]+',' ','g')) payer_key,
    case when count(distinct lower(regexp_replace(btrim(item->>'type'),'[[:space:]]+',' ','g'))) > 1
      then 'Perlu diperiksa' else max(item->>'type') end payer_type
  from public.hospitalops_entries e
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(e.payload->'rows')='array' then e.payload->'rows' else '[]'::jsonb end
  ) item
  where e.workspace_id=target_workspace and e.entry_id like 'record~ref-directory~%'
  group by 1
), scope as materialized (
  select coalesce((select payload from public.hospitalops_entries
    where workspace_id=target_workspace and entry_id='record~analysis-scope~main'), '{}'::jsonb) rules
), facts as (
  select regexp_replace(btrim(v.payer_name),'[[:space:]]+',' ','g') payer_name,
    coalesce(nullif(ref.payer_type,''),nullif(v.payer_type_source,''),'Belum terpetakan') payer_type,
    case when coalesce(btrim(v.mrn),'') !~ '^(0*|[-—])$'
      then 'rm:'||btrim(v.mrn) else 'registration:'||v.registration end patient_key,
    v.revenue
  from public.hospitalops_patient_visits v
  left join ref on ref.payer_key=lower(regexp_replace(btrim(v.payer_name),'[[:space:]]+',' ','g'))
  where v.workspace_id=target_workspace and v.discharged_on between discharged_from and discharged_to
    and btrim(v.payer_name)<>''
), grouped as (
  select min(f.payer_name) name,
    case when count(distinct f.payer_type)>1 then 'Perlu diperiksa' else min(f.payer_type) end payer_type,
    count(*) visits,
    count(distinct patient_key) patients, sum(revenue) revenue
  from facts f cross join scope
  cross join lateral (select lower(regexp_replace(btrim(f.payer_type),'[[:space:]]+',' ','g')) normalized_type) t
  where not exists (
    select 1 from jsonb_array_elements_text(
      case when jsonb_typeof(scope.rules->'excludedTypes')='array' then scope.rules->'excludedTypes' else '["JKN"]'::jsonb end
    ) e(value) where lower(regexp_replace(btrim(e.value),'[[:space:]]+',' ','g'))=t.normalized_type
  )
  and (scope.rules->'excludeUnmapped' is distinct from 'true'::jsonb
       or t.normalized_type not in ('','—','-','belum terpetakan','perlu diperiksa'))
  group by lower(f.payer_name)
), candidates as materialized (
  select * from grouped order by revenue desc nulls last,name,payer_type
  limit 51 offset ((greatest(1,least(coalesce(page_number,1),10000))::bigint-1)*50)
)
select jsonb_build_object('more',(select count(*)=51 from candidates),
 'rows',coalesce((select jsonb_agg(to_jsonb(r) order by r.revenue desc nulls last,r.name,r.payer_type)
 from (select * from candidates order by revenue desc nulls last,name,payer_type limit 50) r),'[]'::jsonb));
$$;

revoke all on function public.hospitalops_partner_statistics(uuid,date,date,integer) from public,anon;
grant execute on function public.hospitalops_partner_statistics(uuid,date,date,integer) to authenticated;
