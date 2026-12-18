-- Supabase CLI ilə istifadə üçün adı 20261218120000_real_programs_seed.sql kimi timestamp-lı olmalıdır; SQL Editor-da əllə işlədilə bilər.
-- real_programs.json təqdim edilməyib. Təsdiqlənmiş elanlar olmadan seed sətrləri əlavə edilmir.
begin;

-- İlk icrada mövcud elanları nümunə kimi işarələ. Təkrar icrada yeni elanları dəyişmə.
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='programs' and column_name='source_url') then
    update public.programs set is_demo=true;
  end if;
end $$;
alter table public.programs add column if not exists source_url text;
alter table public.programs add column if not exists official_url text;
alter table public.programs add column if not exists deadline_note text;
alter table public.programs add column if not exists duration text;
alter table public.programs add column if not exists is_demo boolean not null default false;
alter table public.organizations add column if not exists is_claimed boolean not null default true;

do $$ begin
  if exists (select 1 from public.organizations group by lower(name) having count(*)>1) then
    raise notice 'Təkrar təşkilat adları var. lower(name) unikal indeksi yaradılmadı.';
  else
    create unique index if not exists organizations_lower_name_unique on public.organizations(lower(name));
  end if;
  if exists (select 1 from public.programs where slug is not null group by slug having count(*)>1) then
    raise notice 'Təkrar slug var. Unikal indeks yaradılmadı.';
  else
    create unique index if not exists programs_slug_unique on public.programs(slug);
  end if;
end $$;

-- Seed üçün təşkilatı mövcud lower(name) ilə tapın, is_claimed=false ilə yalnız yoxdursa yaradın.
-- Elanları programs(slug, ...) üçün on conflict(slug) do nothing ilə əlavə edin.
commit;
