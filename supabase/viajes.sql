-- =============================================================
--  NEXO · viajes en grupo a carreras
--  Pégalo entero en Supabase → SQL Editor → Run.
--  Se puede ejecutar varias veces sin romper nada.
--
--  Un viaje junta a un grupo que va a una carrera: quién va, qué
--  planes hacéis esos días (cena, visita, celebración…), coches,
--  alojamiento e inscripción. Se entra con un enlace de invitación.
--
--  Todo vive en tablas nt_* sin acceso directo: la app solo habla
--  con las funciones nt_* de abajo (security definer).
--  No toca las tablas de versiones anteriores de Nexo.
-- =============================================================
create extension if not exists pgcrypto;

-- ---------- tablas ----------
create table if not exists public.nt_profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 2 and 40),
  city text not null check (char_length(city) between 2 and 60),
  created_at timestamptz not null default now()
);

create table if not exists public.nt_trips (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  title text not null check (char_length(title) between 3 and 60),
  race text not null check (char_length(race) between 3 and 80),
  city text not null check (char_length(city) between 2 and 60),
  race_date date not null,
  start_date date not null,
  end_date date not null,
  distances text[] not null default '{}' check (cardinality(distances) <= 4),
  about text not null default '' check (char_length(about) <= 500),
  signup_url text not null default '' check (char_length(signup_url) <= 300),
  signup_deadline date,
  stay_note text not null default '' check (char_length(stay_note) <= 300),
  owner uuid references auth.users on delete set null,
  status text not null default 'open' check (status in ('open', 'cancelled')),
  created_at timestamptz not null default now(),
  check (start_date <= race_date and race_date <= end_date and end_date - start_date <= 7)
);

create table if not exists public.nt_people (
  trip_id uuid not null references public.nt_trips on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  status text not null default 'going' check (status in ('going', 'maybe')),
  distance text not null default '' check (char_length(distance) <= 20),
  registered boolean not null default false,
  room boolean not null default false,
  seats int not null default 0 check (seats between 0 and 8),
  need_ride boolean not null default false,
  ride_with uuid references auth.users on delete set null,
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);
create index if not exists nt_people_user on public.nt_people (user_id);

create table if not exists public.nt_plans (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.nt_trips on delete cascade,
  day date not null,
  at_time time,
  title text not null check (char_length(title) between 2 and 60),
  place text not null default '' check (char_length(place) <= 120),
  kind text not null default 'otro' check (kind in ('carrera', 'comida', 'cena', 'visita', 'fiesta', 'deporte', 'viaje', 'otro')),
  note text not null default '' check (char_length(note) <= 300),
  price int check (price between 0 and 999),
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists nt_plans_trip on public.nt_plans (trip_id, day, at_time);

create table if not exists public.nt_plan_people (
  plan_id uuid not null references public.nt_plans on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  at timestamptz not null default now(),
  primary key (plan_id, user_id)
);

alter table public.nt_profiles enable row level security;
alter table public.nt_trips enable row level security;
alter table public.nt_people enable row level security;
alter table public.nt_plans enable row level security;
alter table public.nt_plan_people enable row level security;
revoke all on public.nt_profiles, public.nt_trips, public.nt_people, public.nt_plans, public.nt_plan_people from anon, authenticated;

-- ---------- ayudantes ----------
create or replace function public.nt_need_profile()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Inicia sesión para continuar'; end if;
  if not exists (select 1 from nt_profiles where id = auth.uid()) then raise exception 'Completa tu perfil primero'; end if;
end $$;

create or replace function public.nt_role(p_trip uuid)
returns text language sql stable security definer set search_path = public as $$
  select role from nt_people where trip_id = p_trip and user_id = auth.uid();
$$;

create or replace function public.nt_need_member(p_trip uuid)
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if nt_role(p_trip) is null then raise exception 'Este viaje es solo para quien está en el grupo'; end if;
end $$;

create or replace function public.nt_need_owner(p_trip uuid)
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(nt_role(p_trip), '') <> 'owner' then raise exception 'Solo quien organiza el viaje puede hacer esto'; end if;
end $$;

create or replace function public.nt_trip_json(t nt_trips)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', t.id, 'code', case when nt_role(t.id) is not null then t.code end,
    'title', t.title, 'race', t.race, 'city', t.city, 'race_date', t.race_date, 'start_date', t.start_date, 'end_date', t.end_date,
    'distances', to_jsonb(t.distances), 'about', t.about, 'signup_url', t.signup_url, 'signup_deadline', t.signup_deadline,
    'stay_note', t.stay_note, 'status', t.status, 'role', nt_role(t.id),
    'owner_name', (select name from nt_profiles where id = t.owner),
    'going', (select count(*) from nt_people where trip_id = t.id and status = 'going'),
    'maybe', (select count(*) from nt_people where trip_id = t.id and status = 'maybe'),
    'plans', (select count(*) from nt_plans where trip_id = t.id),
    'names', coalesce((select jsonb_agg(n) from (select pr.name n from nt_people p join nt_profiles pr on pr.id = p.user_id
                where p.trip_id = t.id and p.status = 'going' order by p.joined_at limit 5) x), '[]'::jsonb),
    'next_plan', (select jsonb_build_object('title', pl.title, 'day', pl.day, 'at_time', to_char(pl.at_time, 'HH24:MI'), 'kind', pl.kind)
                  from nt_plans pl where pl.trip_id = t.id and pl.day >= current_date order by pl.day, pl.at_time nulls first limit 1),
    'my', (select jsonb_build_object('status', p.status, 'distance', p.distance, 'registered', p.registered, 'room', p.room,
             'seats', p.seats, 'need_ride', p.need_ride, 'ride_with', p.ride_with)
           from nt_people p where p.trip_id = t.id and p.user_id = auth.uid()));
$$;

-- si alguien deja de ir o de llevar coche, quienes iban con esa persona vuelven a buscar plaza
create or replace function public.nt_fix_rides(p_trip uuid)
returns void language plpgsql security definer set search_path = public as $$
declare d record;
begin
  update nt_people r set ride_with = null, need_ride = true
   where r.trip_id = p_trip and r.ride_with is not null
     and not exists (select 1 from nt_people d2 where d2.trip_id = p_trip and d2.user_id = r.ride_with and d2.status = 'going' and d2.seats > 0);
  for d in select user_id, seats from nt_people where trip_id = p_trip and seats > 0 loop
    update nt_people r set ride_with = null, need_ride = true
     where r.trip_id = p_trip and r.ride_with = d.user_id
       and r.user_id in (select user_id from nt_people where trip_id = p_trip and ride_with = d.user_id order by updated_at desc offset d.seats);
  end loop;
end $$;

-- ---------- perfil ----------
create or replace function public.nt_me()
returns jsonb language sql stable security definer set search_path = public as $$
  select case when p.id is null then null else jsonb_build_object('id', p.id, 'name', p.name, 'city', p.city,
    'trips', (select count(*) from nt_people x join nt_trips t on t.id = x.trip_id where x.user_id = p.id and x.status = 'going' and t.status = 'open'),
    'done', (select count(*) from nt_people x join nt_trips t on t.id = x.trip_id where x.user_id = p.id and x.status = 'going' and t.status = 'open' and t.end_date < current_date),
    'cities', (select count(distinct lower(t.city)) from nt_people x join nt_trips t on t.id = x.trip_id where x.user_id = p.id and x.status = 'going' and t.status = 'open' and t.race_date < current_date))
  end from (select auth.uid() uid) u left join nt_profiles p on p.id = u.uid;
$$;

create or replace function public.nt_save_profile(p_name text, p_city text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Inicia sesión para continuar'; end if;
  insert into nt_profiles(id, name, city) values (auth.uid(), trim(p_name), trim(p_city))
  on conflict (id) do update set name = excluded.name, city = excluded.city;
end $$;

create or replace function public.nt_delete_me()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Inicia sesión para continuar'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ---------- viajes ----------
create or replace function public.nt_trips()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform nt_need_profile();
  return coalesce((select jsonb_agg(nt_trip_json(t) order by t.start_date) from nt_trips t
    join nt_people p on p.trip_id = t.id and p.user_id = auth.uid()
    where t.end_date >= current_date - 180 and (t.status = 'open' or p.role = 'owner')), '[]'::jsonb);
end $$;

create or replace function public.nt_trip(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare t nt_trips;
begin
  perform nt_need_profile();
  select * into t from nt_trips where id = p_id;
  if t.id is null or nt_role(t.id) is null then return null; end if;
  return nt_trip_json(t) || jsonb_build_object(
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', p.user_id, 'name', pr.name, 'city', pr.city, 'role', p.role, 'status', p.status,
        'distance', p.distance, 'registered', p.registered, 'room', p.room, 'seats', p.seats, 'need_ride', p.need_ride, 'ride_with', p.ride_with)
      order by p.role = 'owner' desc, p.status, p.joined_at)
      from nt_people p join nt_profiles pr on pr.id = p.user_id where p.trip_id = t.id), '[]'::jsonb),
    'plan_list', coalesce((select jsonb_agg(jsonb_build_object('id', pl.id, 'day', pl.day, 'at_time', to_char(pl.at_time, 'HH24:MI'), 'title', pl.title,
        'place', pl.place, 'kind', pl.kind, 'note', pl.note, 'price', pl.price, 'by', pr.name,
        'mine_edit', pl.created_by = auth.uid() or t.owner = auth.uid(),
        'joined', exists (select 1 from nt_plan_people x where x.plan_id = pl.id and x.user_id = auth.uid()),
        'count', (select count(*) from nt_plan_people x where x.plan_id = pl.id),
        'who', coalesce((select jsonb_agg(q.name order by x.at) from nt_plan_people x join nt_profiles q on q.id = x.user_id where x.plan_id = pl.id), '[]'::jsonb))
      order by pl.day, pl.at_time nulls first, pl.created_at)
      from nt_plans pl left join nt_profiles pr on pr.id = pl.created_by where pl.trip_id = t.id), '[]'::jsonb));
end $$;

-- vista previa de una invitación (aún sin estar en el grupo)
create or replace function public.nt_invite(p_code text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare t nt_trips;
begin
  perform nt_need_profile();
  select * into t from nt_trips where code = upper(trim(p_code));
  if t.id is null or t.status <> 'open' then return null; end if;
  return jsonb_build_object('id', t.id, 'title', t.title, 'race', t.race, 'city', t.city, 'race_date', t.race_date,
    'start_date', t.start_date, 'end_date', t.end_date, 'about', t.about, 'owner_name', (select name from nt_profiles where id = t.owner),
    'going', (select count(*) from nt_people where trip_id = t.id and status = 'going'),
    'plans', (select count(*) from nt_plans where trip_id = t.id),
    'names', coalesce((select jsonb_agg(n) from (select pr.name n from nt_people p join nt_profiles pr on pr.id = p.user_id
                where p.trip_id = t.id and p.status = 'going' order by p.joined_at limit 6) x), '[]'::jsonb),
    'member', nt_role(t.id) is not null, 'past', t.end_date < current_date);
end $$;

create or replace function public.nt_join(p_code text, p_status text)
returns uuid language plpgsql security definer set search_path = public as $$
declare t nt_trips;
begin
  perform nt_need_profile();
  select * into t from nt_trips where code = upper(trim(p_code));
  if t.id is null or t.status <> 'open' then raise exception 'Esta invitación ya no vale'; end if;
  if t.end_date < current_date then raise exception 'Este viaje ya terminó'; end if;
  if (select count(*) from nt_people where trip_id = t.id) >= 80 then raise exception 'El grupo está completo (80 personas)'; end if;
  insert into nt_people(trip_id, user_id, status) values (t.id, auth.uid(), case when p_status = 'maybe' then 'maybe' else 'going' end)
  on conflict (trip_id, user_id) do nothing;
  return t.id;
end $$;

create or replace function public.nt_save_trip(p_id uuid, p_title text, p_race text, p_city text, p_race_date date, p_start date, p_end date,
  p_distances text[], p_about text, p_url text, p_deadline date, p_stay text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  perform nt_need_profile();
  if p_race_date is null or p_start is null or p_end is null then raise exception 'Faltan las fechas'; end if;
  if p_start > p_race_date or p_race_date > p_end then raise exception 'La carrera tiene que caer dentro de los días del viaje'; end if;
  if p_end - p_start > 7 then raise exception 'El viaje puede durar como mucho 8 días'; end if;
  if p_deadline is not null and p_deadline > p_race_date then raise exception 'Las inscripciones tienen que cerrar antes de la carrera'; end if;
  if coalesce(p_url, '') <> '' and p_url !~* '^https?://' then raise exception 'El enlace de inscripción tiene que empezar por https://'; end if;
  if p_id is null then
    if p_start < current_date or p_race_date > current_date + 500 then raise exception 'Elige fechas entre hoy y el año que viene'; end if;
    if (select count(*) from nt_trips where owner = auth.uid() and status = 'open' and end_date >= current_date) >= 10 then
      raise exception 'Puedes organizar como mucho 10 viajes a la vez';
    end if;
    insert into nt_trips(title, race, city, race_date, start_date, end_date, distances, about, signup_url, signup_deadline, stay_note, owner)
    values (trim(p_title), trim(p_race), trim(p_city), p_race_date, p_start, p_end, coalesce(p_distances, '{}'), trim(coalesce(p_about, '')),
            trim(coalesce(p_url, '')), p_deadline, trim(coalesce(p_stay, '')), auth.uid())
    returning id into v;
    insert into nt_people(trip_id, user_id, role, status) values (v, auth.uid(), 'owner', 'going');
    -- la carrera ya es el primer plan del viaje
    insert into nt_plans(trip_id, day, title, kind, created_by) values (v, p_race_date, trim(p_race), 'carrera', auth.uid());
  else
    perform nt_need_owner(p_id);
    update nt_trips set title = trim(p_title), race = trim(p_race), city = trim(p_city), race_date = p_race_date, start_date = p_start, end_date = p_end,
      distances = coalesce(p_distances, '{}'), about = trim(coalesce(p_about, '')), signup_url = trim(coalesce(p_url, '')),
      signup_deadline = p_deadline, stay_note = trim(coalesce(p_stay, '')) where id = p_id;
    update nt_people set distance = '' where trip_id = p_id and distance <> '' and not (distance = any(coalesce(p_distances, '{}')));
    -- los planes que quedan fuera de las nuevas fechas se mueven al primer o último día
    update nt_plans set day = greatest(p_start, least(p_end, day)) where trip_id = p_id and (day < p_start or day > p_end);
    update nt_plans set day = p_race_date, title = trim(p_race) where trip_id = p_id and kind = 'carrera';
    v := p_id;
  end if;
  return v;
end $$;

create or replace function public.nt_cancel_trip(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform nt_need_owner(p_id);
  update nt_trips set status = 'cancelled' where id = p_id;
end $$;

-- ---------- tu parte del viaje ----------
create or replace function public.nt_set_me(p_id uuid, p_status text, p_distance text, p_registered boolean, p_room boolean, p_seats int, p_need_ride boolean)
returns void language plpgsql security definer set search_path = public as $$
declare t nt_trips;
begin
  perform nt_need_profile(); perform nt_need_member(p_id);
  select * into t from nt_trips where id = p_id;
  if p_status not in ('going', 'maybe') then raise exception 'Elige si vas o quizá'; end if;
  if coalesce(p_distance, '') <> '' and not (p_distance = any(t.distances)) then raise exception 'Esa distancia no está en este viaje'; end if;
  p_seats := greatest(0, least(8, coalesce(p_seats, 0)));
  update nt_people x set status = p_status, distance = coalesce(p_distance, ''), registered = coalesce(p_registered, false), room = coalesce(p_room, false),
    seats = case when p_status = 'going' then p_seats else 0 end,
    ride_with = case when p_status = 'going' and p_seats = 0 and coalesce(p_need_ride, false) then x.ride_with end,
    need_ride = p_status = 'going' and p_seats = 0 and coalesce(p_need_ride, false) and x.ride_with is null,
    updated_at = now()
  where trip_id = p_id and user_id = auth.uid();
  perform nt_fix_rides(p_id);
end $$;

-- coger plaza en el coche de alguien (p_driver nulo = dejar la plaza)
create or replace function public.nt_ride(p_id uuid, p_driver uuid)
returns void language plpgsql security definer set search_path = public as $$
declare m nt_people; d nt_people;
begin
  perform nt_need_profile();
  select * into m from nt_people where trip_id = p_id and user_id = auth.uid();
  if m.user_id is null or m.status <> 'going' then raise exception 'Primero dinos que vas'; end if;
  if p_driver is null then
    update nt_people set ride_with = null, need_ride = true, updated_at = now() where trip_id = p_id and user_id = auth.uid();
    return;
  end if;
  if m.seats > 0 then raise exception 'Llevas tu propio coche'; end if;
  select * into d from nt_people where trip_id = p_id and user_id = p_driver for update;
  if d.user_id is null or d.status <> 'going' or d.seats = 0 or d.user_id = auth.uid() then raise exception 'Ese coche ya no está disponible'; end if;
  if (select count(*) from nt_people where trip_id = p_id and ride_with = p_driver and user_id <> auth.uid()) >= d.seats then
    raise exception 'Ese coche ya está lleno';
  end if;
  update nt_people set ride_with = p_driver, need_ride = false, updated_at = now() where trip_id = p_id and user_id = auth.uid();
end $$;

create or replace function public.nt_leave(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform nt_need_profile();
  if nt_role(p_id) = 'owner' then raise exception 'Organizas este viaje: no puedes salir. Puedes cancelarlo.'; end if;
  delete from nt_plan_people where user_id = auth.uid() and plan_id in (select id from nt_plans where trip_id = p_id);
  delete from nt_people where trip_id = p_id and user_id = auth.uid();
  perform nt_fix_rides(p_id);
end $$;

-- ---------- planes ----------
create or replace function public.nt_save_plan(p_id uuid, p_trip uuid, p_day date, p_time text, p_title text, p_place text, p_kind text, p_note text, p_price int)
returns uuid language plpgsql security definer set search_path = public as $$
declare t nt_trips; pl nt_plans; v uuid;
begin
  perform nt_need_profile();
  if p_id is not null then
    select * into pl from nt_plans where id = p_id; if pl.id is null then raise exception 'Este plan ya no existe'; end if;
    p_trip := pl.trip_id;
  end if;
  perform nt_need_member(p_trip);
  select * into t from nt_trips where id = p_trip;
  if t.status <> 'open' then raise exception 'Este viaje está cancelado'; end if;
  if p_day is null or p_day < t.start_date or p_day > t.end_date then raise exception 'Elige un día dentro del viaje'; end if;
  if p_kind not in ('comida', 'cena', 'visita', 'fiesta', 'deporte', 'viaje', 'otro') then p_kind := 'otro'; end if;
  if coalesce(p_time, '') <> '' and p_time !~ '^[0-2][0-9]:[0-5][0-9]$' then raise exception 'Hora no válida'; end if;
  if p_id is null then
    if (select count(*) from nt_plans where trip_id = p_trip) >= 40 then raise exception 'Como mucho 40 planes por viaje'; end if;
    insert into nt_plans(trip_id, day, at_time, title, place, kind, note, price, created_by)
    values (p_trip, p_day, nullif(p_time, '')::time, trim(p_title), trim(coalesce(p_place, '')), p_kind, trim(coalesce(p_note, '')), p_price, auth.uid())
    returning id into v;
    insert into nt_plan_people(plan_id, user_id) values (v, auth.uid());
  else
    if pl.created_by is distinct from auth.uid() and t.owner is distinct from auth.uid() then raise exception 'Solo quien propuso el plan o quien organiza puede cambiarlo'; end if;
    if pl.kind = 'carrera' then
      update nt_plans set at_time = nullif(p_time, '')::time, place = trim(coalesce(p_place, '')), note = trim(coalesce(p_note, '')) where id = p_id;
    else
      update nt_plans set day = p_day, at_time = nullif(p_time, '')::time, title = trim(p_title), place = trim(coalesce(p_place, '')), kind = p_kind,
        note = trim(coalesce(p_note, '')), price = p_price where id = p_id;
    end if;
    v := p_id;
  end if;
  return v;
end $$;

create or replace function public.nt_delete_plan(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare pl nt_plans; o uuid;
begin
  perform nt_need_profile();
  select * into pl from nt_plans where id = p_id; if pl.id is null then return; end if;
  if pl.kind = 'carrera' then raise exception 'La carrera no se puede quitar del plan'; end if;
  select owner into o from nt_trips where id = pl.trip_id;
  if pl.created_by is distinct from auth.uid() and o is distinct from auth.uid() then raise exception 'Solo quien propuso el plan o quien organiza puede quitarlo'; end if;
  delete from nt_plans where id = p_id;
end $$;

-- apuntarse o desapuntarse de un plan; devuelve si quedas apuntado
create or replace function public.nt_plan_toggle(p_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare tr uuid;
begin
  perform nt_need_profile();
  select trip_id into tr from nt_plans where id = p_id; if tr is null then raise exception 'Este plan ya no existe'; end if;
  perform nt_need_member(tr);
  if exists (select 1 from nt_plan_people where plan_id = p_id and user_id = auth.uid()) then
    delete from nt_plan_people where plan_id = p_id and user_id = auth.uid(); return false;
  end if;
  insert into nt_plan_people(plan_id, user_id) values (p_id, auth.uid()); return true;
end $$;

-- ---------- permisos ----------
do $$ declare f text; begin
  foreach f in array array[
    'nt_need_profile()', 'nt_role(uuid)', 'nt_need_member(uuid)', 'nt_need_owner(uuid)', 'nt_trip_json(nt_trips)', 'nt_fix_rides(uuid)',
    'nt_me()', 'nt_save_profile(text, text)', 'nt_delete_me()', 'nt_trips()', 'nt_trip(uuid)', 'nt_invite(text)', 'nt_join(text, text)',
    'nt_save_trip(uuid, text, text, text, date, date, date, text[], text, text, date, text)', 'nt_cancel_trip(uuid)',
    'nt_set_me(uuid, text, text, boolean, boolean, int, boolean)', 'nt_ride(uuid, uuid)', 'nt_leave(uuid)',
    'nt_save_plan(uuid, uuid, date, text, text, text, text, text, int)', 'nt_delete_plan(uuid)', 'nt_plan_toggle(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  -- solo las que usa la app quedan abiertas a quien ha iniciado sesión
  foreach f in array array[
    'nt_me()', 'nt_save_profile(text, text)', 'nt_delete_me()', 'nt_trips()', 'nt_trip(uuid)', 'nt_invite(text)', 'nt_join(text, text)',
    'nt_save_trip(uuid, text, text, text, date, date, date, text[], text, text, date, text)', 'nt_cancel_trip(uuid)',
    'nt_set_me(uuid, text, text, boolean, boolean, int, boolean)', 'nt_ride(uuid, uuid)', 'nt_leave(uuid)',
    'nt_save_plan(uuid, uuid, date, text, text, text, text, text, int)', 'nt_delete_plan(uuid)', 'nt_plan_toggle(uuid)'] loop
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- =============================================================
--  NEXO · gasolina compartida (añadido a viajes.sql)
--  Quien conduce pone lo que cuesta el viaje en coche (gasolina y
--  peajes, ida y vuelta). Se divide entre todos los que van en ese
--  coche, conductor incluido. Cada pasajero marca cuando ha pagado
--  (Bizum o en mano) y el conductor lo ve.
--  Se puede ejecutar más de una vez sin problema.
-- =============================================================

alter table public.nt_people add column if not exists fuel_cost numeric(7, 2) not null default 0;
alter table public.nt_people add column if not exists fuel_paid boolean not null default false;
do $$ begin
  alter table public.nt_people add constraint nt_people_fuel_cost check (fuel_cost between 0 and 2000);
exception when duplicate_object then null; end $$;

-- si alguien deja de ir o de llevar coche, quienes iban con esa persona vuelven a buscar plaza (y su pago se reinicia)
create or replace function public.nt_fix_rides(p_trip uuid)
returns void language plpgsql security definer set search_path = public as $$
declare d record;
begin
  update nt_people r set ride_with = null, need_ride = true, fuel_paid = false
   where r.trip_id = p_trip and r.ride_with is not null
     and not exists (select 1 from nt_people d2 where d2.trip_id = p_trip and d2.user_id = r.ride_with and d2.status = 'going' and d2.seats > 0);
  for d in select user_id, seats from nt_people where trip_id = p_trip and seats > 0 loop
    update nt_people r set ride_with = null, need_ride = true, fuel_paid = false
     where r.trip_id = p_trip and r.ride_with = d.user_id
       and r.user_id in (select user_id from nt_people where trip_id = p_trip and ride_with = d.user_id order by updated_at desc offset d.seats);
  end loop;
  update nt_people set fuel_cost = 0 where trip_id = p_trip and seats = 0 and fuel_cost <> 0;
end $$;

-- el viaje completo, ahora con la gasolina de cada coche
create or replace function public.nt_trip(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare t nt_trips;
begin
  perform nt_need_profile();
  select * into t from nt_trips where id = p_id;
  if t.id is null or nt_role(t.id) is null then return null; end if;
  return nt_trip_json(t) || jsonb_build_object(
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', p.user_id, 'name', pr.name, 'city', pr.city, 'role', p.role, 'status', p.status,
        'distance', p.distance, 'registered', p.registered, 'room', p.room, 'seats', p.seats, 'need_ride', p.need_ride, 'ride_with', p.ride_with,
        'fuel_cost', p.fuel_cost, 'fuel_paid', p.fuel_paid)
      order by p.role = 'owner' desc, p.status, p.joined_at)
      from nt_people p join nt_profiles pr on pr.id = p.user_id where p.trip_id = t.id), '[]'::jsonb),
    'plan_list', coalesce((select jsonb_agg(jsonb_build_object('id', pl.id, 'day', pl.day, 'at_time', to_char(pl.at_time, 'HH24:MI'), 'title', pl.title,
        'place', pl.place, 'kind', pl.kind, 'note', pl.note, 'price', pl.price, 'by', pr.name,
        'mine_edit', pl.created_by = auth.uid() or t.owner = auth.uid(),
        'joined', exists (select 1 from nt_plan_people x where x.plan_id = pl.id and x.user_id = auth.uid()),
        'count', (select count(*) from nt_plan_people x where x.plan_id = pl.id),
        'who', coalesce((select jsonb_agg(q.name order by x.at) from nt_plan_people x join nt_profiles q on q.id = x.user_id where x.plan_id = pl.id), '[]'::jsonb))
      order by pl.day, pl.at_time nulls first, pl.created_at)
      from nt_plans pl left join nt_profiles pr on pr.id = pl.created_by where pl.trip_id = t.id), '[]'::jsonb));
end $$;

-- coger plaza en el coche de alguien (p_driver nulo = dejar la plaza); al cambiar de coche, el pago empieza de cero
create or replace function public.nt_ride(p_id uuid, p_driver uuid)
returns void language plpgsql security definer set search_path = public as $$
declare m nt_people; d nt_people;
begin
  perform nt_need_profile();
  select * into m from nt_people where trip_id = p_id and user_id = auth.uid();
  if m.user_id is null or m.status <> 'going' then raise exception 'Primero dinos que vas'; end if;
  if p_driver is null then
    update nt_people set ride_with = null, need_ride = true, fuel_paid = false, updated_at = now() where trip_id = p_id and user_id = auth.uid();
    return;
  end if;
  if m.seats > 0 then raise exception 'Llevas tu propio coche'; end if;
  select * into d from nt_people where trip_id = p_id and user_id = p_driver for update;
  if d.user_id is null or d.status <> 'going' or d.seats = 0 or d.user_id = auth.uid() then raise exception 'Ese coche ya no está disponible'; end if;
  if (select count(*) from nt_people where trip_id = p_id and ride_with = p_driver and user_id <> auth.uid()) >= d.seats then
    raise exception 'Ese coche ya está lleno';
  end if;
  update nt_people set ride_with = p_driver, need_ride = false, fuel_paid = (m.ride_with = p_driver and m.fuel_paid), updated_at = now()
   where trip_id = p_id and user_id = auth.uid();
end $$;

-- quien conduce pone lo que cuesta el coche (gasolina y peajes, ida y vuelta)
create or replace function public.nt_fuel(p_id uuid, p_cost numeric)
returns void language plpgsql security definer set search_path = public as $$
declare m nt_people;
begin
  perform nt_need_profile(); perform nt_need_member(p_id);
  select * into m from nt_people where trip_id = p_id and user_id = auth.uid();
  if m.seats = 0 or m.status <> 'going' then raise exception 'Solo quien lleva coche puede poner la gasolina'; end if;
  if p_cost is null or p_cost < 0 or p_cost > 2000 then raise exception 'Pon una cantidad entre 0 y 2.000 €'; end if;
  update nt_people set fuel_cost = round(p_cost, 2), updated_at = now() where trip_id = p_id and user_id = auth.uid();
end $$;

-- marcar un pago: el pasajero (lo suyo) o el conductor (los de su coche)
create or replace function public.nt_fuel_paid(p_id uuid, p_rider uuid, p_paid boolean)
returns void language plpgsql security definer set search_path = public as $$
declare r nt_people;
begin
  perform nt_need_profile(); perform nt_need_member(p_id);
  select * into r from nt_people where trip_id = p_id and user_id = p_rider;
  if r.user_id is null or r.ride_with is null then raise exception 'Esa persona no va en ningún coche'; end if;
  if auth.uid() <> r.user_id and auth.uid() <> r.ride_with then raise exception 'Solo quien paga o quien conduce puede marcarlo'; end if;
  update nt_people set fuel_paid = coalesce(p_paid, false) where trip_id = p_id and user_id = p_rider;
end $$;

do $$ declare f text; begin
  foreach f in array array['nt_fix_rides(uuid)', 'nt_trip(uuid)', 'nt_ride(uuid, uuid)', 'nt_fuel(uuid, numeric)', 'nt_fuel_paid(uuid, uuid, boolean)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['nt_trip(uuid)', 'nt_ride(uuid, uuid)', 'nt_fuel(uuid, numeric)', 'nt_fuel_paid(uuid, uuid, boolean)'] loop
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- =============================================================
--  NEXO · chat del grupo de cada viaje (añadido a viajes.sql)
--  Solo quien está en el viaje puede leer y escribir. Cada uno
--  puede borrar sus mensajes; quien organiza, cualquiera.
--  Se puede ejecutar más de una vez sin problema.
-- =============================================================

create table if not exists public.nt_messages (
  id bigint generated always as identity primary key,
  trip_id uuid not null references public.nt_trips on delete cascade,
  user_id uuid references auth.users on delete set null,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists nt_messages_trip on public.nt_messages (trip_id, id);
alter table public.nt_messages enable row level security;
revoke all on public.nt_messages from anon, authenticated;

-- mensajes del viaje: los últimos (p_after nulo) o los nuevos desde p_after
create or replace function public.nt_chat(p_trip uuid, p_after bigint)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare t nt_trips;
begin
  perform nt_need_profile(); perform nt_need_member(p_trip);
  select * into t from nt_trips where id = p_trip;
  return coalesce((select jsonb_agg(m order by (m->>'id')::bigint) from (
    select jsonb_build_object('id', x.id, 'user', x.user_id, 'name', coalesce(pr.name, 'Alguien'), 'body', x.body, 'at', x.created_at,
      'mine', x.user_id = auth.uid(), 'can_delete', x.user_id = auth.uid() or t.owner = auth.uid()) m
    from nt_messages x left join nt_profiles pr on pr.id = x.user_id
    where x.trip_id = p_trip and (p_after is null or x.id > p_after)
    order by x.id desc limit 200) q), '[]'::jsonb);
end $$;

create or replace function public.nt_send(p_trip uuid, p_body text)
returns bigint language plpgsql security definer set search_path = public as $$
declare b text := btrim(coalesce(p_body, '')); i bigint;
begin
  perform nt_need_profile(); perform nt_need_member(p_trip);
  if (select status from nt_trips where id = p_trip) <> 'open' then raise exception 'Este viaje está cancelado'; end if;
  if b = '' then raise exception 'Escribe algo'; end if;
  if char_length(b) > 1000 then raise exception 'Como mucho 1.000 caracteres'; end if;
  if (select count(*) from nt_messages where user_id = auth.uid() and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Vas muy rápido: espera un momento';
  end if;
  insert into nt_messages (trip_id, user_id, body) values (p_trip, auth.uid(), b) returning id into i;
  return i;
end $$;

create or replace function public.nt_chat_delete(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare m nt_messages;
begin
  perform nt_need_profile();
  select * into m from nt_messages where id = p_id;
  if m.id is null then return; end if;
  if m.user_id is distinct from auth.uid() and nt_role(m.trip_id) is distinct from 'owner' then
    raise exception 'Solo puedes borrar tus mensajes';
  end if;
  delete from nt_messages where id = p_id;
end $$;

do $$ declare f text; begin
  foreach f in array array['nt_chat(uuid, bigint)', 'nt_send(uuid, text)', 'nt_chat_delete(bigint)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;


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
