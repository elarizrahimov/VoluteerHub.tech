-- Run in Supabase SQL Editor before deployment. Idempotent migration for existing projects.
begin;

alter table public.programs
  add column if not exists is_demo boolean not null default false;

-- The three rows shipped as example seed data are clearly distinguished from live listings.
update public.programs
set is_demo = true
where slug in ('asan-gonullu', 'dost-destek', 'eko-seher');

-- Only published/active programs are public. Admins can still manage and inspect all rows.
drop policy if exists "programs public read" on public.programs;
create policy "programs public read"
on public.programs for select
using (status = 'active' or public.is_admin());

commit;
