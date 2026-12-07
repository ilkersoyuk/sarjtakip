-- ŞarjTakip veritabanı şeması (Supabase / PostgreSQL). Her kişisel tabloda RLS açıktır.
-- Not: Uygulamanın v1.0 sürümü verileri cihazda tutar; bu şema bulut eşitleme aşaması içindir.

create extension if not exists "pgcrypto";

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (char_length(nickname) between 2 and 30),
  locale text not null default 'tr',
  theme text not null default 'dark' check (theme in ('dark','light','system')),
  timezone text not null default 'Europe/Istanbul',
  created_at timestamptz not null default now()
);

create table public.vehicle_catalog (
  id uuid primary key default gen_random_uuid(),
  brand text not null, model text not null, version text,
  net_kwh numeric(6,2) not null check (net_kwh > 0),
  gross_kwh numeric(6,2), ac_limit_kw numeric(5,2),
  source_url text, verified_at date
);

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  brand text not null, model text not null, year int, version text, nickname text, color text,
  net_kwh numeric(6,2) not null check (net_kwh > 0 and net_kwh <= 300),
  gross_kwh numeric(6,2) check (gross_kwh is null or gross_kwh > 0),
  ac_limit_kw numeric(5,2) check (ac_limit_kw is null or ac_limit_kw > 0),
  phases smallint not null default 1 check (phases in (1,3)),
  default_target smallint check (default_target between 1 and 100),
  consumption_kwh_100 numeric(5,2) check (consumption_kwh_100 is null or consumption_kwh_100 > 0),
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.charging_profiles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null, kind text not null check (kind in ('home-socket','portable-evse','wallbox-1p','wallbox-3p')),
  voltage numeric(5,1) not null check (voltage between 100 and 260),
  amps numeric(4,1) not null check (amps between 1 and 63),
  phases smallint not null default 1 check (phases in (1,3)),
  power_limit_kw numeric(5,2) check (power_limit_kw is null or power_limit_kw > 0)
);

create table public.electricity_tariffs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  price_per_kwh numeric(8,4) not null check (price_per_kwh > 0),
  currency text not null default 'TRY',
  valid_from timestamptz not null default now()
);

create table public.charging_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  status text not null check (status in ('tracking','paused','completed','ended_early')),
  start_pct numeric(5,2) not null check (start_pct between 0 and 100),
  target_pct numeric(5,2) not null check (target_pct between 1 and 100),
  end_pct numeric(5,2) check (end_pct between 0 and 100),
  voltage numeric(5,1) not null, amps numeric(4,1) not null,
  efficiency numeric(4,3) not null check (efficiency > 0 and efficiency <= 1),
  price_per_kwh numeric(8,4) not null check (price_per_kwh >= 0),
  currency text not null default 'TRY',
  capacity_kwh numeric(6,2) not null check (capacity_kwh > 0),       -- anlık görüntü
  started_at timestamptz not null, ended_at timestamptz, timezone text not null,
  estimate jsonb not null, measured_grid_kwh numeric(7,2) check (measured_grid_kwh is null or measured_grid_kwh > 0),
  interrupted boolean not null default false,
  check (target_pct > start_pct)
);
-- Aynı araçta birden fazla aktif takip engellenir.
create unique index one_active_session_per_vehicle on public.charging_sessions (vehicle_id)
  where status in ('tracking','paused');

create table public.charging_segments (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.charging_sessions(id) on delete cascade,
  start_at timestamptz not null, end_at timestamptz,
  amps numeric(4,1) not null check (amps > 0), paused boolean not null default false,
  check (end_at is null or end_at >= start_at)
);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique, p256dh text not null, auth text not null,
  expires_at timestamptz, created_at timestamptz not null default now()
);

create table public.notification_jobs (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.charging_sessions(id) on delete cascade,
  send_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending','sent','cancelled','failed')),
  dedupe_key text not null unique
);

-- ---------- Row Level Security ----------
alter table public.profiles enable row level security;
alter table public.vehicles enable row level security;
alter table public.charging_profiles enable row level security;
alter table public.electricity_tariffs enable row level security;
alter table public.charging_sessions enable row level security;
alter table public.charging_segments enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.notification_jobs enable row level security;
alter table public.vehicle_catalog enable row level security;

create policy "katalog herkese okunur" on public.vehicle_catalog for select using (true);
create policy "kendi profili" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['vehicles','charging_profiles','electricity_tariffs','charging_sessions','push_subscriptions']
  loop
    execute format('create policy "sahip %1$s" on public.%1$I for all using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t);
  end loop;
end $$;

-- Araç, yalnızca oturum sahibinin kendi aracıyla ilişkilendirilebilir.
create policy "oturum kendi aracina" on public.charging_sessions as restrictive for insert
  with check (exists (select 1 from public.vehicles v where v.id = vehicle_id and v.owner_id = auth.uid()));

-- Alt kayıtlar üst oturumun sahipliği üzerinden doğrulanır.
create policy "dilim sahibi" on public.charging_segments for all
  using (exists (select 1 from public.charging_sessions s where s.id = session_id and s.owner_id = auth.uid()))
  with check (exists (select 1 from public.charging_sessions s where s.id = session_id and s.owner_id = auth.uid()));
create policy "bildirim isi sahibi" on public.notification_jobs for all
  using (exists (select 1 from public.charging_sessions s where s.id = session_id and s.owner_id = auth.uid()))
  with check (exists (select 1 from public.charging_sessions s where s.id = session_id and s.owner_id = auth.uid()));
