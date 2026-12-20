-- =============================================================
--  NEXO · clubes de running
--  Pégalo entero en Supabase → SQL Editor → Run.
--  Se puede ejecutar varias veces sin romper nada.
--
--  Todo vive en tablas nx_* sin acceso directo: la app solo
--  habla con las funciones nx_* de abajo (security definer).
--  No toca ninguna tabla de la versión anterior de Nexo.
-- =============================================================
create extension if not exists pgcrypto;

-- ---------- tablas ----------
create table if not exists public.nx_profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 2 and 40),
  city text not null check (char_length(city) between 2 and 60),
  pace text not null default '6:00' check (pace ~ '^[3-9]:[0-5][0-9]$'),
  created_at timestamptz not null default now()
);

create table if not exists public.nx_clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 60),
  city text not null check (char_length(city) between 2 and 60),
  zone text not null default '' check (char_length(zone) <= 60),
  about text not null default '' check (char_length(about) <= 500),
  meet text not null default '' check (char_length(meet) <= 120),
  instagram text not null default '' check (char_length(instagram) <= 40),
  tz text not null default 'Europe/Madrid',
  created_by uuid references auth.users on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists nx_clubs_city on public.nx_clubs (lower(city));

create table if not exists public.nx_members (
  club_id uuid not null references public.nx_clubs on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null default 'member' check (role in ('owner', 'pacer', 'member')),
  joined_at timestamptz not null default now(),
  primary key (club_id, user_id)
);
create index if not exists nx_members_user on public.nx_members (user_id);

create table if not exists public.nx_sponsors (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.nx_clubs on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  address text not null default '' check (char_length(address) <= 120),
  offer text not null default '' check (char_length(offer) <= 80),
  discount int not null default 15 check (discount between 5 and 50),
  owner uuid references auth.users on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- sesiones que se repiten cada semana
create table if not exists public.nx_series (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.nx_clubs on delete cascade,
  title text not null check (char_length(title) between 2 and 60),
  dow int not null check (dow between 0 and 6),            -- 0 = domingo
  at_time time not null,
  duration_min int not null default 60 check (duration_min between 15 and 300),
  distance_km numeric(4, 1) check (distance_km between 1 and 60),
  place text not null check (char_length(place) between 2 and 120),
  paces text[] not null check (array_length(paces, 1) between 1 and 6),
  slots int not null default 15 check (slots between 2 and 80), -- plazas por ritmo
  sponsor_id uuid references public.nx_sponsors on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.nx_sessions (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.nx_clubs on delete cascade,
  series_id uuid references public.nx_series on delete set null,
  title text not null check (char_length(title) between 2 and 60),
  starts_at timestamptz not null,
  duration_min int not null default 60 check (duration_min between 15 and 300),
  distance_km numeric(4, 1) check (distance_km between 1 and 60),
  place text not null check (char_length(place) between 2 and 120),
  paces text[] not null check (array_length(paces, 1) between 1 and 6),
  slots int not null default 15 check (slots between 2 and 80),
  sponsor_id uuid references public.nx_sponsors on delete set null,
  note text not null default '' check (char_length(note) <= 300),
  status text not null default 'open' check (status in ('open', 'cancelled')),
  code text not null default lpad((floor(random() * 1000000))::int::text, 6, '0'),
  settled boolean not null default false,
  created_at timestamptz not null default now(),
  unique (series_id, starts_at)
);
create index if not exists nx_sessions_club_time on public.nx_sessions (club_id, starts_at);

create table if not exists public.nx_signups (
  session_id uuid not null references public.nx_sessions on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  pace text not null,
  status text not null default 'going' check (status in ('going', 'waiting')),
  created_at timestamptz not null default now(),
  checked_at timestamptz,
  primary key (session_id, user_id)
);
create index if not exists nx_signups_user on public.nx_signups (user_id);

create table if not exists public.nx_strikes (
  user_id uuid not null references auth.users on delete cascade,
  session_id uuid not null references public.nx_sessions on delete cascade,
  kind text not null check (kind in ('no_show', 'late_cancel')),
  created_at timestamptz not null default now(),
  primary key (user_id, session_id)
);

create table if not exists public.nx_perks (
  session_id uuid not null references public.nx_sessions on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  sponsor_id uuid not null references public.nx_sponsors on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now(),
  redeemed_at timestamptz,
  primary key (session_id, user_id)
);

-- nadie toca las tablas directamente
do $$ declare t text; begin
  foreach t in array array['nx_profiles', 'nx_clubs', 'nx_members', 'nx_sponsors', 'nx_series', 'nx_sessions', 'nx_signups', 'nx_strikes', 'nx_perks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ---------- utilidades ----------
-- fiabilidad: llegadas registradas / (llegadas + faltas). null si aún no hay historial
create or replace function public.nx_reliability(p_user uuid)
returns int language sql stable security definer set search_path = public as $$
  select case when a + f = 0 then null else round(a * 100.0 / (a + f))::int end
  from (select (select count(*) from nx_signups g join nx_sessions s on s.id = g.session_id
                where g.user_id = p_user and g.checked_at is not null and s.status = 'open') a,
               (select count(*) from nx_strikes where user_id = p_user) f) x;
$$;

create or replace function public.nx_role(p_club uuid)
returns text language sql stable security definer set search_path = public as $$
  select role from nx_members where club_id = p_club and user_id = auth.uid();
$$;

create or replace function public.nx_need_profile()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Inicia sesión para continuar'; end if;
  if not exists (select 1 from nx_profiles where id = auth.uid()) then raise exception 'Completa tu perfil primero'; end if;
end $$;

create or replace function public.nx_need_owner(p_club uuid)
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(nx_role(p_club), '') <> 'owner' then raise exception 'Solo quien gestiona el club puede hacer esto'; end if;
end $$;

-- cierra las sesiones terminadas: quien se apuntó y no registró su llegada
-- cuenta como falta, siempre que alguien sí la registrara
create or replace function public.nx_settle()
returns void language plpgsql security definer set search_path = public as $$
declare s nx_sessions;
begin
  for s in select * from nx_sessions where not settled and status = 'open'
             and starts_at + make_interval(mins => duration_min) + interval '3 hours' < now() for update skip locked loop
    if exists (select 1 from nx_signups where session_id = s.id and checked_at is not null) then
      insert into nx_strikes(user_id, session_id, kind)
      select user_id, s.id, 'no_show' from nx_signups where session_id = s.id and status = 'going' and checked_at is null
      on conflict do nothing;
    end if;
    update nx_sessions set settled = true where id = s.id;
  end loop;
end $$;

-- crea las sesiones de los próximos 14 días a partir de las sesiones semanales
create or replace function public.nx_fill(p_club uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r nx_series; c nx_clubs; d date; i int; ts timestamptz;
begin
  select * into c from nx_clubs where id = p_club;
  if c.id is null then return; end if;
  for r in select * from nx_series where club_id = p_club and active loop
    for i in 0..13 loop
      d := (now() at time zone c.tz)::date + i;
      if extract(dow from d)::int = r.dow then
        ts := (d + r.at_time) at time zone c.tz;
        if ts > now() then
          insert into nx_sessions(club_id, series_id, title, starts_at, duration_min, distance_km, place, paces, slots, sponsor_id)
          values (p_club, r.id, r.title, ts, r.duration_min, r.distance_km, r.place, r.paces, r.slots, r.sponsor_id)
          on conflict (series_id, starts_at) do nothing;
        end if;
      end if;
    end loop;
  end loop;
end $$;

create or replace function public.nx_schedule(p_club uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'title', title, 'dow', dow, 'at_time', to_char(at_time, 'HH24:MI'),
    'duration_min', duration_min, 'distance_km', distance_km, 'place', place, 'paces', to_jsonb(paces), 'slots', slots,
    'sponsor_id', sponsor_id, 'active', active) order by (dow + 6) % 7, at_time), '[]'::jsonb)
  from nx_series where club_id = p_club and active;
$$;

create or replace function public.nx_session_json(s nx_sessions)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', s.id, 'club_id', s.club_id, 'club_name', c.name, 'title', s.title, 'starts_at', s.starts_at,
    'duration_min', s.duration_min, 'distance_km', s.distance_km, 'place', s.place, 'paces', to_jsonb(s.paces), 'slots', s.slots,
    'note', s.note, 'status', s.status, 'series', s.series_id is not null,
    'going', (select count(*) from nx_signups where session_id = s.id and status = 'going'),
    'capacity', s.slots * array_length(s.paces, 1),
    'my', (select jsonb_build_object('pace', g.pace, 'status', g.status, 'checked', g.checked_at is not null)
           from nx_signups g where g.session_id = s.id and g.user_id = auth.uid()),
    'role', nx_role(s.club_id),
    'sponsor', (select jsonb_build_object('id', p.id, 'name', p.name, 'address', p.address, 'offer', p.offer, 'discount', p.discount)
                from nx_sponsors p where p.id = s.sponsor_id and p.active))
  from nx_clubs c where c.id = s.club_id;
$$;

-- ---------- perfil ----------
create or replace function public.nx_me()
returns jsonb language plpgsql security definer set search_path = public as $$
declare me nx_profiles; wk timestamptz; streak int := 0;
begin
  if auth.uid() is null then return null; end if;
  perform nx_settle();
  select * into me from nx_profiles where id = auth.uid();
  if me.id is null then return null; end if;
  wk := date_trunc('week', now());
  if not exists (select 1 from nx_signups where user_id = me.id and checked_at >= wk) then wk := wk - interval '7 days'; end if;
  while exists (select 1 from nx_signups where user_id = me.id and checked_at >= wk and checked_at < wk + interval '7 days') loop
    streak := streak + 1; wk := wk - interval '7 days';
  end loop;
  return jsonb_build_object('id', me.id, 'name', me.name, 'city', me.city, 'pace', me.pace,
    'reliability', nx_reliability(me.id),
    'runs', (select count(*) from nx_signups g join nx_sessions s on s.id = g.session_id where g.user_id = me.id and g.checked_at is not null and s.status = 'open'),
    'km', (select coalesce(sum(s.distance_km), 0) from nx_signups g join nx_sessions s on s.id = g.session_id where g.user_id = me.id and g.checked_at is not null and s.status = 'open'),
    'strikes', (select count(*) from nx_strikes where user_id = me.id),
    'streak', streak,
    'clubs', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'role', m.role) order by m.joined_at), '[]'::jsonb)
              from nx_members m join nx_clubs c on c.id = m.club_id where m.user_id = me.id and c.active),
    'sponsors', (select count(*) from nx_sponsors where owner = me.id and active));
end $$;

create or replace function public.nx_save_profile(p_name text, p_city text, p_pace text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Inicia sesión para continuar'; end if;
  insert into nx_profiles(id, name, city, pace) values (auth.uid(), trim(p_name), trim(p_city), coalesce(nullif(trim(p_pace), ''), '6:00'))
  on conflict (id) do update set name = excluded.name, city = excluded.city, pace = excluded.pace;
end $$;

create or replace function public.nx_delete_me()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Inicia sesión para continuar'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ---------- inicio: tus próximas sesiones ----------
create or replace function public.nx_home()
returns jsonb language plpgsql security definer set search_path = public as $$
declare c uuid;
begin
  perform nx_need_profile();
  perform nx_settle();
  for c in select club_id from nx_members where user_id = auth.uid() loop perform nx_fill(c); end loop;
  return coalesce((select jsonb_agg(nx_session_json(s) order by s.starts_at) from nx_sessions s
    where s.starts_at < now() + interval '14 days'
      and ((s.starts_at + make_interval(mins => s.duration_min) > now() - interval '2 hours'
            and s.club_id in (select club_id from nx_members where user_id = auth.uid()))
        or (s.starts_at > now() - interval '2 days'
            and exists (select 1 from nx_signups where session_id = s.id and user_id = auth.uid())))), '[]'::jsonb);
end $$;

-- ---------- clubes ----------
create or replace function public.nx_clubs(p_city text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform nx_need_profile();
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'city', c.city, 'zone', c.zone, 'about', c.about,
      'members', (select count(*) from nx_members where club_id = c.id), 'role', nx_role(c.id), 'schedule', nx_schedule(c.id))
      order by (nx_role(c.id) is null), (select count(*) from nx_members where club_id = c.id) desc, c.name)
    from nx_clubs c where c.active and lower(c.city) = lower(trim(p_city))), '[]'::jsonb);
end $$;

create or replace function public.nx_club(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c nx_clubs; r text;
begin
  perform nx_need_profile();
  select * into c from nx_clubs where id = p_id and active;
  if c.id is null then return null; end if;
  perform nx_fill(c.id);
  r := nx_role(c.id);
  return jsonb_build_object('id', c.id, 'name', c.name, 'city', c.city, 'zone', c.zone, 'about', c.about, 'meet', c.meet, 'instagram', c.instagram,
    'role', r, 'members', (select count(*) from nx_members where club_id = c.id),
    'schedule', nx_schedule(c.id),
    'trials', (select count(*) from nx_signups g join nx_sessions s on s.id = g.session_id where s.club_id = c.id and g.user_id = auth.uid() and g.checked_at is not null),
    'sessions', coalesce((select jsonb_agg(nx_session_json(s) order by s.starts_at) from nx_sessions s
       where s.club_id = c.id and s.starts_at + make_interval(mins => s.duration_min) > now() and s.starts_at < now() + interval '14 days'
         and (s.status = 'open' or r is not null)), '[]'::jsonb),
    'sponsors', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'address', p.address, 'offer', p.offer, 'discount', p.discount,
        'active', p.active, 'owner_email', case when r = 'owner' then (select email from auth.users where id = p.owner) end) order by p.created_at)
       from nx_sponsors p where p.club_id = c.id and (p.active or r = 'owner')), '[]'::jsonb));
end $$;

create or replace function public.nx_create_club(p_name text, p_city text, p_zone text, p_about text, p_meet text, p_instagram text)
returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  perform nx_need_profile();
  if (select count(*) from nx_members where user_id = auth.uid() and role = 'owner') >= 3 then raise exception 'Puedes gestionar como mucho 3 clubes'; end if;
  insert into nx_clubs(name, city, zone, about, meet, instagram, created_by)
  values (trim(p_name), trim(p_city), coalesce(trim(p_zone), ''), coalesce(trim(p_about), ''), coalesce(trim(p_meet), ''), coalesce(trim(both '@ ' from p_instagram), ''), auth.uid())
  returning id into cid;
  insert into nx_members(club_id, user_id, role) values (cid, auth.uid(), 'owner');
  return cid;
end $$;

create or replace function public.nx_update_club(p_id uuid, p_name text, p_zone text, p_about text, p_meet text, p_instagram text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform nx_need_owner(p_id);
  update nx_clubs set name = trim(p_name), zone = coalesce(trim(p_zone), ''), about = coalesce(trim(p_about), ''),
    meet = coalesce(trim(p_meet), ''), instagram = coalesce(trim(both '@ ' from p_instagram), '') where id = p_id;
end $$;

create or replace function public.nx_join_club(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform nx_need_profile();
  if not exists (select 1 from nx_clubs where id = p_id and active) then raise exception 'Este club ya no existe'; end if;
  insert into nx_members(club_id, user_id) values (p_id, auth.uid()) on conflict do nothing;
end $$;

create or replace function public.nx_leave_club(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if nx_role(p_id) = 'owner' then raise exception 'Gestionas este club: no puedes salir'; end if;
  delete from nx_members where club_id = p_id and user_id = auth.uid();
end $$;

create or replace function public.nx_set_role(p_club uuid, p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform nx_need_owner(p_club);
  if p_role not in ('pacer', 'member') then raise exception 'Papel no válido'; end if;
  if p_user = auth.uid() then raise exception 'No puedes cambiar tu propio papel'; end if;
  update nx_members set role = p_role where club_id = p_club and user_id = p_user;
end $$;

-- ---------- sesiones (las gestiona quien lleva el club) ----------
create or replace function public.nx_save_series(p_id uuid, p_club uuid, p_title text, p_dow int, p_time text, p_duration int, p_distance numeric,
  p_place text, p_paces text[], p_slots int, p_sponsor uuid, p_active boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare sid uuid;
begin
  perform nx_need_owner(p_club);
  if p_sponsor is not null and not exists (select 1 from nx_sponsors where id = p_sponsor and club_id = p_club) then raise exception 'Ese patrocinador no es de tu club'; end if;
  if p_id is null then
    if (select count(*) from nx_series where club_id = p_club and active) >= 10 then raise exception 'Como mucho 10 sesiones semanales por club'; end if;
    insert into nx_series(club_id, title, dow, at_time, duration_min, distance_km, place, paces, slots, sponsor_id)
    values (p_club, trim(p_title), p_dow, p_time::time, p_duration, p_distance, trim(p_place), p_paces, p_slots, p_sponsor) returning id into sid;
  else
    update nx_series set title = trim(p_title), dow = p_dow, at_time = p_time::time, duration_min = p_duration, distance_km = p_distance,
      place = trim(p_place), paces = p_paces, slots = p_slots, sponsor_id = p_sponsor, active = coalesce(p_active, true)
    where id = p_id and club_id = p_club returning id into sid;
    if sid is null then raise exception 'Esa sesión no es de tu club'; end if;
    -- las próximas sesiones sin nadie apuntado se rehacen con los datos nuevos
    delete from nx_sessions s where s.series_id = sid and s.starts_at > now()
      and not exists (select 1 from nx_signups where session_id = s.id);
    update nx_sessions set title = trim(p_title), duration_min = p_duration, distance_km = p_distance, place = trim(p_place),
      paces = p_paces, slots = p_slots, sponsor_id = p_sponsor where series_id = sid and starts_at > now();
  end if;
  perform nx_fill(p_club);
  return sid;
end $$;

create or replace function public.nx_create_session(p_club uuid, p_title text, p_starts_at timestamptz, p_duration int, p_distance numeric,
  p_place text, p_paces text[], p_slots int, p_sponsor uuid, p_note text)
returns uuid language plpgsql security definer set search_path = public as $$
declare sid uuid;
begin
  perform nx_need_owner(p_club);
  if p_starts_at < now() + interval '15 minutes' or p_starts_at > now() + interval '90 days' then raise exception 'Elige una fecha entre dentro de 15 minutos y los próximos 90 días'; end if;
  if p_sponsor is not null and not exists (select 1 from nx_sponsors where id = p_sponsor and club_id = p_club) then raise exception 'Ese patrocinador no es de tu club'; end if;
  insert into nx_sessions(club_id, title, starts_at, duration_min, distance_km, place, paces, slots, sponsor_id, note)
  values (p_club, trim(p_title), p_starts_at, p_duration, p_distance, trim(p_place), p_paces, p_slots, p_sponsor, coalesce(trim(p_note), '')) returning id into sid;
  return sid;
end $$;

create or replace function public.nx_cancel_session(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s nx_sessions;
begin
  select * into s from nx_sessions where id = p_id;
  if s.id is null then raise exception 'Esta sesión ya no existe'; end if;
  perform nx_need_owner(s.club_id);
  update nx_sessions set status = 'cancelled' where id = p_id;
end $$;

create or replace function public.nx_session(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s nx_sessions;
begin
  perform nx_need_profile();
  select * into s from nx_sessions where id = p_id;
  if s.id is null then return null; end if;
  return nx_session_json(s) || jsonb_build_object(
    'meet', (select meet from nx_clubs where id = s.club_id),
    'trials', (select count(*) from nx_signups g join nx_sessions x on x.id = g.session_id where x.club_id = s.club_id and g.user_id = auth.uid() and g.checked_at is not null),
    'groups', (select jsonb_agg(jsonb_build_object('pace', pc,
        'going', coalesce((select jsonb_agg(jsonb_build_object('id', g.user_id, 'name', pr.name, 'reliability', nx_reliability(g.user_id),
              'checked', g.checked_at is not null, 'role', m.role) order by (m.role = 'pacer') desc nulls last, g.created_at)
            from nx_signups g join nx_profiles pr on pr.id = g.user_id left join nx_members m on m.club_id = s.club_id and m.user_id = g.user_id
            where g.session_id = s.id and g.pace = pc and g.status = 'going'), '[]'::jsonb),
        'waiting', (select count(*) from nx_signups where session_id = s.id and pace = pc and status = 'waiting')) order by o)
      from unnest(s.paces) with ordinality u(pc, o)));
end $$;

-- sube a la primera persona de la lista de espera: antes la más fiable
create or replace function public.nx_promote(p_id uuid, p_pace text)
returns void language plpgsql security definer set search_path = public as $$
declare s nx_sessions; u uuid;
begin
  select * into s from nx_sessions where id = p_id;
  if (select count(*) from nx_signups where session_id = p_id and pace = p_pace and status = 'going') >= s.slots then return; end if;
  select user_id into u from nx_signups where session_id = p_id and pace = p_pace and status = 'waiting'
  order by coalesce(nx_reliability(user_id), 80) desc, created_at limit 1;
  if u is not null then update nx_signups set status = 'going' where session_id = p_id and user_id = u; end if;
end $$;

-- apuntarse a un ritmo: si está lleno, a la lista de espera
create or replace function public.nx_signup(p_id uuid, p_pace text)
returns text language plpgsql security definer set search_path = public as $$
declare s nx_sessions; cur nx_signups; st text;
begin
  perform nx_need_profile();
  select * into s from nx_sessions where id = p_id for update;
  if s.id is null or s.status <> 'open' or s.starts_at <= now() then raise exception 'Esta sesión ya no admite gente'; end if;
  if not (p_pace = any(s.paces)) then raise exception 'Ese ritmo no está en esta sesión'; end if;
  select * into cur from nx_signups where session_id = p_id and user_id = auth.uid();
  if cur.user_id is not null and cur.pace = p_pace then return cur.status; end if;
  st := case when (select count(*) from nx_signups where session_id = p_id and pace = p_pace and status = 'going' and user_id <> auth.uid()) >= s.slots then 'waiting' else 'going' end;
  if cur.user_id is null then
    insert into nx_signups(session_id, user_id, pace, status) values (p_id, auth.uid(), p_pace, st);
  else
    update nx_signups set pace = p_pace, status = st, created_at = now() where session_id = p_id and user_id = auth.uid();
    if cur.status = 'going' then perform nx_promote(p_id, cur.pace); end if;
  end if;
  return st;
end $$;

-- borrarse: con menos de 12 horas cuenta como falta. Devuelve true si cuenta
create or replace function public.nx_unsignup(p_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare s nx_sessions; g nx_signups; late boolean;
begin
  select * into s from nx_sessions where id = p_id;
  select * into g from nx_signups where session_id = p_id and user_id = auth.uid();
  if s.id is null or g.user_id is null then return false; end if;
  if s.starts_at <= now() then raise exception 'La sesión ya ha empezado'; end if;
  late := g.status = 'going' and s.starts_at - now() < interval '12 hours';
  delete from nx_signups where session_id = p_id and user_id = auth.uid();
  if late then insert into nx_strikes(user_id, session_id, kind) values (auth.uid(), p_id, 'late_cancel') on conflict do nothing; end if;
  if g.status = 'going' then perform nx_promote(p_id, g.pace); end if;
  return late;
end $$;

-- ---------- llegada con QR ----------
-- quien gestiona o marca ritmo ve el código (y queda registrada su llegada)
create or replace function public.nx_session_code(p_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare s nx_sessions;
begin
  select * into s from nx_sessions where id = p_id;
  if s.id is null or coalesce(nx_role(s.club_id), 'member') = 'member' then raise exception 'Solo quien gestiona el club o marca ritmo puede mostrar el código'; end if;
  if s.status <> 'open' then raise exception 'La sesión está cancelada'; end if;
  if now() < s.starts_at - interval '1 hour' then raise exception 'El código se activa una hora antes de la sesión'; end if;
  if now() > s.starts_at + make_interval(mins => s.duration_min) + interval '2 hours' then raise exception 'La sesión ya terminó'; end if;
  insert into nx_signups(session_id, user_id, pace, status, checked_at) values (p_id, auth.uid(), s.paces[1], 'going', now())
  on conflict (session_id, user_id) do update set checked_at = coalesce(nx_signups.checked_at, now()), status = 'going';
  return s.code;
end $$;

create or replace function public.nx_checkin(p_id uuid, p_code text)
returns void language plpgsql security definer set search_path = public as $$
declare s nx_sessions;
begin
  select * into s from nx_sessions where id = p_id;
  if s.id is null or s.status <> 'open' then raise exception 'Esta sesión no está activa'; end if;
  if not exists (select 1 from nx_signups where session_id = p_id and user_id = auth.uid()) then raise exception 'Apúntate primero a la sesión'; end if;
  if now() < s.starts_at - interval '1 hour' then raise exception 'Aún es pronto: el código vale desde una hora antes'; end if;
  if now() > s.starts_at + make_interval(mins => s.duration_min) + interval '2 hours' then raise exception 'La sesión ya terminó'; end if;
  if trim(coalesce(p_code, '')) <> s.code then raise exception 'El código no es correcto'; end if;
  update nx_signups set checked_at = coalesce(checked_at, now()), status = 'going' where session_id = p_id and user_id = auth.uid();
end $$;

-- ---------- patrocinador: el sitio de después ----------
create or replace function public.nx_perk(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s nx_sessions; g nx_signups; v nx_sponsors; k nx_perks; c text; n int := 0;
begin
  select * into s from nx_sessions where id = p_id;
  if s.sponsor_id is null then return null; end if;
  select * into g from nx_signups where session_id = p_id and user_id = auth.uid();
  if g.user_id is null or g.checked_at is null then return null; end if;
  select * into v from nx_sponsors where id = s.sponsor_id and active;
  if v.id is null then return null; end if;
  select * into k from nx_perks where session_id = p_id and user_id = auth.uid();
  if k.code is null then
    loop
      c := 'N-' || lpad((floor(random() * 100000))::int::text, 5, '0');
      begin
        insert into nx_perks(session_id, user_id, sponsor_id, code) values (p_id, auth.uid(), v.id, c) returning * into k; exit;
      exception when unique_violation then n := n + 1; if n > 20 then raise exception 'No hemos podido crear tu código'; end if;
      end;
    end loop;
  end if;
  return jsonb_build_object('code', k.code, 'redeemed_at', k.redeemed_at, 'name', v.name, 'address', v.address, 'offer', v.offer, 'discount', v.discount,
                            'expires_at', s.starts_at + make_interval(mins => s.duration_min) + interval '12 hours');
end $$;

create or replace function public.nx_save_sponsor(p_id uuid, p_club uuid, p_name text, p_address text, p_offer text, p_discount int, p_owner_email text, p_active boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare o uuid; sid uuid;
begin
  perform nx_need_owner(p_club);
  if nullif(trim(coalesce(p_owner_email, '')), '') is not null then
    select id into o from auth.users where lower(email) = lower(trim(p_owner_email));
    if o is null then raise exception 'Esa persona aún no tiene cuenta en Nexo. Pídele que se registre primero'; end if;
  end if;
  if p_id is null then
    if (select count(*) from nx_sponsors where club_id = p_club) >= 10 then raise exception 'Como mucho 10 patrocinadores por club'; end if;
    insert into nx_sponsors(club_id, name, address, offer, discount, owner, active)
    values (p_club, trim(p_name), coalesce(trim(p_address), ''), coalesce(trim(p_offer), ''), p_discount, o, coalesce(p_active, true)) returning id into sid;
  else
    update nx_sponsors set name = trim(p_name), address = coalesce(trim(p_address), ''), offer = coalesce(trim(p_offer), ''), discount = p_discount,
      owner = o, active = coalesce(p_active, true) where id = p_id and club_id = p_club returning id into sid;
    if sid is null then raise exception 'Ese patrocinador no es de tu club'; end if;
  end if;
  return sid;
end $$;

-- panel del patrocinador (el bar o la tienda)
create or replace function public.nx_my_sponsors()
returns jsonb language plpgsql security definer set search_path = public as $$
declare m0 timestamptz := date_trunc('month', now());
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'club', c.name, 'offer', p.offer, 'discount', p.discount,
      'month_codes', (select count(*) from nx_perks where sponsor_id = p.id and redeemed_at >= m0),
      'month_runners', (select count(distinct user_id) from nx_perks where sponsor_id = p.id and redeemed_at >= m0),
      'month_arrivals', (select count(*) from nx_signups g join nx_sessions s on s.id = g.session_id where s.sponsor_id = p.id and g.checked_at >= m0),
      'last_month_codes', (select count(*) from nx_perks where sponsor_id = p.id and redeemed_at >= m0 - interval '1 month' and redeemed_at < m0),
      'coming', coalesce((select jsonb_agg(jsonb_build_object('title', s.title, 'starts_at', s.starts_at,
            'going', (select count(*) from nx_signups where session_id = s.id and status = 'going')) order by s.starts_at)
          from nx_sessions s where s.sponsor_id = p.id and s.status = 'open' and s.starts_at > now() - interval '3 hours' and s.starts_at < now() + interval '7 days'), '[]'::jsonb))
      order by p.name)
    from nx_sponsors p join nx_clubs c on c.id = p.club_id where p.owner = auth.uid() and p.active), '[]'::jsonb);
end $$;

create or replace function public.nx_redeem(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare k nx_perks; v nx_sponsors; s nx_sessions;
begin
  select * into k from nx_perks where code = upper(trim(p_code)) for update;
  if k.code is null then raise exception 'Este código no existe'; end if;
  select * into v from nx_sponsors where id = k.sponsor_id;
  if v.owner is distinct from auth.uid() then raise exception 'Este código no es de tu local'; end if;
  if k.redeemed_at is not null then raise exception 'Este código ya se usó el % a las %', to_char(k.redeemed_at at time zone 'Europe/Madrid', 'DD/MM'), to_char(k.redeemed_at at time zone 'Europe/Madrid', 'HH24:MI'); end if;
  select * into s from nx_sessions where id = k.session_id;
  if now() > s.starts_at + make_interval(mins => s.duration_min) + interval '12 hours' then raise exception 'Este código ha caducado'; end if;
  update nx_perks set redeemed_at = now() where code = k.code;
  return jsonb_build_object('name', (select name from nx_profiles where id = k.user_id), 'session', s.title, 'discount', v.discount, 'offer', v.offer);
end $$;

-- ---------- panel del club ----------
create or replace function public.nx_club_stats(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare w0 timestamptz;
begin
  if coalesce(nx_role(p_id), 'member') = 'member' then raise exception 'Solo quien gestiona el club o marca ritmo puede ver el panel'; end if;
  perform nx_settle();
  w0 := date_trunc('week', now()) - interval '7 weeks';
  return (with arr as (
      select g.user_id, g.checked_at from nx_signups g join nx_sessions s on s.id = g.session_id
      where s.club_id = p_id and s.status = 'open' and g.checked_at is not null),
    firsts as (select user_id, min(checked_at) f from arr group by user_id),
    weeks as (select generate_series(w0, date_trunc('week', now()), interval '7 days') w)
    select jsonb_build_object(
      'members', (select count(*) from nx_members where club_id = p_id),
      'weeks', (select jsonb_agg(jsonb_build_object('week', w,
          'arrivals', (select count(*) from arr where checked_at >= w and checked_at < w + interval '7 days'),
          'runners', (select count(distinct user_id) from arr where checked_at >= w and checked_at < w + interval '7 days'),
          'new', (select count(*) from firsts where f >= w and f < w + interval '7 days')) order by w) from weeks),
      'new_8w', (select count(*) from firsts where f >= w0 and f < now() - interval '7 days'),
      'new_back', (select count(*) from firsts fi where fi.f >= w0 and fi.f < now() - interval '7 days'
                    and (select count(*) from arr a where a.user_id = fi.user_id) >= 2),
      'no_show_8w', (select count(*) from nx_strikes k join nx_sessions s on s.id = k.session_id where s.club_id = p_id and s.starts_at >= w0),
      'arrivals_8w', (select count(*) from arr where checked_at >= w0),
      'codes_month', (select count(*) from nx_perks k join nx_sponsors p on p.id = k.sponsor_id where p.club_id = p_id and k.redeemed_at >= date_trunc('month', now())),
      'people', coalesce((select jsonb_agg(x order by (x->>'role' = 'owner') desc, (x->>'role' = 'pacer') desc, (x->>'runs')::int desc, x->>'name') from (
          select jsonb_build_object('id', m.user_id, 'name', pr.name, 'role', m.role, 'reliability', nx_reliability(m.user_id),
            'runs', (select count(*) from arr where user_id = m.user_id),
            'last', (select max(checked_at) from arr where user_id = m.user_id)) x
          from nx_members m join nx_profiles pr on pr.id = m.user_id where m.club_id = p_id) y), '[]'::jsonb)));
end $$;

-- ---------- permisos ----------
do $$ declare f text; begin
  foreach f in array array[
    'nx_reliability(uuid)', 'nx_role(uuid)', 'nx_need_profile()', 'nx_need_owner(uuid)', 'nx_settle()', 'nx_fill(uuid)', 'nx_schedule(uuid)',
    'nx_session_json(nx_sessions)', 'nx_promote(uuid, text)',
    'nx_me()', 'nx_save_profile(text, text, text)', 'nx_delete_me()', 'nx_home()', 'nx_clubs(text)', 'nx_club(uuid)',
    'nx_create_club(text, text, text, text, text, text)', 'nx_update_club(uuid, text, text, text, text, text)',
    'nx_join_club(uuid)', 'nx_leave_club(uuid)', 'nx_set_role(uuid, uuid, text)',
    'nx_save_series(uuid, uuid, text, int, text, int, numeric, text, text[], int, uuid, boolean)',
    'nx_create_session(uuid, text, timestamptz, int, numeric, text, text[], int, uuid, text)', 'nx_cancel_session(uuid)',
    'nx_session(uuid)', 'nx_signup(uuid, text)', 'nx_unsignup(uuid)', 'nx_session_code(uuid)', 'nx_checkin(uuid, text)',
    'nx_perk(uuid)', 'nx_save_sponsor(uuid, uuid, text, text, text, int, text, boolean)', 'nx_my_sponsors()', 'nx_redeem(text)',
    'nx_club_stats(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  -- solo las que usa la app quedan abiertas a quien ha iniciado sesión
  foreach f in array array[
    'nx_me()', 'nx_save_profile(text, text, text)', 'nx_delete_me()', 'nx_home()', 'nx_clubs(text)', 'nx_club(uuid)',
    'nx_create_club(text, text, text, text, text, text)', 'nx_update_club(uuid, text, text, text, text, text)',
    'nx_join_club(uuid)', 'nx_leave_club(uuid)', 'nx_set_role(uuid, uuid, text)',
    'nx_save_series(uuid, uuid, text, int, text, int, numeric, text, text[], int, uuid, boolean)',
    'nx_create_session(uuid, text, timestamptz, int, numeric, text, text[], int, uuid, text)', 'nx_cancel_session(uuid)',
    'nx_session(uuid)', 'nx_signup(uuid, text)', 'nx_unsignup(uuid)', 'nx_session_code(uuid)', 'nx_checkin(uuid, text)',
    'nx_perk(uuid)', 'nx_save_sponsor(uuid, uuid, text, text, text, int, text, boolean)', 'nx_my_sponsors()', 'nx_redeem(text)',
    'nx_club_stats(uuid)'] loop
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
