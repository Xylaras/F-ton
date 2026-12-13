alter table public.alerts
  add column severity smallint not null default 2 check (severity in (1, 2, 3));
