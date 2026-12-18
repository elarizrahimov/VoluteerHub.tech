-- Volunteer Hub initial schema. Replace admin@example.com in the final update after creating that Auth user.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '', phone text, role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(), name text not null unique, initials text not null default '', about text not null default '', logo_url text, created_at timestamptz not null default now()
);
create table if not exists public.programs (
  id uuid primary key default gen_random_uuid(), slug text unique, title text not null, organization_id uuid references public.organizations(id) on delete set null,
  description text not null default '', full_description text not null default '', objectives jsonb not null default '[]', responsibilities jsonb not null default '[]', requirements jsonb not null default '[]', skills jsonb not null default '[]', benefits jsonb not null default '[]',
  category text not null, opportunity_type text not null default '', city text not null default '', location text not null default '', start_date date, end_date date, deadline date,
  cover_image_url text, status text not null default 'active', is_featured boolean not null default false, is_demo boolean not null default false, created_at timestamptz not null default now()
);
alter table public.programs add column if not exists is_demo boolean not null default false;
create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade, program_id uuid not null references public.programs(id) on delete cascade,
  status text not null default 'gözləyir' check (status in ('gözləyir','qəbul edildi','rədd edildi')), message text not null default '', created_at timestamptz not null default now(), unique(user_id, program_id)
);
create table if not exists public.saved_programs (
  user_id uuid not null references public.profiles(id) on delete cascade, program_id uuid not null references public.programs(id) on delete cascade, created_at timestamptz not null default now(), primary key(user_id, program_id)
);

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, full_name, phone) values(new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.raw_user_meta_data->>'phone') on conflict(id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.programs enable row level security;
alter table public.applications enable row level security;
alter table public.saved_programs enable row level security;
drop policy if exists "profiles read self or admin" on public.profiles;
drop policy if exists "profiles update self without role change" on public.profiles;
drop policy if exists "organizations public read" on public.organizations;
drop policy if exists "organizations admin insert" on public.organizations;
drop policy if exists "organizations admin update" on public.organizations;
drop policy if exists "organizations admin delete" on public.organizations;
drop policy if exists "programs public read" on public.programs;
drop policy if exists "programs admin insert" on public.programs;
drop policy if exists "programs admin update" on public.programs;
drop policy if exists "programs admin delete" on public.programs;
drop policy if exists "applications owner or admin read" on public.applications;
drop policy if exists "applications owner insert" on public.applications;
drop policy if exists "applications admin update" on public.applications;
drop policy if exists "saved owner read" on public.saved_programs;
drop policy if exists "saved owner insert" on public.saved_programs;
drop policy if exists "saved owner delete" on public.saved_programs;
create policy "profiles read self or admin" on public.profiles for select using (id=auth.uid() or public.is_admin());
create policy "profiles update self without role change" on public.profiles for update using (id=auth.uid() or public.is_admin()) with check ((id=auth.uid() and role='user') or public.is_admin());
create policy "organizations public read" on public.organizations for select using (true);
create policy "organizations admin insert" on public.organizations for insert with check (public.is_admin());
create policy "organizations admin update" on public.organizations for update using (public.is_admin()) with check (public.is_admin());
create policy "organizations admin delete" on public.organizations for delete using (public.is_admin());
drop policy if exists "programs public read" on public.programs;
create policy "programs public read" on public.programs for select using (status='active' or public.is_admin());
create policy "programs admin insert" on public.programs for insert with check (public.is_admin());
create policy "programs admin update" on public.programs for update using (public.is_admin()) with check (public.is_admin());
create policy "programs admin delete" on public.programs for delete using (public.is_admin());
create policy "applications owner or admin read" on public.applications for select using (user_id=auth.uid() or public.is_admin());
create policy "applications owner insert" on public.applications for insert with check (user_id=auth.uid() and status='gözləyir');
create policy "applications admin update" on public.applications for update using (public.is_admin()) with check (public.is_admin());
create policy "saved owner read" on public.saved_programs for select using (user_id=auth.uid());
create policy "saved owner insert" on public.saved_programs for insert with check (user_id=auth.uid());
create policy "saved owner delete" on public.saved_programs for delete using (user_id=auth.uid());

insert into storage.buckets(id,name,public) values ('program-covers','program-covers',true),('organization-logos','organization-logos',true) on conflict(id) do update set public=true;
drop policy if exists "Public read program covers" on storage.objects;
drop policy if exists "Admin upload images" on storage.objects;
drop policy if exists "Admin update images" on storage.objects;
drop policy if exists "Admin delete images" on storage.objects;
create policy "Public read program covers" on storage.objects for select using (bucket_id in ('program-covers','organization-logos'));
create policy "Admin upload images" on storage.objects for insert with check (bucket_id in ('program-covers','organization-logos') and public.is_admin());
create policy "Admin update images" on storage.objects for update using (bucket_id in ('program-covers','organization-logos') and public.is_admin()) with check (bucket_id in ('program-covers','organization-logos') and public.is_admin());
create policy "Admin delete images" on storage.objects for delete using (bucket_id in ('program-covers','organization-logos') and public.is_admin());

-- Promote the intended Auth account after creating it. Replace this email value before running.
update public.profiles p set role='admin' from auth.users u where p.id=u.id and u.email='admin@example.com';

-- Demo program seed, using organizations already represented by the local demo set.
insert into public.organizations(name,initials,about) values
('ASAN xidmət','AS','Vətəndaşlara xidmət şəbəkəsi.'),('DOST Agentliyi','D','Sosial müdafiə və məşğulluq xidmətləri.'),('Yaşıl Gələcək təşəbbüsü','YG','Ekoloji maarifləndirmə və icma təşəbbüsləri.') on conflict(name) do nothing;
insert into public.programs(slug,title,organization_id,description,category,opportunity_type,city,location,start_date,end_date,deadline,is_featured,is_demo)
select seed.slug,seed.title,o.id,seed.description,seed.category,seed.opportunity_type,seed.city,seed.location,current_date+seed.start_days,current_date+seed.end_days,current_date+seed.deadline_days,seed.featured,seed.is_demo
from (values
('asan-gonullu','ASAN könüllüləri — xidmətə dəstək','ASAN xidmət','Vətəndaşların müraciətlərinə yön vermək və komanda ilə işləmək imkanı.','Könüllülük','Könüllü','Bakı','Bakı şəhəri',2,75,8,true,true),
('dost-destek','DOST mərkəzində könüllü dəstəyi','DOST Agentliyi','Sosial xidmətlərə müraciət edən şəxslərə məlumat dəstəyi.','Könüllülük','Könüllü','Bakı','Bakı şəhəri',3,80,13,true,true),
('eko-seher','Təmiz şəhər üçün ekoloji təşəbbüs','Yaşıl Gələcək təşəbbüsü','Şəhər parklarında maarifləndirmə və təmizlik aksiyalarına qoşul.','Layihələr','Layihə','Bakı','Dənizkənarı bulvar',12,12,6,true,true)
) as seed(slug,title,org,description,category,opportunity_type,city,location,start_days,end_days,deadline_days,featured,is_demo)
join public.organizations o on o.name=seed.org on conflict(slug) do nothing;

update public.programs set is_demo=true where slug in ('asan-gonullu','dost-destek','eko-seher');
