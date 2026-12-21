-- Apply after provisioning the Data Explorer source tables. No public schema
-- changes to the chart functions are required: archived rows live separately.
begin;
create table if not exists public.explorer_policy (
 source text primary key, requires_review boolean not null default false,
 writers uuid[], reviewers uuid[]
);
create table if not exists public.explorer_trash (
 source text not null, record_id uuid not null, snapshot jsonb not null,
 actor_id uuid not null, created_at timestamptz not null default now(),
 primary key(source,record_id)
);
create table if not exists public.explorer_history (
 id uuid primary key default gen_random_uuid(), source text not null,
 record_id uuid not null, actor_id uuid not null, operation text not null,
 previous jsonb, current_data jsonb, submitted_by uuid,
 created_at timestamptz not null default now()
);
create index if not exists explorer_history_timeline on public.explorer_history(source,created_at desc);
create index if not exists explorer_record_timeline on public.explorer_history(source,record_id,created_at desc);
create table if not exists public.explorer_requests (
 id uuid primary key default gen_random_uuid(), source text not null,
 actor_id uuid not null, operation text not null, changes jsonb not null,
 created_at timestamptz not null default now()
);
create or replace function public.explorer_bump_revision() returns trigger
 language plpgsql set search_path='' as $$
begin
 new.dkp_revision := old.dkp_revision + 1;
 return new;
end $$;
do $$
declare t text;
begin
 foreach t in array array['explorer_policy','explorer_history','explorer_trash','explorer_requests'] loop
   execute format('alter table public.%I enable row level security',t);
   execute format('revoke all on public.%I from public, anon, authenticated',t);
   execute format('grant select, insert, update, delete on public.%I to service_role',t);
 end loop;
 foreach t in array array[
 'perikanan_rantai_dingin','perikanan_budidaya','perikanan_apdesk',
 'perikanan_catch','perikanan_cpue','perikanan_spr','perikanan_length_frequency','perikanan_length_parameters',
 'sosek_pekerjaan','sosek_kap','sosek_ekonomi','ekologi_lamun','ekologi_mangrove','ekologi_karang'
 ] loop
   insert into public.explorer_policy(source) values(t) on conflict do nothing;
   execute format('alter table public.%I add column if not exists dkp_revision integer not null default 1',t);
   execute format('drop trigger if exists explorer_revision on public.%I',t);
   execute format('create trigger explorer_revision before update on public.%I for each row execute function public.explorer_bump_revision()',t);
   -- Keep existing SELECT policies, including service-only ecology reads.
   execute format('revoke insert, update, delete, truncate on public.%I from public, anon, authenticated',t);
   execute format('grant select, insert, update, delete on public.%I to service_role',t);
 end loop;
end $$;

-- The server validates the schema and derives all identifiers, reference IDs
-- and the actor. A single call either commits the entire batch or none of it.
create or replace function public.manage_explorer(
 p_source text, p_actor uuid, p_action text, p_changes jsonb,
 p_identity text[], p_preview boolean default false, p_request uuid default null
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 policy public.explorer_policy;
 pending public.explorer_requests;
 op text:=p_action;
 batch jsonb:=p_changes;
 item jsonb;
 rid uuid;
 prior jsonb;
 result jsonb;
 vals jsonb;
 cols text;
 changes text[];
 action_name text;
 comparison text;
 duplicate boolean;
 seen jsonb:='{}';
 signature text;
 added int:=0;
 edited int:=0;
 skipped int:=0;
 pos int:=0;
 staged boolean;
 review_batch jsonb:='[]';
 submission uuid;
begin
 if not exists(select 1 from public.users where id=p_actor and role='admin') then raise exception 'forbidden'; end if;
 select * into policy from public.explorer_policy where source=p_source for update;
 if not found then raise exception 'unknown_source'; end if;
 if p_action in ('approve','reject') then
   select * into pending from public.explorer_requests where source=p_source and id=p_request for update;
   if not found then raise exception 'stale'; end if;
   if pending.actor_id=p_actor or (policy.reviewers is not null and (p_actor=any(policy.reviewers)) is not true)
     then raise exception 'forbidden'; end if;
   delete from public.explorer_requests where id=p_request;
   if p_action='reject' then
     insert into public.activity_logs(actor_id,action,entity_type,entity_id,metadata)
     values(p_actor,'DELETE','explorer',p_request,jsonb_build_object('label',p_source,'operation','Tolak pengajuan'));
     return jsonb_build_object('rejected',true);
   end if;
   if not exists(select 1 from public.users where id=pending.actor_id and role='admin')
      or (policy.writers is not null and (pending.actor_id=any(policy.writers)) is not true)
   then raise exception 'forbidden'; end if;
   op:=pending.operation; batch:=pending.changes; submission:=pending.actor_id;
 else
   if policy.writers is not null and (p_actor=any(policy.writers)) is not true then raise exception 'forbidden'; end if;
 end if;
 if op not in ('save','delete','restore','purge') or jsonb_array_length(batch) not between 1 and 500
 then raise exception 'invalid_batch'; end if;
 staged:=policy.requires_review and submission is null;
 if cardinality(p_identity)>0 then
   select string_agg(format('t.%I is not distinct from v.%I',k,k),' and ') into comparison from unnest(p_identity) k;
 end if;
 for item in select * from jsonb_array_elements(batch) loop
   pos:=pos+1;
   rid:=(item->>'id')::uuid;
   prior:=null; result:=null; vals:=item->'values'; changes:=null;
   if op in ('restore','purge') then
     select snapshot into prior from public.explorer_trash where source=p_source and record_id=rid for update;
     vals:=prior;
   elsif rid is not null then
     execute format('select to_jsonb(t) from public.%I t where id=$1 for update',p_source) into prior using rid;
   end if;
   if (rid is not null or op<>'save') and (prior is null or prior->>'dkp_revision' is distinct from item->>'revision')
   then raise exception 'stale:%',pos; end if;
   if rid is not null then
     if seen ? rid::text then raise exception 'duplicate:%',pos; end if;
     seen:=seen||jsonb_build_object(rid::text,true);
   end if;
   if op='save' then
     if vals is null or vals='{}' or vals ?| array['id','created_at','dkp_revision'] then raise exception 'invalid_batch'; end if;
     select string_agg(quote_ident(k),',' order by k),array_agg(k) filter(where prior->k is distinct from vals->k)
       into cols,changes from jsonb_object_keys(vals) k;
     if prior is not null and changes is null then skipped:=skipped+1; continue; end if;
   end if;
   if op in ('save','restore') and comparison is not null then
     select jsonb_agg(vals->k order by k)::text into signature from unnest(p_identity) k;
     if seen ? signature then raise exception 'duplicate:%',pos; end if;
     seen:=seen||jsonb_build_object(signature,true);
     execute format('select exists(select 1 from public.%I t, jsonb_populate_record(null::public.%I,$1) v where t.id is distinct from $2 and %s)',p_source,p_source,comparison)
       into duplicate using vals,rid;
     if duplicate then raise exception 'duplicate:%',pos; end if;
   end if;
   if rid is null then added:=added+1; else edited:=edited+1; end if;
   if staged and not p_preview then
     review_batch:=review_batch||jsonb_build_array(item||jsonb_build_object('previous',prior));
   end if;
   if p_preview or staged then continue; end if;
   if op='delete' then
     insert into public.explorer_trash(source,record_id,snapshot,actor_id) values(p_source,rid,prior,p_actor);
     execute format('delete from public.%I where id=$1',p_source) using rid;
   elsif op in ('restore','purge') then
     delete from public.explorer_trash where source=p_source and record_id=rid;
     if op='restore' then
       vals:=jsonb_set(vals,'{dkp_revision}',to_jsonb((vals->>'dkp_revision')::int+1));
       execute format('insert into public.%I as t select * from jsonb_populate_record(null::public.%I,$1) returning to_jsonb(t)',p_source,p_source) into result using vals;
     else
       -- A pending batch also holds a review copy. Never silently remove a
       -- different record from such a batch. Resolve it before purging.
       if exists(select 1 from public.explorer_requests r where r.source=p_source
           and r.changes @> jsonb_build_array(jsonb_build_object('id',rid)))
       then raise exception 'pending_review'; end if;
       update public.explorer_history set previous=null,current_data=null where source=p_source and record_id=rid;
       prior:=null;
     end if;
   elsif rid is null then
     execute format('insert into public.%I as t (%s) select %s from jsonb_populate_record(null::public.%I,$1) returning to_jsonb(t)',p_source,cols,cols,p_source)
       into result using vals;
     rid:=(result->>'id')::uuid;
   else
     execute format('update public.%I as t set (%s) = (select %s from jsonb_populate_record(null::public.%I,$1)) where t.id=$2 returning to_jsonb(t)',p_source,cols,cols,p_source)
       into result using vals,rid;
   end if;
   action_name:=case when op in ('delete','purge') then 'DELETE' when prior is null or op='restore' then 'INSERT' else 'UPDATE' end;
   insert into public.explorer_history(source,record_id,actor_id,operation,previous,current_data,submitted_by)
     values(p_source,rid,p_actor,op,prior,result,submission);
   insert into public.activity_logs(actor_id,action,entity_type,entity_id,metadata)
     values(p_actor,action_name,'explorer',rid,jsonb_build_object('label',p_source,'operation',op,'changed_fields',changes,'submitted_by',submission));
 end loop;
 if staged and not p_preview and added+edited>0 then
   insert into public.explorer_requests(source,actor_id,operation,changes) values(p_source,p_actor,op,review_batch) returning id into rid;
   insert into public.activity_logs(actor_id,action,entity_type,entity_id,metadata)
     values(p_actor,'INSERT','explorer',rid,jsonb_build_object('label',p_source,'operation','Ajukan perubahan'));
 end if;
 return jsonb_build_object('added',added,'edited',edited,'skipped',skipped,'staged',staged);
end $$;
revoke all on function public.manage_explorer(text,uuid,text,jsonb,text[],boolean,uuid) from public,anon,authenticated;
grant execute on function public.manage_explorer(text,uuid,text,jsonb,text[],boolean,uuid) to service_role;
notify pgrst,'reload schema';
commit;
