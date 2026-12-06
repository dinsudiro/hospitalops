-- Managed staff accounts. Existing memberships retain their current access.
alter table public.hospitalops_members drop constraint hospitalops_members_role_check;
alter table public.hospitalops_members add constraint hospitalops_members_role_check check(role in ('owner','manager','staff'));
alter table public.hospitalops_members add column is_active boolean not null default true,
 add column password_pending boolean not null default false,
 add column display_name text, add column email text, add column created_by uuid references auth.users(id);
create or replace function hospitalops_private.member_role(w uuid) returns text language sql stable security definer set search_path='' as $$
 select role from public.hospitalops_members where workspace_id=w and user_id=auth.uid() and is_active and not password_pending and coalesce(auth.jwt()->'app_metadata'->>'hospitalops_password_pending','false')<>'true'
$$;
revoke all on function hospitalops_private.member_role(uuid) from public,anon;
grant execute on function hospitalops_private.member_role(uuid) to authenticated;
alter policy hospitalops_members_own_select on public.hospitalops_members using(user_id=(select auth.uid()) or hospitalops_private.member_role(workspace_id) in ('owner','manager'));
alter policy hospitalops_workspace_member_select on public.hospitalops_workspaces using(hospitalops_private.member_role(id) is not null);
alter policy hospitalops_owner_grants_members on public.hospitalops_members with check(hospitalops_private.is_owner(workspace_id) and role='owner' and user_id=(select auth.uid()) and not password_pending and is_active);
alter policy hospitalops_workspace_owner_insert on public.hospitalops_workspaces with check(owner_id=(select auth.uid()) and coalesce(auth.jwt()->'app_metadata'->>'hospitalops_password_pending','false')<>'true' and exists(select 1 from public.hospitalops_members m where m.user_id=(select auth.uid()) and m.role='owner' and m.is_active and not m.password_pending));
drop policy hospitalops_member_entries on public.hospitalops_entries;
create policy hospitalops_entries_read on public.hospitalops_entries for select to authenticated using(hospitalops_private.member_role(workspace_id) is not null);
create policy hospitalops_entries_insert on public.hospitalops_entries for insert to authenticated with check(hospitalops_private.member_role(workspace_id) in ('owner','manager') or (hospitalops_private.member_role(workspace_id)='staff' and entry_id like 'record~team-pic-requests~%'));
create policy hospitalops_entries_update on public.hospitalops_entries for update to authenticated using(hospitalops_private.member_role(workspace_id) in ('owner','manager') or (hospitalops_private.member_role(workspace_id)='staff' and entry_id like 'record~team-pic-requests~%')) with check(hospitalops_private.member_role(workspace_id) in ('owner','manager') or (hospitalops_private.member_role(workspace_id)='staff' and entry_id like 'record~team-pic-requests~%'));
create policy hospitalops_entries_delete on public.hospitalops_entries for delete to authenticated using(hospitalops_private.member_role(workspace_id) in ('owner','manager') and entry_id not like 'record~team-pic-requests~%');
create unique index hospitalops_pic_account_unique on public.hospitalops_entries(workspace_id,(payload->>'userId')) where entry_id like 'record~team-members~%' and coalesce(payload->>'userId','')<>'';

create or replace function public.hospitalops_provision_staff(w uuid,actor_id uuid,target_id uuid,staff_role text,staff_name text,staff_email text,pic_id text)
returns void language plpgsql security invoker set search_path='' as $$
declare actor_role text; profile jsonb; k text; existing_link text;
begin
 perform 1 from public.hospitalops_workspaces where id=w for update;
 select role into actor_role from public.hospitalops_members where workspace_id=w and user_id=actor_id and is_active and not password_pending;
 if actor_role is null or actor_role not in ('owner','manager') or staff_role not in ('staff','manager') or (actor_role='manager' and staff_role<>'staff') or actor_id=target_id then raise exception 'Staff provisioning denied' using errcode='42501'; end if;
 if length(btrim(staff_name)) not between 1 and 100 or length(staff_email)>254 or pic_id !~ '^[a-z0-9-]{1,128}$' then raise exception 'Invalid staff profile' using errcode='22023'; end if;
 k:='record~team-members~'||pic_id;
 select payload into profile from public.hospitalops_entries where workspace_id=w and entry_id=k for update;
 if coalesce(profile->>'userId','')<>'' then raise exception 'PIC already linked' using errcode='23505'; end if;
 insert into public.hospitalops_members(workspace_id,user_id,role,display_name,email,created_by,password_pending) values(w,target_id,staff_role,btrim(staff_name),lower(staff_email),actor_id,true);
 profile:=coalesce(profile,'{}'::jsonb)||jsonb_build_object('id',pic_id,'name',btrim(staff_name),'username',lower(staff_email),'userId',target_id::text,'active',true);
 insert into public.hospitalops_entries(workspace_id,entry_id,payload) values(w,k,profile) on conflict(workspace_id,entry_id) do update set payload=excluded.payload,version=hospitalops_entries.version+1;
end $$;
revoke all on function public.hospitalops_provision_staff(uuid,uuid,uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.hospitalops_provision_staff(uuid,uuid,uuid,text,text,text,text) to service_role;

-- Canonical source for approval checks, using the same payer and visit precedence as the app.
create or replace function hospitalops_private.visit_pic(w uuid,k text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r jsonb; a jsonb; profile jsonb; typ text; payer text; pid text; pname text; seed text; rm text; pk text; shares jsonb;
begin
 select x into r from public.hospitalops_entries e cross join lateral jsonb_array_elements(coalesce(e.payload->'rows','[]')) x where e.workspace_id=w and e.entry_id like 'record~patient-buckets~%' and btrim(x->>2)=(k::jsonb->>0) and upper(btrim(x->>8))=(k::jsonb->>1) limit 1;
 if r is null then raise exception 'Patient visit not found' using errcode='22023'; end if;
 rm:=btrim(r->>1);pk:=upper(regexp_replace(regexp_replace(rm,'[^a-zA-Z0-9]','','g'),'^0+',''));
 pk:=case when pk<>'' and upper(rm) not in ('-','OTC') and rm !~ '[/ :]' then 'rm:'||pk else 'visit:'||k end;
 select e.payload->'values'->k into a from public.hospitalops_entries e where e.workspace_id=w and e.entry_id like 'record~team-allocations~%' and e.payload->'values' ? k limit 1;
 if a is not null then return jsonb_build_object('patientKey',pk,'assignment',a,'row',r);end if;
 payer:=lower(regexp_replace(btrim(r->>9),'\s+',' ','g'));
 select e.payload into profile from public.hospitalops_entries e where e.workspace_id=w and e.entry_id like 'record~partners~%' and lower(regexp_replace(btrim(e.payload->>'name'),'\s+',' ','g'))=payer limit 1;
 pid:=nullif(profile->>'accountPicId','');
 if pid is null then
  select x->>'type' into typ from public.hospitalops_entries e cross join lateral jsonb_array_elements(coalesce(e.payload->'rows','[]')) x where e.workspace_id=w and e.entry_id like 'record~ref-directory~%' and lower(regexp_replace(btrim(x->>'name'),'\s+',' ','g'))=payer limit 1;
  typ:=lower(regexp_replace(coalesce(typ,r->>13,''),'[^a-zA-Z0-9]','','g'));payer:=regexp_replace(payer,'[^a-z0-9]','','g');
  if typ ~ 'bpjskesehatan|jkn' or payer ~ 'bpjskesehatan|jasaraharja|^jr$' then seed:=null;
  elsif payer ~ 'bpjs(tk|ketenagakerjaan)' or (typ ~ 'bpjs(tk|ketenagakerjaan)' and typ !~ 'jr') or typ='komunitas' then seed:='marketing-candra';
  elsif typ in ('asuransi','insurance','asuransiswasta') then seed:='marketing-resty';
  elsif typ in ('perusahaan','mitrarumahsakit','rumahsakit','rs') then seed:='marketing-syaeful';end if;
  pid:=seed;
  if seed is not null and not exists(select 1 from public.hospitalops_entries where workspace_id=w and entry_id='record~team-members~'||seed) then
   pname:=replace(seed,'marketing-','');
   select payload->>'id' into pid from public.hospitalops_entries where workspace_id=w and entry_id like 'record~team-members~%' and lower(payload->>'name')=pname and coalesce((payload->>'active')::boolean,true) limit 1;
   if pid is null and not exists(select 1 from public.hospitalops_entries where workspace_id=w and entry_id like 'record~team-members~%' and lower(payload->>'name')=pname) then pid:=seed;end if;
  end if;
 end if;
 if pid is not null and exists(select 1 from public.hospitalops_entries where workspace_id=w and entry_id='record~team-members~'||pid and payload->>'active'='false') then pid:=null;end if;
 if pid is not null then a:=jsonb_build_object('patientKey',pk,'accountPicId',pid,'primaryPicId',pid,'shares',jsonb_build_array(jsonb_build_object('picId',pid,'bp',10000)));end if;
 return jsonb_build_object('patientKey',pk,'assignment',a,'row',r);
end $$;
revoke all on function hospitalops_private.visit_pic(uuid,text) from public,anon,authenticated;

create or replace function hospitalops_private.check_pic_request() returns trigger language plpgsql security definer set search_path='' as $$
declare p jsonb:=new.payload; prior jsonb; ev jsonb; caller_role text; own_pic text; info jsonb; a jsonb; principal text; signature jsonb; proposed jsonb; total numeric; count_pics int; uniq_pics int; key text;
begin
 if new.entry_id not like 'record~team-pic-requests~%' then return new;end if;
 caller_role:=hospitalops_private.member_role(new.workspace_id);
 if caller_role is null then raise exception 'Active membership required' using errcode='42501';end if;
 select payload->>'id' into own_pic from public.hospitalops_entries where workspace_id=new.workspace_id and entry_id like 'record~team-members~%' and payload->>'userId'=auth.uid()::text and payload->>'active' is distinct from 'false' limit 1;
 if p->>'id' is distinct from split_part(new.entry_id,'~',3) or jsonb_typeof(p->'events')<>'array' then raise exception 'Invalid request record';end if;
 ev:=p->'events'->-1;key:=p->>'key';
 if tg_op='INSERT' then
  if own_pic is null or p->>'requesterId' is distinct from own_pic or ev->>'action'<>'submitted' or jsonb_array_length(p->'events')<>1 then raise exception 'Request must be submitted by its linked PIC' using errcode='42501';end if;
  perform pg_advisory_xact_lock(hashtextextended(new.workspace_id::text||key,0));
  if exists(select 1 from public.hospitalops_entries where workspace_id=new.workspace_id and entry_id like 'record~team-pic-requests~%' and payload->>'key'=key and payload->>'status' in ('pending','acknowledged')) then raise exception 'Pending request already exists' using errcode='23505';end if;
  info:=hospitalops_private.visit_pic(new.workspace_id,key);a:=info->'assignment';
  principal:=case when a->>'cleared'='true' then '' else coalesce(nullif(a->>'accountPicId',''),a->>'primaryPicId','') end;
  if p->>'patientKey' is distinct from info->>'patientKey' or coalesce(p->>'primaryId','')<>principal or coalesce(p->>'accountPicId','')<>coalesce(case when a->>'cleared'='true' then '' else a->>'accountPicId' end,'') or p->>'status'<>case when principal='' then 'acknowledged' else 'pending' end then raise exception 'Request does not match patient PIC';end if;
  if a->>'patientKey' is not null and a->>'patientKey' is distinct from info->>'patientKey' then raise exception 'Patient identity changed';end if;
  signature:=case when a is null or a='null'::jsonb or a->>'cleared'='true' then 'null'::jsonb else jsonb_build_object('patientKey',a->>'patientKey','accountPicId',coalesce(a->>'accountPicId',''),'primaryPicId',coalesce(a->>'primaryPicId',''),'shares',(select jsonb_agg(jsonb_build_array(s->>'picId',(s->>'bp')::int) order by s->>'picId') from jsonb_array_elements(a->'shares') s)) end;
  if (p->>'baseSignature')::jsonb is distinct from signature then raise exception 'PIC snapshot does not match';end if;
  p:=p||jsonb_build_object('patientName',info->'row'->>4,'registration',info->'row'->>2,'unit',info->'row'->>8,'payer',info->'row'->>9);
  if btrim(p->>'reason')='' or length(p->>'reason')>700 then raise exception 'Request reason required';end if;
  select sum((s->>'bp')::numeric),count(*),count(distinct s->>'picId') into total,count_pics,uniq_pics from jsonb_array_elements(p->'shares') s where (s->>'bp')::numeric>0 and (s->>'bp')::numeric<=10000 and (s->>'bp')::numeric=trunc((s->>'bp')::numeric);
  if total<>10000 or count_pics<>jsonb_array_length(p->'shares') or count_pics<>uniq_pics or count_pics not between 1 and 8 or not exists(select 1 from jsonb_array_elements(p->'shares') s where s->>'picId'=own_pic) then raise exception 'Invalid contribution shares';end if;
 else
  prior:=old.payload;
  if prior->>'status' not in ('pending','acknowledged') or (p-'status'-'events'-'serverEvents') is distinct from (prior-'status'-'events'-'serverEvents') or jsonb_array_length(p->'events')<>jsonb_array_length(prior->'events')+1 or ((p->'events')-(jsonb_array_length(p->'events')-1)) is distinct from prior->'events' then raise exception 'Request history is immutable';end if;
  if p->>'status'='acknowledged' then
   if prior->>'status'<>'pending' or own_pic is null or own_pic is distinct from prior->>'primaryId' or ev->>'action'<>'acknowledge' then raise exception 'Only the account PIC can acknowledge' using errcode='42501';end if;
   info:=hospitalops_private.visit_pic(new.workspace_id,key);a:=info->'assignment';if p->>'patientKey' is distinct from info->>'patientKey' then raise exception 'Patient identity changed';end if;
   signature:=case when a is null or a='null'::jsonb or a->>'cleared'='true' then 'null'::jsonb else jsonb_build_object('patientKey',a->>'patientKey','accountPicId',coalesce(a->>'accountPicId',''),'primaryPicId',coalesce(a->>'primaryPicId',''),'shares',(select jsonb_agg(jsonb_build_array(s->>'picId',(s->>'bp')::int) order by s->>'picId') from jsonb_array_elements(a->'shares') s)) end;
   if (p->>'baseSignature')::jsonb is distinct from signature then raise exception 'PIC changed after request';end if;
  elsif p->>'status'='approved' then
   if caller_role not in ('owner','manager') or prior->>'status'<>'acknowledged' or ev->>'action'<>'approve' then raise exception 'Manager approval requires PIC acknowledgement' using errcode='42501';end if;
   info:=hospitalops_private.visit_pic(new.workspace_id,key);a:=info->'assignment';
   if p->>'patientKey' is distinct from info->>'patientKey' or a->>'primaryPicId' is distinct from p->>'requesterId' or a->>'accountPicId' is distinct from p->>'accountPicId' or (select jsonb_agg(jsonb_build_array(s->>'picId',(s->>'bp')::int) order by s->>'picId') from jsonb_array_elements(a->'shares') s) is distinct from (select jsonb_agg(jsonb_build_array(s->>'picId',(s->>'bp')::int) order by s->>'picId') from jsonb_array_elements(p->'shares') s) then raise exception 'Approved allocation does not match request';end if;
  elsif p->>'status'='rejected' then
   if caller_role not in ('owner','manager') or ev->>'action'<>'reject' or coalesce(btrim(ev->>'note'),'')='' then raise exception 'Manager rejection reason required' using errcode='42501';end if;
  elsif p->>'status'='cancelled' then
   if own_pic is null or own_pic is distinct from prior->>'requesterId' or ev->>'action'<>'cancel' then raise exception 'Only requester can cancel' using errcode='42501';end if;
  else raise exception 'Invalid request transition';end if;
 end if;
 -- Server identity and timestamp replace client-supplied audit labels.
 ev:=ev||jsonb_build_object('actor',(select email from auth.users where id=auth.uid()),'actorUserId',auth.uid()::text,'picId',coalesce(own_pic,''),'at',to_char(clock_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));
 new.payload:=jsonb_set(p,'{serverEvents}',case when tg_op='UPDATE' then coalesce(old.payload->'serverEvents','[]'::jsonb) else '[]'::jsonb end||jsonb_build_array(ev));return new;
end $$;
revoke all on function hospitalops_private.check_pic_request() from public,anon,authenticated;
create trigger hospitalops_pic_request_guard before insert or update on public.hospitalops_entries for each row execute function hospitalops_private.check_pic_request();
