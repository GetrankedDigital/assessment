-- Procjena rizika – šema baze (Supabase / Postgres)
-- Pokrenuti jednom u Supabase → SQL Editor → New query → Run.

-- ============ Korisnici ============
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  ime text,
  uloga text not null default 'procjenitelj' check (uloga in ('admin', 'procjenitelj')),
  created_at timestamptz not null default now()
);

-- Prvi korisnik postaje admin, ostali procjenitelji.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, ime, uloga)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'ime', ''),
    case when (select count(*) from public.profiles) = 0 then 'admin' else 'procjenitelj' end
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.je_clan()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid());
$$;

create or replace function public.je_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and uloga = 'admin');
$$;

-- ============ Procjene ============
create table if not exists public.procjene (
  id uuid primary key default gen_random_uuid(),
  banka text not null default '',
  objekat text not null default '',
  datum text not null default '',
  procjenitelj text not null default '',
  progress int not null default 0,
  stanje jsonb not null default '{"v":11,"opsti":{},"a":{},"d":{},"s":{},"t":{}}',
  zak_status text not null default '',
  created_by uuid references auth.users default auth.uid(),
  updated_by uuid references auth.users,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists procjene_updated_idx on public.procjene (updated_at desc);

-- Trenutni zaključak (jedan po procjeni)
create table if not exists public.zakljucci (
  procjena_id uuid primary key references public.procjene on delete cascade,
  podaci jsonb not null default '{"oblasti":{}}',
  updated_by uuid references auth.users,
  updated_at timestamptz not null default now()
);

-- Istorija zaključaka (za poređenje sa prethodnim procjenama)
create table if not exists public.zakljucak_verzije (
  id bigserial primary key,
  procjena_id uuid not null references public.procjene on delete cascade,
  podaci jsonb not null,
  ukupna_ocjena int,
  ocjene_oblasti int[],
  napomena text not null default '',
  created_by uuid references auth.users default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists zakljucak_verzije_proc_idx on public.zakljucak_verzije (procjena_id, created_at desc);

-- Atomski upis jednog dijela zaključka (paralelno generisanje oblasti bez gubitka podataka)
create or replace function public.zak_set(pid uuid, putanja text[], vrijednost jsonb)
returns void language plpgsql security invoker set search_path = public as $$
begin
  insert into public.zakljucci (procjena_id, podaci) values (pid, '{"oblasti":{}}')
  on conflict (procjena_id) do nothing;
  update public.zakljucci
     set podaci = jsonb_set(podaci, putanja, vrijednost, true),
         updated_at = now(),
         updated_by = auth.uid()
   where procjena_id = pid;
end $$;

-- ============ Pravila pristupa (RLS) ============
alter table public.profiles enable row level security;
alter table public.procjene enable row level security;
alter table public.zakljucci enable row level security;
alter table public.zakljucak_verzije enable row level security;

drop policy if exists "profili citanje" on public.profiles;
create policy "profili citanje" on public.profiles for select to authenticated using (public.je_clan());
drop policy if exists "profil svoj" on public.profiles;
create policy "profil svoj" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid() and uloga = (select p.uloga from public.profiles p where p.id = auth.uid()));
drop policy if exists "profili admin" on public.profiles;
create policy "profili admin" on public.profiles for update to authenticated using (public.je_admin()) with check (public.je_admin());

drop policy if exists "procjene citanje" on public.procjene;
create policy "procjene citanje" on public.procjene for select to authenticated using (public.je_clan());
drop policy if exists "procjene unos" on public.procjene;
create policy "procjene unos" on public.procjene for insert to authenticated with check (public.je_clan());
drop policy if exists "procjene izmjena" on public.procjene;
create policy "procjene izmjena" on public.procjene for update to authenticated using (public.je_clan()) with check (public.je_clan());
drop policy if exists "procjene brisanje" on public.procjene;
create policy "procjene brisanje" on public.procjene for delete to authenticated using (public.je_admin() or created_by = auth.uid());

drop policy if exists "zakljucci sve" on public.zakljucci;
create policy "zakljucci sve" on public.zakljucci for all to authenticated using (public.je_clan()) with check (public.je_clan());

drop policy if exists "verzije citanje" on public.zakljucak_verzije;
create policy "verzije citanje" on public.zakljucak_verzije for select to authenticated using (public.je_clan());
drop policy if exists "verzije unos" on public.zakljucak_verzije;
create policy "verzije unos" on public.zakljucak_verzije for insert to authenticated with check (public.je_clan());
