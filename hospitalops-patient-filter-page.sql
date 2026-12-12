-- Read-only, bounded directory results. Workspace membership is enforced by existing RLS.
create or replace function public.hospitalops_patient_filter_page(
  target_workspace uuid,
  filters jsonb default '{}'::jsonb,
  page_number integer default 1
)
returns jsonb
language plpgsql stable security invoker
set search_path = ''
as $$
declare
  page_offset bigint := (greatest(1,least(coalesce(page_number,1),100000))::bigint-1)*25;
  result jsonb;
begin
  if not exists (
    select 1 from jsonb_each_text(coalesce(filters,'{}'::jsonb)) f
    where f.key in ('search','from','to','unit','payerGroup','payerType','category','quality')
      and nullif(btrim(f.value),'') is not null
  ) then
    with hits as materialized (
      select id,patient_name,mrn,registration,admitted_on,discharged_on,unit,payer_name,
        payer_group,revenue,doctor_name,care_class,billing_status
      from public.hospitalops_patient_visits v
      where v.workspace_id=target_workspace
      order by v.id desc
      limit 26 offset page_offset
    )
    select jsonb_build_object('more',(select count(*)=26 from hits),
      'rows',coalesce((select jsonb_agg(to_jsonb(r) order by r.id desc)
        from (select * from hits order by id desc limit 25) r),'[]'::jsonb))
    into result;
    return result;
  end if;

  with params as (
    select lower(left(trim(coalesce(filters->>'search','')),120)) needle,
      nullif(filters->>'from','')::date date_from, nullif(filters->>'to','')::date date_to,
      coalesce(filters->>'basis','discharged') = 'admitted' by_admission,
      greatest(1,least(coalesce(page_number,1),100000)) page
  ), payer_refs as materialized (
    select lower(regexp_replace(trim(item->>'name'),'[[:space:]]+',' ','g')) payer_key,
      case when count(distinct lower(regexp_replace(trim(item->>'type'),'[[:space:]]+',' ','g'))) > 1
        then 'Perlu diperiksa' else max(item->>'type') end payer_type
    from public.hospitalops_entries e
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(e.payload->'rows')='array' then e.payload->'rows' else '[]'::jsonb end
    ) item
    where e.workspace_id=target_workspace and e.entry_id like 'record~ref-directory~%'
    group by 1
  ), source_refs as materialized (
    select distinct on (key) key, e.payload->>'category' category
    from public.hospitalops_entries e
    cross join lateral (select lower(regexp_replace(trim(e.payload->>'unit'),'[[:space:]]+',' ','g')) key) k
    where e.workspace_id=target_workspace and e.entry_id like 'record~patient-source-directory~%'
    order by key,e.entry_id desc
  ), facts as (
    select v.id,v.patient_name,v.mrn,v.registration,v.admitted_on,v.discharged_on,v.unit,
      v.payer_name,v.payer_group,v.revenue,v.doctor_name,v.care_class,v.billing_status,
      coalesce(nullif(r.payer_type,''),nullif(v.payer_type_source,''),'Belum terpetakan') payer_type,
      coalesce(nullif(s.category,''),case normalized.source_code when 'RAJAL' then 'RAWAT JALAN'
        when 'RANAP' then 'RAWAT INAP' else normalized.source_code end) category
    from public.hospitalops_patient_visits v
    cross join params p
    cross join lateral (select upper(trim(coalesce(nullif(v.source_metadata->>'sourceInput',''),v.source_category))) source_code) normalized
    left join payer_refs r on nullif(filters->>'payerType','') is not null
      and r.payer_key=lower(regexp_replace(trim(v.payer_name),'[[:space:]]+',' ','g'))
    left join source_refs s on nullif(filters->>'category','') is not null
      and s.key=lower(regexp_replace(trim(v.unit),'[[:space:]]+',' ','g'))
    where v.workspace_id=target_workspace
      and (p.needle='' or strpos(lower(concat_ws(' ',v.mrn,v.registration,v.patient_name,v.payer_name)),p.needle)>0)
      and (nullif(filters->>'unit','') is null or v.unit=filters->>'unit')
      and (nullif(filters->>'payerGroup','') is null or v.payer_group=filters->>'payerGroup')
      and (p.by_admission or ((p.date_from is null or v.discharged_on>=p.date_from) and (p.date_to is null or v.discharged_on<=p.date_to)))
      and (not p.by_admission or ((p.date_from is null or v.admitted_on>=p.date_from) and (p.date_to is null or v.admitted_on<=p.date_to)))
      and (coalesce(filters->>'quality','')<>'revenue' or v.revenue is null)
  ), hits as (
    select f.* from facts f
    where (nullif(filters->>'category','') is null or f.category=filters->>'category')
      and (nullif(filters->>'payerType','') is null or f.payer_type=filters->>'payerType')
    order by f.id desc
    limit 26 offset (select (page::bigint-1)*25 from params)
  )
  select jsonb_build_object('more',(select count(*)=26 from hits),
    'rows',coalesce((select jsonb_agg(to_jsonb(r) - 'payer_type' - 'category' order by r.id desc)
      from (select * from hits order by id desc limit 25) r),'[]'::jsonb))
  into result;
  return result;
end;
$$;
revoke all on function public.hospitalops_patient_filter_page(uuid,jsonb,integer) from public,anon;
grant execute on function public.hospitalops_patient_filter_page(uuid,jsonb,integer) to authenticated;
