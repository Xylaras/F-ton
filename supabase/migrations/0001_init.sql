-- 0001_init.sql — Apagão Solar (hackathon). Rode inteiro no SQL Editor do Supabase.
-- Segurança de hackathon: a chave publicável (papel anon) pode inserir alertas e mudar só o status.

create table public.alerts (
  id                uuid primary key,
  type              text not null check (type in ('TRAUMA', 'CLINICO', 'PRESO')),
  lat               double precision,
  lon               double precision,
  acc_m             integer,
  loc_src           text not null default 'NONE' check (loc_src in ('GNSS', 'CACHE', 'NONE')),
  t0                timestamptz not null,
  received_at       timestamptz not null default now(),
  via               text not null check (via in ('DIRETO', 'MESH')),
  origin_node       text not null,
  gateway_node      text not null,
  hops              jsonb not null default '[]'::jsonb,
  hop_count         integer generated always as (greatest(jsonb_array_length(hops) - 1, 0)) stored,
  status            text not null default 'PENDENTE' check (status in ('PENDENTE', 'DESPACHADO', 'RESGATADO')),
  status_updated_at timestamptz
);

create index alerts_received_at_idx on public.alerts (received_at desc);

-- Linha única com o override do Kp (botão "simular tempestade" do painel).
create table public.system_state (
  id          integer primary key default 1 check (id = 1),
  kp_override numeric(4, 2) check (kp_override is null or (kp_override >= 0 and kp_override <= 9)),
  updated_at  timestamptz not null default now()
);
insert into public.system_state (id) values (1);

alter table public.alerts enable row level security;
alter table public.system_state enable row level security;

create policy alerts_select on public.alerts for select to anon using (true);
create policy alerts_insert on public.alerts for insert to anon with check (true);
create policy alerts_update on public.alerts for update to anon using (true) with check (true);
create policy state_select on public.system_state for select to anon using (true);
create policy state_update on public.system_state for update to anon using (true) with check (true);

-- anon só altera estas colunas; não apaga nada.
revoke update, delete, truncate on public.alerts from anon;
grant update (status, status_updated_at) on public.alerts to anon;
revoke insert, update, delete, truncate on public.system_state from anon;
grant update (kp_override, updated_at) on public.system_state to anon;

-- Realtime: painel e gateway escutam mudanças.
alter table public.alerts replica identity full;
alter publication supabase_realtime add table public.alerts, public.system_state;

-- Antes da demo (manual, no SQL Editor): truncate public.alerts; update public.system_state set kp_override = null;
