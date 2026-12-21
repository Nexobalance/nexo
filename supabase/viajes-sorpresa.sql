-- =============================================================
--  NEXO · plan sorpresa organizado por el equipo de Nexo
--  El equipo lo rellena desde el panel de Supabase (Table Editor,
--  tabla nt_surprises): un plan como mucho por viaje.
--  La gente del viaje solo ve el día, la hora (si la hay), el precio
--  (0 = gratis) y la duración. Nada más.
--  Se puede ejecutar más de una vez sin problema.
-- =============================================================

create table if not exists public.nt_surprises (
  trip_id uuid primary key references public.nt_trips on delete cascade,
  day date not null,
  at_time text not null default '' check (at_time = '' or at_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  price numeric(7,2) not null default 0 check (price between 0 and 5000),
  duration text not null default '' check (char_length(duration) <= 40),
  notes_team text not null default '',  -- solo para el equipo: nunca se envía a la app
  created_at timestamptz not null default now()
);
alter table public.nt_surprises enable row level security;
revoke all on public.nt_surprises from anon, authenticated;

-- lo que ve la gente del viaje (nulo si no hay plan sorpresa)
create or replace function public.nt_surprise(p_trip uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare s nt_surprises;
begin
  perform nt_need_profile(); perform nt_need_member(p_trip);
  select * into s from nt_surprises where trip_id = p_trip;
  if s.trip_id is null then return null; end if;
  return jsonb_build_object('day', s.day, 'at_time', s.at_time, 'price', s.price, 'duration', s.duration);
end $$;

revoke all on function public.nt_surprise(uuid) from public, anon;
grant execute on function public.nt_surprise(uuid) to authenticated;
