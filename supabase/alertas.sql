-- Nexo · Alertas de quedadas
-- Copia TODO en Supabase > SQL Editor > New query > Run. Se puede ejecutar varias veces.

-- =============================================================
create table if not exists public.quedada_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sports text[] not null default '{}',          -- vacío = cualquier deporte
  city text not null,
  days int[] not null default '{}',             -- 1 = lunes … 7 = domingo; vacío = cualquier día
  from_h int not null default 0 check (from_h between 0 and 23),
  to_h int not null default 24 check (to_h between 1 and 24 and to_h > from_h),
  only_flash boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (cardinality(sports) <= 30 and cardinality(days) <= 7 and length(city) between 1 and 60)
);
create index if not exists quedada_alerts_city on public.quedada_alerts (lower(city)) where active;
alter table public.quedada_alerts enable row level security;
drop policy if exists "mis alertas" on public.quedada_alerts;
create policy "mis alertas" on public.quedada_alerts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.quedada_alerts from anon;
grant select, insert, update, delete on public.quedada_alerts to authenticated;

-- como mucho 5 alertas por persona
create or replace function public.limit_alerts()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from quedada_alerts where user_id = NEW.user_id) >= 5 then raise exception 'ALERTAS_LIMITE'; end if;
  return NEW;
end $$;
revoke all on function public.limit_alerts() from public, anon, authenticated;
drop trigger if exists limitar_alertas on public.quedada_alerts;
create trigger limitar_alertas before insert on public.quedada_alerts for each row execute function public.limit_alerts();

-- al crear una quedada, avisamos a quien tenga una alerta que encaje
create or replace function public.notify_push_quedada()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_setting('nexo.silent', true) = '1' then return NEW; end if;   -- semanas automáticas de una quedada semanal
  perform net.http_post(
    url := 'https://lxoxdzkyvtfygrxquben.supabase.co/functions/v1/nexo-push',
    body := jsonb_build_object('table', 'quedadas', 'id', NEW.id),
    headers := '{"Content-Type": "application/json"}'::jsonb);
  return NEW;
exception when others then return NEW;
end $$;
revoke all on function public.notify_push_quedada() from public, anon, authenticated;
drop trigger if exists avisar_quedada_nueva on public.quedadas;
create trigger avisar_quedada_nueva after insert on public.quedadas for each row execute function public.notify_push_quedada();

notify pgrst, 'reload schema';
