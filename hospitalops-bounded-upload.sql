-- Bounded JSON batches are decoded once into session-private staging relations.
-- One final transaction retains optimistic versions, uniqueness and rollback.
create or replace function public.hospitalops_finish_upload_v2(target_workspace uuid,target_upload text,batch_hashes text[])
returns jsonb language plpgsql security invoker set search_path='' set statement_timeout='55s' as $fn$
declare receipt jsonb;part record;decoded jsonb;n bigint;expected_count bigint;received integer:=0;ordinary jsonb;patient_touched boolean;
begin
 if not exists(select 1 from public.hospitalops_members m where m.workspace_id=target_workspace and m.user_id=auth.uid()) then raise exception 'Workspace access denied' using errcode='42501';end if;
 if target_upload is null or target_upload !~ '^[0-9a-f]{64}$' or batch_hashes is null or cardinality(batch_hashes)<1 or array_lower(batch_hashes,1)<>1 or exists(select 1 from unnest(batch_hashes) h where h is null or h !~ '^[0-9a-f]{64}$') then raise exception 'Invalid upload identity' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(target_workspace::text,0));
 select payload into receipt from public.hospitalops_entries where workspace_id=target_workspace and entry_id='upload~'||target_upload||'~receipt';
 if receipt->>'committed'='true' then return receipt;end if;
 drop table if exists pg_temp.runtut_incoming_upload;
 create temporary table runtut_incoming_upload(entry_key text primary key,action text not null,expected bigint,payload jsonb) on commit drop;
 for part in select entry_id,payload from public.hospitalops_entries where workspace_id=target_workspace and starts_with(entry_id,'upload~'||target_upload||'~batch-') order by entry_id loop
  if received>=cardinality(batch_hashes) or part.entry_id<>'upload~'||target_upload||'~batch-'||lpad(received::text,10,'0') or (part.payload->>'index')::integer is distinct from received or encode(sha256(convert_to(part.payload->>'text','UTF8')),'hex') is distinct from batch_hashes[received+1] then raise exception 'Upload incomplete or checksum mismatch' using errcode='22023';end if;
  decoded:=(part.payload->>'text')::jsonb;
  if decoded is null or jsonb_typeof(decoded)<>'array' or jsonb_array_length(decoded)<1 then raise exception 'Invalid upload batch' using errcode='22023';end if;
  insert into pg_temp.runtut_incoming_upload select c->>'id',c->>'action',(c->>'version')::bigint,c->'payload' from jsonb_array_elements(decoded) c;
  received:=received+1;
 end loop;
 if received<>cardinality(batch_hashes) then raise exception 'Upload incomplete' using errcode='22023';end if;
 if exists(select 1 from pg_temp.runtut_incoming_upload where entry_key is null or action not in ('write','delete') or (action='write' and payload is null) or starts_with(entry_key,'archive~') or starts_with(entry_key,'upload~') or starts_with(entry_key,'record~patient-buckets~') or starts_with(entry_key,'record~patient-extra-buckets~')) then raise exception 'Invalid upload changes' using errcode='22023';end if;
 analyze pg_temp.runtut_incoming_upload;
 -- Metadata/undo participate in the same transaction as visits and custom values.
 for ordinary in select jsonb_agg(jsonb_build_object('id',entry_key,'version',expected,'action',action,'payload',payload)) from (select *,row_number() over(order by entry_key) rn from pg_temp.runtut_incoming_upload where not starts_with(entry_key,'visit~') and not starts_with(entry_key,'value~')) t group by (rn-1)/1000 loop
  perform public.hospitalops_save_entries(target_workspace,ordinary);
 end loop;
 if exists(select 1 from pg_temp.runtut_incoming_upload where starts_with(entry_key,'visit~') and action='write' and substring(entry_key from 7)::jsonb is distinct from jsonb_build_array(btrim(payload->>'registration'),upper(btrim(payload->>'unit')))) then raise exception 'Visit identity mismatch' using errcode='22023';end if;
 drop table if exists pg_temp.runtut_visit_upload;
 create temporary table runtut_visit_upload on commit drop as
 select i.action,i.expected,substring(i.entry_key from 7)::jsonb->>0 as registration_key,substring(i.entry_key from 7)::jsonb->>1 as normalized_unit,v.row_number,v.mrn,v.registration,v.sep_number,v.patient_name,v.admitted_on,v.discharged_on,v.source_category,v.unit,v.payer_name,v.payer_group,v.claim_tariff,v.total_billing,v.payer_type_source,v.lab_exam_source,v.doctor_name,v.care_right,v.care_class,v.company_name,v.policy_number,v.employee_name,v.division,v.employee_group,v.relationship,v.insurance_detail,v.total_insurance,v.claim_detail,v.billing_status,v.source_metadata,v.source_length
 from pg_temp.runtut_incoming_upload i cross join lateral jsonb_populate_record(null::public.hospitalops_patient_visits,i.payload) v where starts_with(i.entry_key,'visit~');
 create unique index on runtut_visit_upload(registration_key,normalized_unit);
 analyze pg_temp.runtut_visit_upload;
 select count(*) into expected_count from pg_temp.runtut_visit_upload;
 patient_touched:=expected_count>0 or exists(select 1 from pg_temp.runtut_incoming_upload where starts_with(entry_key,'value~'));
 with updated as(update public.hospitalops_patient_visits e set row_number=d.row_number,mrn=d.mrn,registration=d.registration,sep_number=d.sep_number,patient_name=d.patient_name,admitted_on=d.admitted_on,discharged_on=d.discharged_on,source_category=d.source_category,unit=d.unit,payer_name=d.payer_name,payer_group=d.payer_group,claim_tariff=d.claim_tariff,total_billing=d.total_billing,payer_type_source=d.payer_type_source,lab_exam_source=d.lab_exam_source,doctor_name=d.doctor_name,care_right=d.care_right,care_class=d.care_class,company_name=d.company_name,policy_number=d.policy_number,employee_name=d.employee_name,division=d.division,employee_group=d.employee_group,relationship=d.relationship,insurance_detail=d.insurance_detail,total_insurance=d.total_insurance,claim_detail=d.claim_detail,billing_status=d.billing_status,source_metadata=d.source_metadata,source_length=d.source_length,version=e.version+1 from pg_temp.runtut_visit_upload d where e.workspace_id=target_workspace and e.registration=d.registration_key and e.unit_key=d.normalized_unit and d.action='write' and d.expected=e.version returning e.id),
 inserted as(insert into public.hospitalops_patient_visits(workspace_id,row_number,mrn,registration,sep_number,patient_name,admitted_on,discharged_on,source_category,unit,payer_name,payer_group,claim_tariff,total_billing,payer_type_source,lab_exam_source,doctor_name,care_right,care_class,company_name,policy_number,employee_name,division,employee_group,relationship,insurance_detail,total_insurance,claim_detail,billing_status,source_metadata,source_length) select target_workspace,d.row_number,d.mrn,d.registration,d.sep_number,d.patient_name,d.admitted_on,d.discharged_on,d.source_category,d.unit,d.payer_name,d.payer_group,d.claim_tariff,d.total_billing,d.payer_type_source,d.lab_exam_source,d.doctor_name,d.care_right,d.care_class,d.company_name,d.policy_number,d.employee_name,d.division,d.employee_group,d.relationship,d.insurance_detail,d.total_insurance,d.claim_detail,d.billing_status,d.source_metadata,d.source_length from pg_temp.runtut_visit_upload d where d.action='write' and d.expected is null on conflict do nothing returning id),
 deleted as(delete from public.hospitalops_patient_visits e using pg_temp.runtut_visit_upload d where e.workspace_id=target_workspace and e.registration=d.registration_key and e.unit_key=d.normalized_unit and d.action='delete' and d.expected=e.version returning e.id)
 select (select count(*) from updated)+(select count(*) from inserted)+(select count(*) from deleted) into n;
 if n<>expected_count then raise exception 'Visit write conflict' using errcode='40001';end if;
 select count(*) into expected_count from pg_temp.runtut_incoming_upload where starts_with(entry_key,'value~');
 with incoming as materialized(select substring(entry_key from 7) key,action,expected,payload from pg_temp.runtut_incoming_upload where starts_with(entry_key,'value~')),
 updated as(update public.hospitalops_patient_values e set field_values=i.payload->'field_values',details=coalesce(i.payload->'details','{}'),version=e.version+1 from incoming i where e.workspace_id=target_workspace and e.entity_key=i.key and i.action='write' and e.version=i.expected returning e.entity_key),
 inserted as(insert into public.hospitalops_patient_values(workspace_id,entity_key,field_values,details) select target_workspace,key,payload->'field_values',coalesce(payload->'details','{}') from incoming where action='write' and expected is null on conflict do nothing returning entity_key),
 deleted as(delete from public.hospitalops_patient_values e using incoming i where e.workspace_id=target_workspace and e.entity_key=i.key and i.action='delete' and e.version=i.expected returning e.entity_key)
 select (select count(*) from updated)+(select count(*) from inserted)+(select count(*) from deleted) into n;
 if n<>expected_count then raise exception 'Custom values write conflict' using errcode='40001';end if;
 if patient_touched then insert into public.hospitalops_entries(workspace_id,entry_id,payload) values(target_workspace,'system~patient-row-revision','{}') on conflict(workspace_id,entry_id) do update set version=hospitalops_entries.version+1;end if;
 select count(*) into n from pg_temp.runtut_incoming_upload;
 receipt:=jsonb_build_object('committed',true,'upload',target_upload,'changes',n,'protocol',2,'committedAt',now());
 insert into public.hospitalops_entries(workspace_id,entry_id,payload) values(target_workspace,'upload~'||target_upload||'~receipt',receipt);
 delete from public.hospitalops_entries where workspace_id=target_workspace and (starts_with(entry_id,'upload~'||target_upload||'~batch-') or starts_with(entry_id,'upload~'||target_upload||'~part-'));
 return receipt;
end;$fn$;
revoke all on function public.hospitalops_finish_upload_v2(uuid,text,text[]) from public,anon;
grant execute on function public.hospitalops_finish_upload_v2(uuid,text,text[]) to authenticated;
notify pgrst,'reload schema';
