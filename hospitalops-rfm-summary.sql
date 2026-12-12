-- Aggregate visits once per payer; return only the values used by the RFM screen.
create or replace function public.hospitalops_rfm_summary(
 target_workspace uuid, default_rule jsonb, category_rules jsonb default '{}'::jsonb, quality_payer text default null
)
returns jsonb language sql stable security invoker set search_path=''
as $$
with refs as materialized (
 select distinct on (payer_key) payer_key, j->>'name' name, nullif(j->>'type','') payer_type,
 case when min(normalized_type) over(partition by payer_key)<>max(normalized_type) over(partition by payer_key)
  then 'Perlu diperiksa' else nullif(j->>'type','') end mapped_type
 from public.hospitalops_entries e
 cross join lateral jsonb_array_elements(case when jsonb_typeof(e.payload->'rows')='array' then e.payload->'rows' else '[]'::jsonb end) with ordinality x(j,ord)
 cross join lateral (select lower(regexp_replace(btrim(j->>'name'),'[[:space:]]+',' ','g')) payer_key,lower(regexp_replace(btrim(coalesce(j->>'type','')),'[[:space:]]+',' ','g')) normalized_type) k
 where e.workspace_id=target_workspace and e.entry_id like 'record~ref-directory~%' and payer_key<>''
 order by payer_key,e.entry_id,ord
), profiles as materialized (
 select distinct on (payer_key) payer_key,nullif(e.payload->>'type','') payer_type
 from public.hospitalops_entries e
 cross join lateral (select lower(regexp_replace(btrim(e.payload->>'name'),'[[:space:]]+',' ','g')) payer_key) k
 where e.workspace_id=target_workspace and e.entry_id like 'record~partners~%' and payer_key<>''
 order by payer_key,e.entry_id
), rules as materialized (
 select coalesce((select payload from public.hospitalops_entries
 where workspace_id=target_workspace and entry_id='record~analysis-scope~main'),'{}'::jsonb) scope
), visits as materialized (
 select v.id,k.payer_key,v.payer_name,v.discharged_on,v.revenue,v.registration,v.unit,
  coalesce(r.mapped_type,nullif(v.payer_type_source,''),'Belum terpetakan') visit_type
 from public.hospitalops_patient_visits v cross join rules
 cross join lateral (select lower(regexp_replace(btrim(v.payer_name),'[[:space:]]+',' ','g')) payer_key) k
 left join refs r on r.payer_key=k.payer_key
 where v.workspace_id=target_workspace and k.payer_key<>''
 and (quality_payer is null or quality_payer=k.payer_key)
 and not exists (
  select 1 from jsonb_array_elements_text(case when jsonb_typeof(rules.scope->'excludedTypes')='array'
   then rules.scope->'excludedTypes' else '["JKN"]'::jsonb end) e(value)
  where lower(regexp_replace(btrim(e.value),'[[:space:]]+',' ','g'))=
   lower(regexp_replace(btrim(coalesce(r.mapped_type,nullif(v.payer_type_source,''),'Belum terpetakan')),'[[:space:]]+',' ','g'))
 )
 and (rules.scope->'excludeUnmapped' is distinct from 'true'::jsonb
  or lower(regexp_replace(btrim(coalesce(r.mapped_type,nullif(v.payer_type_source,''),'Belum terpetakan')),'[[:space:]]+',' ','g'))
   not in ('','-','—','belum terpetakan','perlu diperiksa'))
), payer as (
 select distinct on (v.payer_key) v.payer_key,v.payer_name name,
   coalesce(r.payer_type,p.payer_type,v.visit_type) payer_type,
   v.visit_type pic_type,'['||to_json(btrim(v.registration))::text||','||to_json(upper(btrim(coalesce(v.unit,''))))::text||']' split_key
 from visits v left join refs r using(payer_key) left join profiles p using(payer_key)
 order by v.payer_key,v.id
), allocations as materialized (
 select distinct on (entry.key) entry.key, coalesce(entry.value->>'accountPicId','') account_pic
 from public.hospitalops_entries e
 cross join lateral jsonb_each(case when jsonb_typeof(e.payload->'values')='object' then e.payload->'values' else '{}'::jsonb end) entry
 where e.workspace_id=target_workspace and e.entry_id like 'record~team-allocations~%'
 order by entry.key,e.entry_id
), assigned as (
 select p.payer_key,p.name,p.payer_type,v.discharged_on,v.revenue,v.registration,v.id,p.pic_type,a.account_pic,
  case when jsonb_typeof(category_rules->p.payer_type)='object' then category_rules->p.payer_type else default_rule end rule
 from visits v join payer p using(payer_key) left join allocations a on a.key=p.split_key
), dated as (
 select *,nullif(rule->>'from','')::date date_from,nullif(rule->>'to','')::date date_to
 from assigned
), facts as (
 select payer_key,name,payer_type,rule,date_from,date_to,pic_type,account_pic,
  max(discharged_on) filter(where discharged_on<=date_to) last,
  count(*) filter(where discharged_on is null) issues,
  count(*) filter(where discharged_on<=date_to and (date_from is null or discharged_on>=date_from)) visits,
  count(*) filter(where discharged_on<=date_to and (date_from is null or discharged_on>=date_from) and revenue is null) missing,
  count(distinct date_trunc('month',discharged_on::timestamp)) filter(where discharged_on<=date_to and (date_from is null or discharged_on>=date_from)) f,
  sum(revenue) filter(where discharged_on<=date_to and (date_from is null or discharged_on>=date_from)) revenue
 from dated group by payer_key,name,payer_type,rule,date_from,date_to,pic_type,account_pic
), metrics as (
 select *,date_to-last r,case when visits=0 and last is not null then 0 else revenue end m
 from facts
)
select case when quality_payer is not null then (
 select jsonb_build_object('rows',coalesce(jsonb_agg(to_jsonb(q) - 'id' - 'total' order by q.id),'[]'::jsonb),'total',coalesce(max(q.total),0))
 from (select id,registration,discharged_on,count(*) over() total from dated
  where discharged_on is null or (revenue is null and discharged_on<=date_to and (date_from is null or discharged_on>=date_from))
  order by id limit 100) q
) else coalesce(jsonb_agg(jsonb_build_object(
 'key',payer_key,'name',name,'type',payer_type,'picType',pic_type,'accountPicId',account_pic,'last',last,'r',r,'f',f,'m',m,'issues',issues,
 'missing',missing,'visits',visits,'from',date_from,'to',date_to,'error',rule->>'error',
 'segment',case
  when rule?'error' then 'Periode belum valid'
  when last is null then case when issues>0 then 'Tanggal belum tersedia' else 'Belum ada transaksi' end
  when m is null then 'Pendapatan belum tersedia'
  when r>=(rule->>'lostDays')::numeric then 'Lost'
  when r<=(rule->>'recentDays')::numeric and f>=(rule->>'activeMonths')::numeric and m>=(rule->>'high')::numeric then 'Champion'
  when r<=(rule->>'recentDays')::numeric and f>=(rule->>'activeMonths')::numeric and m>=(rule->>'medium')::numeric then 'Loyal'
  when m>=(rule->>'high')::numeric then 'Potential' else 'Need Attention' end
) order by payer_key),'[]'::jsonb) end
from metrics;
$$;
revoke all on function public.hospitalops_rfm_summary(uuid,jsonb,jsonb,text) from public,anon;
grant execute on function public.hospitalops_rfm_summary(uuid,jsonb,jsonb,text) to authenticated;
