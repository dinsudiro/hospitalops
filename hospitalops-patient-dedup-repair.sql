-- One-time, reversible repair. Archives stay inside the same protected workspace.
-- Run in one transaction, together with hospitalops-patient-dedup.sql.
do $repair$
declare target uuid; losers integer; original_count integer;
begin
 if (select count(*) from public.hospitalops_workspaces where name='Ummi Hospital')<>1 then
  raise exception 'Expected exactly one Ummi Hospital workspace';
 end if;
 select id into target from public.hospitalops_workspaces where name='Ummi Hospital';
 lock table public.hospitalops_entries in share row exclusive mode;
 perform pg_advisory_xact_lock(hashtextextended(target::text,0));
 create temporary table runtut_dedup_ranked on commit drop as
 select e.entry_id,r.value as row,r.ordinality as position,
  row_number() over(partition by btrim(r.value->>2),upper(btrim(r.value->>8))
   order by jsonb_array_length(r.value) desc,e.version desc,e.entry_id,r.ordinality) as rank
 from public.hospitalops_entries e cross join lateral jsonb_array_elements(e.payload->'rows') with ordinality r
 where e.workspace_id=target and starts_with(e.entry_id,'record~patient-buckets~');
 select count(*) into original_count from runtut_dedup_ranked;
 select count(*) into losers from runtut_dedup_ranked where rank>1;
 if losers<>3158 or exists(select 1 from runtut_dedup_ranked where rank>1 and jsonb_array_length(row)<>13) then
  raise exception 'Duplicate inventory changed; inspect before repair';
 end if;
 -- Full originals, versions and ordering make recovery possible without loss.
 insert into public.hospitalops_entries(workspace_id,entry_id,payload)
 select target,'record~patient-dedup-backups~dedup-20261209-'||(e.payload->>'id'),
  jsonb_build_object('id','dedup-20261209-'||(e.payload->>'id'),'originalEntryId',e.entry_id,
   'originalVersion',e.version,'originalPayload',e.payload,'archivedAt',now(),
   'reason','Duplicate registration + unit across legacy and expanded imports')
 from public.hospitalops_entries e
 where e.workspace_id=target and e.entry_id in(select entry_id from runtut_dedup_ranked where rank>1);
 with kept as (
  select entry_id,jsonb_agg(row order by position) filter(where rank=1) as rows
  from runtut_dedup_ranked group by entry_id
 )
 update public.hospitalops_entries e
 set payload=jsonb_set(e.payload,'{rows}',coalesce(k.rows,'[]'::jsonb)),version=e.version+1
 from kept k where e.workspace_id=target and e.entry_id=k.entry_id
  and e.entry_id in(select entry_id from runtut_dedup_ranked where rank>1);
 if (select sum(jsonb_array_length(payload->'rows')) from public.hospitalops_entries
     where workspace_id=target and starts_with(entry_id,'record~patient-buckets~'))<>original_count-losers then
  raise exception 'Repair count mismatch';
 end if;
 if exists(select 1 from public.hospitalops_entries e cross join lateral jsonb_array_elements(e.payload->'rows') r
  where e.workspace_id=target and starts_with(e.entry_id,'record~patient-buckets~')
  group by btrim(r->>2),upper(btrim(r->>8)) having count(*)>1) then
  raise exception 'Duplicates remain';
 end if;
end;
$repair$;
