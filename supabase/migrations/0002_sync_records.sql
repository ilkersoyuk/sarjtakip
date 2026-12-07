-- Uygulamanın kullandığı eşitleme tablosu: kayıt başına en yeni değişiklik kazanır.
create table public.sync_records (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('vehicle','charger','tariff','session','profile','settings')),
  id text not null,
  data jsonb,
  updated_at timestamptz not null,
  deleted boolean not null default false,
  server_ts timestamptz not null default clock_timestamp(),
  primary key (owner_id, kind, id)
);
create index sync_records_pull on public.sync_records (owner_id, server_ts);

alter table public.sync_records enable row level security;
create policy "kendi kayitlari" on public.sync_records for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Eski bir cihaz daha yeni kaydı ezemesin; her yazımda server_ts ilerler.
create or replace function public.sync_records_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  new.server_ts := clock_timestamp();
  return new;
end $$;
create trigger sync_records_guard before insert or update on public.sync_records
  for each row execute function public.sync_records_guard();

-- Giriş yapmış kullanıcıların tabloya erişimi (satırları RLS kısıtlar).
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.sync_records to authenticated;
revoke all on public.sync_records from anon;
