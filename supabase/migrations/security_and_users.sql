-- VolunteerHub security, organization workflow, privacy consent and audit migration.
-- Apply after schema.sql/production_hardening.sql. Designed for safe re-runs.
begin;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;
create or replace function public.is_admin_aal2() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select public.is_admin() and coalesce(auth.jwt()->>'aal','') = 'aal2';
$$;
create or replace function public.is_current_user_blocked() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_blocked);
$$;
create or replace function public.is_current_user_org_owner(org_id uuid) returns boolean
language sql stable security definer set search_path = public, auth as $$
  select exists (select 1 from public.organizations o join public.profiles p on p.id=o.owner_user_id where o.id = org_id and o.owner_user_id = auth.uid() and o.status = 'approved' and p.role='organization' and not p.is_blocked);
$$;
revoke all on function public.is_admin() from public;
revoke all on function public.is_admin_aal2() from public;
revoke all on function public.is_current_user_blocked() from public;
revoke all on function public.is_current_user_org_owner(uuid) from public;
grant execute on function public.is_admin() to anon, authenticated, service_role;
grant execute on function public.is_admin_aal2() to authenticated, service_role;
grant execute on function public.is_current_user_blocked() to authenticated, service_role;
grant execute on function public.is_current_user_org_owner(uuid) to authenticated, service_role;

alter table public.profiles add column if not exists is_blocked boolean not null default false;
alter table public.profiles add column if not exists blocked_at timestamptz;
alter table public.profiles add column if not exists blocked_reason text;
alter table public.profiles add column if not exists last_seen_at timestamptz;
alter table public.profiles add column if not exists privacy_accepted_at timestamptz;
alter table public.profiles add column if not exists privacy_policy_version text;
alter table public.profiles add column if not exists terms_version text;
do $$ declare c record; begin
  for c in select conname from pg_constraint where conrelid='public.profiles'::regclass and contype='c' and pg_get_constraintdef(oid) ilike '%role%' loop
    execute format('alter table public.profiles drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.profiles add constraint profiles_role_check check (role in ('user','organization','admin'));

alter table public.organizations add column if not exists owner_user_id uuid references public.profiles(id) on delete restrict;
alter table public.organizations add column if not exists contact_person text not null default '';
alter table public.organizations add column if not exists email text not null default '';
alter table public.organizations add column if not exists phone text not null default '';
alter table public.organizations add column if not exists website_url text not null default '';
alter table public.organizations add column if not exists status text not null default 'approved';
alter table public.organizations add column if not exists is_trusted boolean not null default false;
alter table public.organizations add column if not exists rejection_reason text;
alter table public.organizations add column if not exists approved_at timestamptz;
alter table public.organizations add column if not exists approved_by uuid references public.profiles(id) on delete set null;
alter table public.organizations drop constraint if exists organizations_status_check;
alter table public.organizations add constraint organizations_status_check check (status in ('pending','approved','rejected'));
update public.organizations set approved_at=created_at where status='approved' and approved_at is null;
create unique index if not exists organizations_owner_user_idx on public.organizations(owner_user_id) where owner_user_id is not null;
create table if not exists public.organization_private (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  owner_user_id uuid not null references public.profiles(id) on delete restrict,
  contact_person text not null default '', email text not null default '', phone text not null default '', website_url text not null default '', updated_at timestamptz not null default now()
);
alter table public.organization_private enable row level security;
revoke all on public.organization_private from anon,authenticated;
grant select on public.organization_private to authenticated;
grant all on public.organization_private to service_role;
drop policy if exists organization_private_owner_read on public.organization_private;
drop policy if exists organization_private_admin_read on public.organization_private;
create policy organization_private_owner_read on public.organization_private for select to authenticated using (owner_user_id=auth.uid());
create policy organization_private_admin_read on public.organization_private for select to authenticated using (public.is_admin_aal2());
create or replace function public.get_my_organization() returns table(id uuid,name text,initials text,about text,logo_url text,status text,is_trusted boolean,created_at timestamptz)
language sql stable security definer set search_path=public,auth as $$
  select o.id,o.name,o.initials,o.about,o.logo_url,o.status,o.is_trusted,o.created_at from public.organizations o where o.owner_user_id=auth.uid() limit 1;
$$;
revoke all on function public.get_my_organization() from public,anon;
grant execute on function public.get_my_organization() to authenticated;

alter table public.programs add column if not exists rejection_reason text;
alter table public.programs add column if not exists submitted_by uuid references public.profiles(id) on delete set null;
alter table public.programs add column if not exists approved_at timestamptz;
update public.programs set approved_at=created_at where status='active' and approved_at is null;

create table if not exists public.privacy_consents (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
  policy_version text not null, terms_version text not null default '1.0', accepted_at timestamptz not null default now(), source text not null default 'signup'
);
alter table public.privacy_consents add column if not exists terms_version text not null default '1.0';
create index if not exists privacy_consents_user_created_idx on public.privacy_consents(user_id, accepted_at desc);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(), user_id uuid references public.profiles(id) on delete set null,
  action text not null check (action in ('signup','login','logout','view_program','apply','save_program','unsave_program','profile_update','email_verified','organization_application','organization_approved')),
  entity_type text, entity_id uuid, metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);
create index if not exists activity_logs_user_created_idx on public.activity_logs(user_id, created_at desc);
create index if not exists activity_logs_created_idx on public.activity_logs(created_at);
create table if not exists public.auth_login_attempts (
  email_hash text primary key, failed_attempts integer not null default 0, window_started_at timestamptz not null default now(), locked_until timestamptz, updated_at timestamptz not null default now()
);
alter table public.auth_login_attempts enable row level security;
revoke all on public.auth_login_attempts from anon,authenticated;
grant all on public.auth_login_attempts to service_role;
create or replace function public.check_login_attempt_limit(input_email text) returns table(is_locked boolean,retry_after integer)
language plpgsql security definer set search_path=public,extensions as $$
declare h text; r public.auth_login_attempts%rowtype;
begin
  h:=encode(digest(lower(trim(input_email)),'sha256'),'hex');
  delete from public.auth_login_attempts where updated_at<now()-interval '1 day';
  insert into public.auth_login_attempts(email_hash) values(h) on conflict(email_hash) do nothing;
  select * into r from public.auth_login_attempts where email_hash=h for update;
  if r.locked_until is not null and r.locked_until>now() then return query select true,greatest(1,ceil(extract(epoch from r.locked_until-now()))::integer);return;end if;
  if r.window_started_at<now()-interval '60 seconds' then update public.auth_login_attempts set failed_attempts=0,locked_until=null,window_started_at=now(),updated_at=now() where email_hash=h;r.failed_attempts:=0;end if;
  if r.failed_attempts>=5 then update public.auth_login_attempts set locked_until=now()+interval '60 seconds',updated_at=now() where email_hash=h;return query select true,60;return;end if;
  return query select false,0;
end;$$;
create or replace function public.record_login_failure(input_email text) returns table(is_locked boolean,retry_after integer)
language plpgsql security definer set search_path=public,extensions as $$
declare h text; r public.auth_login_attempts%rowtype;
begin
  h:=encode(digest(lower(trim(input_email)),'sha256'),'hex');
  insert into public.auth_login_attempts(email_hash) values(h) on conflict(email_hash) do nothing;
  select * into r from public.auth_login_attempts where email_hash=h for update;
  if r.window_started_at<now()-interval '60 seconds' then update public.auth_login_attempts set failed_attempts=0,locked_until=null,window_started_at=now(),updated_at=now() where email_hash=h returning * into r; end if;
  if r.locked_until is not null and r.locked_until>now() then return query select true,greatest(1,ceil(extract(epoch from r.locked_until-now()))::integer);return;end if;
  update public.auth_login_attempts set failed_attempts=failed_attempts+1,locked_until=case when failed_attempts+1>=5 then now()+interval '60 seconds' else null end,updated_at=now() where email_hash=h returning * into r;
  return query select coalesce(r.locked_until>now(),false),case when r.locked_until>now() then greatest(1,ceil(extract(epoch from r.locked_until-now()))::integer) else 0 end;
end;$$;
create or replace function public.clear_login_attempts(input_email text) returns void
language sql security definer set search_path=public,extensions as $$ delete from public.auth_login_attempts where email_hash=encode(digest(lower(trim(input_email)),'sha256'),'hex'); $$;
revoke all on function public.check_login_attempt_limit(text),public.record_login_failure(text),public.clear_login_attempts(text) from public,anon,authenticated;
grant execute on function public.check_login_attempt_limit(text),public.record_login_failure(text),public.clear_login_attempts(text) to service_role;
create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(), admin_user_id uuid,
  action text not null, entity_type text not null, entity_id uuid, target_user_id uuid,
  metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);
create index if not exists admin_audit_log_created_idx on public.admin_audit_log(created_at desc);
-- Audit identifiers are intentionally immutable historical UUIDs, not cascading foreign keys.
do $$ declare c record; begin
  for c in select conname from pg_constraint where conrelid='public.admin_audit_log'::regclass and contype='f' loop
    execute format('alter table public.admin_audit_log drop constraint %I', c.conname);
  end loop;
end $$;

-- Preserve application history on account deletion by detaching its user id.
alter table public.applications alter column user_id drop not null;
do $$ declare c record; begin
  for c in select conname from pg_constraint where conrelid='public.applications'::regclass and contype='f' and pg_get_constraintdef(oid) ilike '%user_id%' loop
    execute format('alter table public.applications drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.applications add constraint applications_user_id_fkey foreign key(user_id) references public.profiles(id) on delete set null;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public, auth as $$
declare org jsonb; accepted boolean; new_org_id uuid;
begin
  accepted := coalesce((new.raw_user_meta_data->>'privacy_accepted')::boolean, false);
  if not accepted and new.invited_at is null then raise exception 'Privacy policy and terms consent is required';end if;
  insert into public.profiles(id, full_name, phone, role, privacy_accepted_at, privacy_policy_version,terms_version)
  values(new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.raw_user_meta_data->>'phone', 'user', case when accepted then now() else null end, case when accepted then coalesce(new.raw_user_meta_data->>'privacy_policy_version','1.0') else null end,case when accepted then coalesce(new.raw_user_meta_data->>'terms_version','1.0') else null end)
  on conflict(id) do nothing;
  if accepted then
    insert into public.privacy_consents(user_id,policy_version,terms_version) values(new.id,coalesce(new.raw_user_meta_data->>'privacy_policy_version','1.0'),coalesce(new.raw_user_meta_data->>'terms_version','1.0'));
  end if;
  if new.raw_user_meta_data->>'account_type'='organization' then
    org := new.raw_user_meta_data->'organization';
    if org is not null and length(trim(coalesce(org->>'name',''))) > 1 then
      if length(trim(org->>'name'))>120 or length(coalesce(org->>'contact_person',''))>120 or length(coalesce(org->>'phone',''))>40 or length(coalesce(org->>'about',''))>1200 or (coalesce(org->>'website_url','')<>'' and coalesce(org->>'website_url','') !~ '^https?://[^[:space:]]+$') then raise exception 'Invalid organization registration data';end if;
      insert into public.organizations(owner_user_id,name,initials,about,status)
      values(new.id,trim(org->>'name'),upper(left(trim(org->>'name'),2)),coalesce(org->>'about',''),'pending') returning id into new_org_id;
      insert into public.organization_private(organization_id,owner_user_id,contact_person,email,phone,website_url)
      values(new_org_id,new.id,coalesce(org->>'contact_person',''),coalesce(org->>'email',new.email,''),coalesce(org->>'phone',''),coalesce(org->>'website_url',''));
      insert into public.activity_logs(user_id,action,entity_type,metadata) values(new.id,'organization_application','organization','{"status":"pending"}'::jsonb);
    end if;
  end if;
  insert into public.activity_logs(user_id,action,entity_type) values(new.id,'signup','profile');
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
create or replace function public.handle_auth_user_update() returns trigger language plpgsql security definer set search_path=public,auth as $$
begin
  if new.last_sign_in_at is distinct from old.last_sign_in_at then update public.profiles set last_seen_at=new.last_sign_in_at where id=new.id;end if;
  if old.email_confirmed_at is null and new.email_confirmed_at is not null then insert into public.activity_logs(user_id,action,entity_type) values(new.id,'email_verified','profile');end if;
  return new;
end;$$;
drop trigger if exists on_auth_user_updated_for_profile on auth.users;
create trigger on_auth_user_updated_for_profile after update of last_sign_in_at,email_confirmed_at on auth.users for each row execute function public.handle_auth_user_update();

create or replace function public.protect_profile_role_and_block() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  if (new.role is distinct from old.role or new.is_blocked is distinct from old.is_blocked or new.blocked_at is distinct from old.blocked_at or new.blocked_reason is distinct from old.blocked_reason) and auth.uid() is not null and not public.is_admin_aal2() and coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Role and moderation fields require an authorized admin session';
  end if;
  return new;
end;
$$;
drop trigger if exists protect_profile_privileged_fields on public.profiles;
create trigger protect_profile_privileged_fields before update on public.profiles for each row execute function public.protect_profile_role_and_block();

create or replace function public.protect_organization_review() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  if tg_op='INSERT' then
    if auth.uid() is not null and not public.is_admin_aal2() and coalesce(auth.role(),'') <> 'service_role' then raise exception 'Organizations can only be created through the verified registration flow'; end if;
  elsif auth.uid() is not null and not public.is_admin_aal2() and coalesce(auth.role(),'') <> 'service_role' then
    if new.owner_user_id is distinct from old.owner_user_id or new.status is distinct from old.status or new.is_trusted is distinct from old.is_trusted or new.approved_by is distinct from old.approved_by or new.approved_at is distinct from old.approved_at or new.rejection_reason is distinct from old.rejection_reason then
      raise exception 'Organization review fields are restricted';
    end if;
    if old.owner_user_id is distinct from auth.uid() then raise exception 'Organization owner mismatch'; end if;
  end if;
  return new;
end;
$$;
drop trigger if exists protect_organization_review_fields on public.organizations;
create trigger protect_organization_review_fields before insert or update on public.organizations for each row execute function public.protect_organization_review();

create or replace function public.protect_program_submission() returns trigger
language plpgsql security definer set search_path = public, auth as $$
declare org public.organizations%rowtype;
begin
  if auth.uid() is null or coalesce(auth.role(),'')='service_role' or public.is_admin_aal2() then return new; end if;
  if tg_op='UPDATE' then
    if new.organization_id is distinct from old.organization_id or new.status is distinct from old.status or new.rejection_reason is distinct from old.rejection_reason or new.approved_at is distinct from old.approved_at then raise exception 'Program moderation fields are restricted'; end if;
    if old.submitted_by is distinct from auth.uid() then raise exception 'Program owner mismatch'; end if;
  end if;
  if length(trim(coalesce(new.title,'')))<3 or length(new.title)>160 or length(coalesce(new.description,''))>1200 or coalesce(new.slug,'')!~'^[a-z0-9-]+$' then raise exception 'Invalid program data';end if;
  if new.category not in ('Könüllülük','Layihələr','Təcrübə','Tədbirlər') then raise exception 'Invalid program category';end if;
  select * into org from public.organizations where id=new.organization_id and owner_user_id=auth.uid() and status='approved';
  if not found then raise exception 'Only the approved organization owner can submit programs'; end if;
  new.submitted_by := auth.uid();
  new.status := case when org.is_trusted then 'active' else 'pending' end;
  new.is_featured := false;
  new.approved_at := case when org.is_trusted then now() else null end;
  return new;
end;
$$;
drop trigger if exists protect_program_submission_fields on public.programs;
create trigger protect_program_submission_fields before insert or update on public.programs for each row execute function public.protect_program_submission();

-- Remove older policies so their permissive OR cannot bypass these rules.
do $$ declare p record; t text; begin
  foreach t in array array['profiles','organizations','programs','applications','saved_programs','privacy_consents','activity_logs','admin_audit_log'] loop
    for p in select policyname from pg_policies where schemaname='public' and tablename=t loop
      execute format('drop policy %I on public.%I',p.policyname,t);
    end loop;
  end loop;
end $$;
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.programs enable row level security;
alter table public.applications enable row level security;
alter table public.saved_programs enable row level security;
alter table public.privacy_consents enable row level security;
alter table public.activity_logs enable row level security;
alter table public.admin_audit_log enable row level security;

create policy profiles_read_self_or_admin on public.profiles for select to authenticated using (id=auth.uid() or public.is_admin_aal2());
create policy profiles_update_self_fields on public.profiles for update to authenticated using (id=auth.uid() and not public.is_current_user_blocked()) with check (id=auth.uid());
create policy profiles_admin_update on public.profiles for update to authenticated using (public.is_admin_aal2()) with check (public.is_admin_aal2());
revoke update on public.profiles from authenticated;
grant update(full_name,phone) on public.profiles to authenticated;

create policy organizations_public_approved on public.organizations for select to anon,authenticated using (status='approved');
create policy organizations_owner_read on public.organizations for select to authenticated using (owner_user_id=auth.uid());
create policy organizations_admin_all on public.organizations for all to authenticated using (public.is_admin_aal2()) with check (public.is_admin_aal2());
-- Keep public organization cards readable without exposing contact details.
revoke select on public.organizations from anon,authenticated;
grant select(id,name,initials,about,logo_url,created_at,status,is_trusted) on public.organizations to anon,authenticated;
create policy programs_public_active on public.programs for select to anon,authenticated using (status='active' and (organization_id is null or exists(select 1 from public.organizations o where o.id=organization_id and o.status='approved')));
create policy programs_owner_read on public.programs for select to authenticated using (submitted_by=auth.uid() or public.is_current_user_org_owner(organization_id));
create policy programs_org_insert on public.programs for insert to authenticated with check (public.is_current_user_org_owner(organization_id) and not public.is_current_user_blocked());
create policy programs_org_update on public.programs for update to authenticated using (submitted_by=auth.uid() and public.is_current_user_org_owner(organization_id) and not public.is_current_user_blocked()) with check (submitted_by=auth.uid() and public.is_current_user_org_owner(organization_id));
create policy programs_org_delete on public.programs for delete to authenticated using (submitted_by=auth.uid() and public.is_current_user_org_owner(organization_id) and not public.is_current_user_blocked());
create policy programs_admin_all on public.programs for all to authenticated using (public.is_admin_aal2()) with check (public.is_admin_aal2());

create policy applications_owner_read on public.applications for select to authenticated using (user_id=auth.uid());
create policy applications_org_read on public.applications for select to authenticated using (exists(select 1 from public.programs p where p.id=program_id and (p.submitted_by=auth.uid() or public.is_current_user_org_owner(p.organization_id))));
create policy applications_admin_all on public.applications for all to authenticated using (public.is_admin_aal2()) with check (public.is_admin_aal2());
create policy applications_owner_insert on public.applications for insert to authenticated with check (user_id=auth.uid() and status='gözləyir' and not public.is_current_user_blocked() and exists(select 1 from public.programs p where p.id=program_id and p.status='active'));
create policy saved_owner_read on public.saved_programs for select to authenticated using (user_id=auth.uid());
create policy saved_owner_insert on public.saved_programs for insert to authenticated with check (user_id=auth.uid() and not public.is_current_user_blocked());
create policy saved_owner_delete on public.saved_programs for delete to authenticated using (user_id=auth.uid());
create policy privacy_consent_owner_read on public.privacy_consents for select to authenticated using (user_id=auth.uid() or public.is_admin_aal2());
create policy activity_admin_read on public.activity_logs for select to authenticated using (public.is_admin_aal2());
create policy activity_owner_insert on public.activity_logs for insert to authenticated with check (user_id=auth.uid() and action in ('login','logout','view_program','apply','save_program','unsave_program','profile_update','email_verified','organization_application'));
create policy audit_admin_read on public.admin_audit_log for select to authenticated using (public.is_admin_aal2());
revoke all on public.privacy_consents, public.activity_logs, public.admin_audit_log from anon, authenticated;
grant select on public.privacy_consents to authenticated;
grant select,insert on public.activity_logs to authenticated;
grant select on public.admin_audit_log to authenticated;
grant all on public.privacy_consents, public.activity_logs, public.admin_audit_log to service_role;

-- Immutable audit trail: clients have no write grants or policies.
create or replace function public.prevent_audit_mutation() returns trigger language plpgsql set search_path=public as $$
begin raise exception 'Admin audit records are immutable'; end; $$;
drop trigger if exists admin_audit_immutable on public.admin_audit_log;
create trigger admin_audit_immutable before update or delete on public.admin_audit_log for each row execute function public.prevent_audit_mutation();
create or replace function public.audit_admin_data_change() returns trigger language plpgsql security definer set search_path=public,auth as $$
declare old_row jsonb;new_row jsonb; entity uuid; event_action text; target uuid;
begin
  if not public.is_admin_aal2() then if tg_op='DELETE' then return old;else return new;end if;end if;
  old_row:=case when tg_op='INSERT' then '{}'::jsonb else to_jsonb(old) end;
  new_row:=case when tg_op='DELETE' then '{}'::jsonb else to_jsonb(new) end;
  entity:=coalesce((new_row->>'id')::uuid,(old_row->>'id')::uuid);
  target:=coalesce((new_row->>'user_id')::uuid,(old_row->>'user_id')::uuid);
  event_action:=lower(tg_table_name)||'_'||lower(tg_op);
  if tg_table_name='organizations' and old_row->>'status' is distinct from new_row->>'status' then event_action:='organization_'||coalesce(new_row->>'status','deleted');end if;
  if tg_table_name='programs' and old_row->>'status' is distinct from new_row->>'status' then event_action:='program_'||coalesce(new_row->>'status','deleted');end if;
  if tg_table_name='applications' and old_row->>'status' is distinct from new_row->>'status' then event_action:='application_status_changed';end if;
  insert into public.admin_audit_log(admin_user_id,action,entity_type,entity_id,target_user_id,metadata)
  values(auth.uid(),event_action,case when tg_table_name='programs' then 'program' when tg_table_name='organizations' then 'organization' else 'application' end,entity,target,jsonb_strip_nulls(jsonb_build_object('status',new_row->>'status','operation',tg_op)));
  if tg_op='DELETE' then return old;else return new;end if;
end;$$;
drop trigger if exists audit_admin_organizations on public.organizations;
create trigger audit_admin_organizations after insert or update or delete on public.organizations for each row execute function public.audit_admin_data_change();
drop trigger if exists audit_admin_programs on public.programs;
create trigger audit_admin_programs after insert or update or delete on public.programs for each row execute function public.audit_admin_data_change();
drop trigger if exists audit_admin_applications on public.applications;
create trigger audit_admin_applications after insert or update or delete on public.applications for each row execute function public.audit_admin_data_change();

create or replace function public.cleanup_old_activity_logs() returns bigint
language plpgsql security definer set search_path=public,auth as $$ declare removed bigint; begin
  if session_user <> 'postgres' and coalesce(auth.role(),'') <> 'service_role' then raise exception 'Database owner or service role required'; end if;
  delete from public.activity_logs where created_at < now() - interval '12 months'; get diagnostics removed=row_count; return removed;
end; $$;
revoke all on function public.cleanup_old_activity_logs() from public,anon,authenticated;
grant execute on function public.cleanup_old_activity_logs() to service_role;

-- Storage MIME and size controls. Organization owners may upload their own program covers and logo.
update storage.buckets set file_size_limit=5242880, allowed_mime_types=array['image/jpeg','image/png','image/webp']
where id in ('program-covers','organization-logos');
do $$ declare p record; begin
  drop policy if exists volunteerhub_public_image_read on storage.objects;
  drop policy if exists volunteerhub_admin_image_write on storage.objects;
  drop policy if exists volunteerhub_org_image_write on storage.objects;
  for p in select policyname from pg_policies where schemaname='storage' and tablename='objects' and policyname ilike '%admin%' loop
    execute format('drop policy %I on storage.objects',p.policyname);
  end loop;
end $$;
drop policy if exists "program covers public read" on storage.objects;
drop policy if exists "organization logos public read" on storage.objects;
create policy volunteerhub_public_image_read on storage.objects for select to anon,authenticated using (bucket_id in ('program-covers','organization-logos'));
create policy volunteerhub_admin_image_write on storage.objects for all to authenticated using (bucket_id in ('program-covers','organization-logos') and public.is_admin_aal2()) with check (bucket_id in ('program-covers','organization-logos') and public.is_admin_aal2() and octet_length(coalesce(metadata,'{}'::jsonb)->>'mimetype') is not null);
create policy volunteerhub_org_image_write on storage.objects for insert to authenticated with check (
  bucket_id='program-covers' and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
  and public.is_current_user_org_owner(case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then (storage.foldername(name))[1]::uuid else null end)
  and lower(coalesce(metadata->>'mimetype','')) in ('image/jpeg','image/png','image/webp')
  and case when coalesce(metadata->>'size','0') ~ '^[0-9]+$' then (metadata->>'size')::bigint<=5242880 else false end
);

commit;

-- First administrator: replace the address, then run after the Auth account exists.
-- update public.profiles p set role='admin' from auth.users u where p.id=u.id and u.email='admin@example.com';
