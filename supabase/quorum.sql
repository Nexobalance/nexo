-- =============================================================
--  QUÓRUM · base de datos (desde cero)
--  Planes de deporte con gente que viene.
--  · Perfiles, planes y asistentes
--  · Llegada con código QR y fiabilidad visible
--  · Sitio de después con código de descuento y panel del local
--  · Plan sorpresa semanal
--  Todo funciona con funciones (RPC): las tablas no se leen directamente.
--  Se puede ejecutar varias veces sin romper nada.
-- =============================================================

create extension if not exists pgcrypto;

-- ---------- tablas ----------
create table if not exists public.q_profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 40),
  city text not null check (char_length(trim(city)) between 2 and 60),
  zone text not null default '' check (char_length(zone) <= 60),
  sports text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.q_admins (user_id uuid primary key references auth.users on delete cascade);

create table if not exists public.q_venues (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 60),
  city text not null,
  address text not null default '' check (char_length(address) <= 120),
  offer text not null default '' check (char_length(offer) <= 80),
  discount int not null default 15 check (discount between 5 and 50),
  owner uuid references auth.users on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.q_plans (
  id uuid primary key default gen_random_uuid(),
  host uuid not null references auth.users on delete cascade,
  sport text not null check (char_length(sport) between 2 and 40),
  starts_at timestamptz not null,
  duration_min int not null default 60 check (duration_min between 15 and 600),
  place text not null check (char_length(place) between 2 and 120),
  city text not null,
  slots int not null check (slots between 2 and 40),
  level smallint check (level between 0 and 2),
  note text not null default '' check (char_length(note) <= 300),
  venue_id uuid references public.q_venues on delete set null,
  status text not null default 'open' check (status in ('open', 'cancelled')),
  surprise boolean not null default false,
  code text not null default lpad((floor(random() * 1000000))::int::text, 6, '0'),
  settled boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists q_plans_city_time on public.q_plans (lower(city), starts_at);

create table if not exists public.q_people (
  plan_id uuid not null references public.q_plans on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  joined_at timestamptz not null default now(),
  checked_at timestamptz,
  primary key (plan_id, user_id)
);
create index if not exists q_people_user on public.q_people (user_id);

-- fallos: no presentarse, o borrarse / cancelar con menos de 24 h
create table if not exists public.q_strikes (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  plan_id uuid references public.q_plans on delete set null,
  kind text not null check (kind in ('no_show', 'late_leave', 'late_cancel')),
  at timestamptz not null default now(),
  unique (user_id, plan_id, kind)
);

create table if not exists public.q_perks (
  plan_id uuid not null references public.q_plans on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  venue_id uuid not null references public.q_venues on delete cascade,
  code text not null,
  created_at timestamptz not null default now(),
  redeemed_at timestamptz,
  primary key (plan_id, user_id),
  unique (venue_id, code)
);

create table if not exists public.q_surprises (
  plan_id uuid primary key references public.q_plans on delete cascade,
  zone text not null,
  intensity int not null check (intensity between 1 and 5),
  hours numeric not null default 2,
  price_max int,
  hint text not null default '',
  reveal_at timestamptz not null,
  min_reliability int not null default 85,
  title text not null,
  real_sport text not null,
  real_place text not null,
  real_note text not null default '',
  revealed boolean not null default false
);

do $$ declare t text; begin
  foreach t in array array['q_profiles','q_admins','q_venues','q_plans','q_people','q_strikes','q_perks','q_surprises'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ---------- utilidades ----------
create or replace function public.q_is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from q_admins where user_id = auth.uid());
$$;

create or replace function public.q_reliability(p_user uuid)
returns int language sql stable security definer set search_path = public as $$
  select case when a + f = 0 then null else round(a * 100.0 / (a + f))::int end
  from (select (select count(*) from q_people pp join q_plans p on p.id = pp.plan_id where pp.user_id = p_user and pp.checked_at is not null and p.status = 'open') a,
               (select count(*) from q_strikes where user_id = p_user) f) x;
$$;

create or replace function public.q_need_profile()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Inicia sesión para continuar'; end if;
  if not exists (select 1 from q_profiles where id = auth.uid()) then raise exception 'Completa tu perfil primero'; end if;
end $$;

-- cierra los planes terminados: quien no registró su llegada cuenta como ausencia,
-- siempre que alguien sí la registrara (si nadie lo hizo, no se penaliza a nadie)
create or replace function public.q_settle()
returns void language plpgsql security definer set search_path = public as $$
declare p q_plans;
begin
  for p in select * from q_plans where not settled and status = 'open' and starts_at + make_interval(mins => duration_min) + interval '3 hours' < now() for update skip locked loop
    if exists (select 1 from q_people where plan_id = p.id and checked_at is not null) then
      insert into q_strikes(user_id, plan_id, kind)
      select user_id, p.id, 'no_show' from q_people where plan_id = p.id and checked_at is null
      on conflict do nothing;
    end if;
    update q_plans set settled = true where id = p.id;
  end loop;
end $$;

-- ---------- perfil ----------
create or replace function public.q_me()
returns jsonb language plpgsql security definer set search_path = public as $$
declare me q_profiles; wk timestamptz; streak int := 0;
begin
  if auth.uid() is null then return null; end if;
  perform q_settle();
  select * into me from q_profiles where id = auth.uid();
  if me.id is null then return null; end if;
  wk := date_trunc('week', now());
  if not exists (select 1 from q_people pp join q_plans p on p.id = pp.plan_id where pp.user_id = me.id and pp.checked_at >= wk) then wk := wk - interval '7 days'; end if;
  while exists (select 1 from q_people pp where pp.user_id = me.id and pp.checked_at >= wk and pp.checked_at < wk + interval '7 days') loop
    streak := streak + 1; wk := wk - interval '7 days';
  end loop;
  return jsonb_build_object('id', me.id, 'name', me.name, 'city', me.city, 'zone', me.zone, 'sports', to_jsonb(me.sports),
    'reliability', q_reliability(me.id),
    'attended', (select count(*) from q_people pp join q_plans p on p.id = pp.plan_id where pp.user_id = me.id and pp.checked_at is not null and p.status = 'open'),
    'strikes', (select count(*) from q_strikes where user_id = me.id),
    'streak', streak,
    'people', (select count(distinct o.user_id) from q_people mine join q_people o on o.plan_id = mine.plan_id and o.user_id <> mine.user_id
               where mine.user_id = me.id and mine.checked_at is not null and o.checked_at is not null),
    'is_admin', q_is_admin(),
    'venues', (select count(*) from q_venues where owner = me.id and active));
end $$;

create or replace function public.q_save_profile(p_name text, p_city text, p_zone text, p_sports text[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Inicia sesión para continuar'; end if;
  if coalesce(array_length(p_sports, 1), 0) = 0 then raise exception 'Elige al menos un deporte'; end if;
  insert into q_profiles(id, name, city, zone, sports) values (auth.uid(), trim(p_name), trim(p_city), coalesce(trim(p_zone), ''), p_sports[1:12])
  on conflict (id) do update set name = excluded.name, city = excluded.city, zone = excluded.zone, sports = excluded.sports;
end $$;

-- borra tu cuenta y todo lo tuyo
create or replace function public.q_delete_me()
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'Inicia sesión para continuar'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ---------- planes ----------
create or replace function public.q_plan_json(p q_plans)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', p.id, 'host', p.host, 'host_name', (select name from q_profiles where id = p.host),
    'sport', p.sport, 'starts_at', p.starts_at, 'duration_min', p.duration_min, 'place', p.place, 'city', p.city,
    'slots', p.slots, 'level', p.level, 'note', p.note, 'status', p.status, 'surprise', p.surprise,
    'people', (select count(*) from q_people where plan_id = p.id),
    'mine', exists (select 1 from q_people where plan_id = p.id and user_id = auth.uid()),
    'hosting', p.host = auth.uid(),
    'checked', exists (select 1 from q_people where plan_id = p.id and user_id = auth.uid() and checked_at is not null),
    'venue', (select jsonb_build_object('id', v.id, 'name', v.name, 'address', v.address, 'offer', v.offer, 'discount', v.discount) from q_venues v where v.id = p.venue_id));
$$;

create or replace function public.q_list_plans()
returns jsonb language plpgsql security definer set search_path = public as $$
declare c text;
begin
  perform q_settle();
  select city into c from q_profiles where id = auth.uid();
  return coalesce((select jsonb_agg(q_plan_json(p) order by p.starts_at) from q_plans p
    where (p.status = 'open' and not p.surprise and lower(trim(p.city)) = lower(trim(coalesce(c, ''))) and p.starts_at + make_interval(mins => p.duration_min) > now())
       or (exists (select 1 from q_people where plan_id = p.id and user_id = auth.uid()) and p.starts_at > now() - interval '2 days'
           and (not p.surprise or exists (select 1 from q_surprises s where s.plan_id = p.id and s.revealed)))), '[]'::jsonb);
end $$;

create or replace function public.q_get_plan(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p q_plans;
begin
  select * into p from q_plans where id = p_id;
  if p.id is null then return null; end if;
  if p.surprise and not exists (select 1 from q_surprises where plan_id = p_id and revealed) then return null; end if;
  return q_plan_json(p) || jsonb_build_object('attendees', coalesce((select jsonb_agg(jsonb_build_object(
      'id', pp.user_id, 'name', pr.name, 'reliability', q_reliability(pp.user_id), 'checked', pp.checked_at is not null, 'host', pp.user_id = p.host)
      order by pp.user_id = p.host desc, pp.joined_at)
    from q_people pp join q_profiles pr on pr.id = pp.user_id where pp.plan_id = p_id), '[]'::jsonb));
end $$;

create or replace function public.q_create_plan(p_sport text, p_starts_at timestamptz, p_duration int, p_place text, p_city text,
                                               p_slots int, p_level int, p_note text, p_venue uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  perform q_need_profile();
  if p_starts_at < now() + interval '15 minutes' or p_starts_at > now() + interval '60 days' then
    raise exception 'Elige una fecha entre dentro de 15 minutos y los próximos 60 días';
  end if;
  if (select count(*) from q_plans where host = auth.uid() and status = 'open' and starts_at > now()) >= 5 then
    raise exception 'Puedes tener como mucho 5 planes abiertos a la vez';
  end if;
  if p_venue is not null and not exists (select 1 from q_venues where id = p_venue and active) then raise exception 'Ese local ya no está disponible'; end if;
  insert into q_plans(host, sport, starts_at, duration_min, place, city, slots, level, note, venue_id)
  values (auth.uid(), trim(p_sport), p_starts_at, coalesce(p_duration, 60), trim(p_place), trim(p_city), p_slots, p_level, coalesce(trim(p_note), ''), p_venue)
  returning id into pid;
  insert into q_people(plan_id, user_id) values (pid, auth.uid());
  return pid;
end $$;

create or replace function public.q_join(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare p q_plans; s q_surprises; r int;
begin
  perform q_need_profile();
  select * into p from q_plans where id = p_id for update;
  if p.id is null or p.status <> 'open' or p.starts_at <= now() then raise exception 'Este plan ya no admite gente'; end if;
  if exists (select 1 from q_people where plan_id = p_id and user_id = auth.uid()) then return; end if;
  if (select count(*) from q_people where plan_id = p_id) >= p.slots then raise exception 'El plan está completo'; end if;
  select * into s from q_surprises where plan_id = p_id;
  if s.plan_id is not null then
    r := q_reliability(auth.uid());
    if r is not null and r < s.min_reliability then
      raise exception 'El plan sorpresa pide una fiabilidad del % %% o más. La tuya es del % %%.', s.min_reliability, r;
    end if;
  end if;
  insert into q_people(plan_id, user_id) values (p_id, auth.uid());
end $$;

-- devuelve true si cuenta como fallo (menos de 24 h)
create or replace function public.q_leave(p_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare p q_plans; late boolean;
begin
  select * into p from q_plans where id = p_id;
  if p.id is null then raise exception 'Este plan ya no existe'; end if;
  if p.host = auth.uid() then raise exception 'Organizas este plan: si no puedes, cancélalo'; end if;
  if p.starts_at <= now() then raise exception 'El plan ya ha empezado'; end if;
  late := p.starts_at - now() < interval '24 hours';
  delete from q_people where plan_id = p_id and user_id = auth.uid();
  if not found then return false; end if;
  if late then insert into q_strikes(user_id, plan_id, kind) values (auth.uid(), p_id, 'late_leave') on conflict do nothing; end if;
  return late;
end $$;

create or replace function public.q_cancel(p_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare p q_plans; late boolean;
begin
  select * into p from q_plans where id = p_id for update;
  if p.id is null or p.host <> auth.uid() then raise exception 'Solo quien organiza puede cancelar el plan'; end if;
  if p.status <> 'open' then return false; end if;
  late := p.starts_at - now() < interval '24 hours' and (select count(*) from q_people where plan_id = p_id) > 1;
  update q_plans set status = 'cancelled' where id = p_id;
  if late then insert into q_strikes(user_id, plan_id, kind) values (auth.uid(), p_id, 'late_cancel') on conflict do nothing; end if;
  return late;
end $$;

-- ---------- llegada con QR ----------
-- quien organiza ve el código (y queda registrada su llegada)
create or replace function public.q_host_code(p_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare p q_plans;
begin
  select * into p from q_plans where id = p_id;
  if p.id is null or p.host <> auth.uid() then raise exception 'Solo quien organiza puede mostrar el código'; end if;
  if p.status <> 'open' then raise exception 'El plan está cancelado'; end if;
  if now() < p.starts_at - interval '1 hour' then raise exception 'El código se activa una hora antes del plan'; end if;
  if now() > p.starts_at + make_interval(mins => p.duration_min) + interval '2 hours' then raise exception 'El plan ya terminó'; end if;
  update q_people set checked_at = coalesce(checked_at, now()) where plan_id = p_id and user_id = auth.uid();
  return p.code;
end $$;

create or replace function public.q_checkin(p_id uuid, p_code text)
returns void language plpgsql security definer set search_path = public as $$
declare p q_plans;
begin
  select * into p from q_plans where id = p_id;
  if p.id is null or p.status <> 'open' then raise exception 'Este plan no está activo'; end if;
  if not exists (select 1 from q_people where plan_id = p_id and user_id = auth.uid()) then raise exception 'No estás apuntado a este plan'; end if;
  if now() < p.starts_at - interval '1 hour' then raise exception 'Aún es pronto: el código vale desde una hora antes'; end if;
  if now() > p.starts_at + make_interval(mins => p.duration_min) + interval '2 hours' then raise exception 'El plan ya terminó'; end if;
  if trim(coalesce(p_code, '')) <> p.code then raise exception 'El código no es correcto'; end if;
  update q_people set checked_at = coalesce(checked_at, now()) where plan_id = p_id and user_id = auth.uid();
end $$;

-- ---------- sitio de después ----------
create or replace function public.q_list_venues(p_city text)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'address', address, 'offer', offer, 'discount', discount) order by name), '[]'::jsonb)
  from q_venues where active and lower(trim(city)) = lower(trim(coalesce(p_city, '')));
$$;

create or replace function public.q_perk(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p q_plans; m q_people; v q_venues; k q_perks; c text; n int := 0;
begin
  select * into p from q_plans where id = p_id;
  if p.venue_id is null then return null; end if;
  select * into m from q_people where plan_id = p_id and user_id = auth.uid();
  if m.user_id is null or m.checked_at is null then return null; end if;
  select * into v from q_venues where id = p.venue_id;
  select * into k from q_perks where plan_id = p_id and user_id = auth.uid();
  if k.code is null then
    loop
      c := 'Q-' || lpad((floor(random() * 100000))::int::text, 5, '0');
      begin
        insert into q_perks(plan_id, user_id, venue_id, code) values (p_id, auth.uid(), v.id, c) returning * into k; exit;
      exception when unique_violation then n := n + 1; if n > 20 then raise exception 'No hemos podido crear tu código'; end if;
      end;
    end loop;
  end if;
  return jsonb_build_object('code', k.code, 'redeemed_at', k.redeemed_at, 'name', v.name, 'address', v.address, 'offer', v.offer, 'discount', v.discount,
                            'expires_at', p.starts_at + make_interval(mins => p.duration_min) + interval '12 hours');
end $$;

create or replace function public.q_my_venues()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name, 'address', v.address, 'offer', v.offer, 'discount', v.discount,
    'coming', coalesce((select jsonb_agg(jsonb_build_object('sport', p.sport, 'starts_at', p.starts_at, 'people', (select count(*) from q_people where plan_id = p.id)) order by p.starts_at)
                        from q_plans p where p.venue_id = v.id and p.status = 'open' and p.starts_at between now() - interval '6 hours' and now() + interval '7 days'), '[]'::jsonb),
    'month_codes', (select count(*) from q_perks where venue_id = v.id and redeemed_at >= date_trunc('month', now())),
    'month_groups', (select count(distinct plan_id) from q_perks where venue_id = v.id and redeemed_at >= date_trunc('month', now())))
    order by v.name), '[]'::jsonb)
  from q_venues v where v.owner = auth.uid() and v.active;
$$;

create or replace function public.q_redeem(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare k q_perks; v q_venues; p q_plans;
begin
  select pk.* into k from q_perks pk join q_venues vv on vv.id = pk.venue_id
  where vv.owner = auth.uid() and upper(trim(pk.code)) = upper(trim(p_code)) for update of pk;
  if k.code is null then raise exception 'Este código no es de tu local'; end if;
  if k.redeemed_at is not null then raise exception 'Este código ya se usó a las %', to_char(k.redeemed_at at time zone 'Europe/Madrid', 'HH24:MI'); end if;
  select * into p from q_plans where id = k.plan_id;
  if now() > p.starts_at + make_interval(mins => p.duration_min) + interval '12 hours' then raise exception 'Este código ha caducado'; end if;
  update q_perks set redeemed_at = now() where plan_id = k.plan_id and user_id = k.user_id;
  select * into v from q_venues where id = k.venue_id;
  return jsonb_build_object('name', (select name from q_profiles where id = k.user_id), 'sport', p.sport, 'discount', v.discount, 'offer', v.offer);
end $$;

-- ---------- plan sorpresa ----------
create or replace function public.q_surprise()
returns jsonb language plpgsql security definer set search_path = public as $$
declare s q_surprises; p q_plans; c text; v q_venues;
begin
  select city into c from q_profiles where id = auth.uid();
  select su.* into s from q_surprises su join q_plans pl on pl.id = su.plan_id
  where pl.status = 'open' and lower(trim(pl.city)) = lower(trim(coalesce(c, ''))) and pl.starts_at > now() - interval '3 hours'
  order by pl.starts_at limit 1;
  if s.plan_id is null then return null; end if;
  if not s.revealed and now() >= s.reveal_at then
    update q_surprises set revealed = true where plan_id = s.plan_id; s.revealed := true;
    update q_plans set sport = s.real_sport, place = s.real_place, note = s.real_note where id = s.plan_id;
  end if;
  select * into p from q_plans where id = s.plan_id;
  select * into v from q_venues where id = p.venue_id;
  return jsonb_build_object('id', p.id, 'starts_at', p.starts_at, 'slots', p.slots,
    'people', (select count(*) from q_people where plan_id = p.id),
    'mine', exists (select 1 from q_people where plan_id = p.id and user_id = auth.uid()),
    'zone', s.zone, 'intensity', s.intensity, 'hours', s.hours, 'price_max', s.price_max, 'hint', s.hint,
    'reveal_at', s.reveal_at, 'min_reliability', s.min_reliability, 'my_reliability', q_reliability(auth.uid()), 'revealed', s.revealed,
    'title', case when s.revealed then s.title end, 'sport', case when s.revealed then s.real_sport end,
    'place', case when s.revealed then s.real_place end, 'note', case when s.revealed then s.real_note end,
    'venue', case when s.revealed and v.id is not null then v.name end);
end $$;

-- ---------- administración ----------
create or replace function public.q_admin_venues()
returns jsonb language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not q_is_admin() then raise exception 'No tienes permiso'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name, 'city', v.city, 'address', v.address, 'offer', v.offer,
    'discount', v.discount, 'active', v.active, 'owner_email', u.email) order by v.city, v.name)
    from q_venues v left join auth.users u on u.id = v.owner), '[]'::jsonb);
end $$;

create or replace function public.q_admin_save_venue(p_id uuid, p_name text, p_city text, p_address text, p_offer text, p_discount int, p_owner_email text, p_active boolean)
returns uuid language plpgsql security definer set search_path = public, auth as $$
declare own uuid; vid uuid;
begin
  if not q_is_admin() then raise exception 'No tienes permiso'; end if;
  if coalesce(trim(p_owner_email), '') <> '' then
    select id into own from auth.users where lower(email) = lower(trim(p_owner_email));
    if own is null then raise exception 'No hay ninguna cuenta con ese correo. Pide al local que se registre primero'; end if;
  end if;
  if p_id is null then
    insert into q_venues(name, city, address, offer, discount, owner, active)
    values (trim(p_name), trim(p_city), coalesce(trim(p_address), ''), coalesce(trim(p_offer), ''), p_discount, own, coalesce(p_active, true)) returning id into vid;
  else
    update q_venues set name = trim(p_name), city = trim(p_city), address = coalesce(trim(p_address), ''), offer = coalesce(trim(p_offer), ''),
      discount = p_discount, owner = own, active = coalesce(p_active, true) where id = p_id returning id into vid;
  end if;
  return vid;
end $$;

create or replace function public.q_admin_create_surprise(p_city text, p_starts_at timestamptz, p_slots int, p_zone text, p_intensity int, p_hours numeric,
  p_price_max int, p_hint text, p_reveal_at timestamptz, p_title text, p_sport text, p_place text, p_note text, p_venue uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  if not q_is_admin() then raise exception 'No tienes permiso'; end if;
  if p_starts_at < now() + interval '1 hour' then raise exception 'El plan tiene que ser en el futuro'; end if;
  if p_reveal_at >= p_starts_at then raise exception 'Se tiene que desvelar antes de que empiece'; end if;
  insert into q_plans(host, sport, starts_at, duration_min, place, city, slots, note, venue_id, surprise)
  values (auth.uid(), 'Plan sorpresa', p_starts_at, greatest(15, least(600, round(coalesce(p_hours, 2) * 60)::int)), 'Se desvela antes del plan', trim(p_city), p_slots, '', p_venue, true)
  returning id into pid;
  insert into q_people(plan_id, user_id) values (pid, auth.uid());
  insert into q_surprises(plan_id, zone, intensity, hours, price_max, hint, reveal_at, title, real_sport, real_place, real_note)
  values (pid, trim(p_zone), p_intensity, coalesce(p_hours, 2), p_price_max, coalesce(trim(p_hint), ''), p_reveal_at, trim(p_title), trim(p_sport), trim(p_place), coalesce(trim(p_note), ''));
  return pid;
end $$;

-- ---------- permisos ----------
do $$ declare f text; begin
  foreach f in array array[
    'q_is_admin()', 'q_reliability(uuid)', 'q_need_profile()', 'q_settle()', 'q_me()', 'q_save_profile(text, text, text, text[])', 'q_delete_me()',
    'q_plan_json(q_plans)', 'q_list_plans()', 'q_get_plan(uuid)', 'q_create_plan(text, timestamptz, int, text, text, int, int, text, uuid)',
    'q_join(uuid)', 'q_leave(uuid)', 'q_cancel(uuid)', 'q_host_code(uuid)', 'q_checkin(uuid, text)',
    'q_list_venues(text)', 'q_perk(uuid)', 'q_my_venues()', 'q_redeem(text)', 'q_surprise()',
    'q_admin_venues()', 'q_admin_save_venue(uuid, text, text, text, text, int, text, boolean)',
    'q_admin_create_surprise(text, timestamptz, int, text, int, numeric, int, text, timestamptz, text, text, text, text, uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
  end loop;
  foreach f in array array[
    'q_me()', 'q_save_profile(text, text, text, text[])', 'q_delete_me()', 'q_list_plans()', 'q_get_plan(uuid)',
    'q_create_plan(text, timestamptz, int, text, text, int, int, text, uuid)', 'q_join(uuid)', 'q_leave(uuid)', 'q_cancel(uuid)',
    'q_host_code(uuid)', 'q_checkin(uuid, text)', 'q_list_venues(text)', 'q_perk(uuid)', 'q_my_venues()', 'q_redeem(text)', 'q_surprise()',
    'q_admin_venues()', 'q_admin_save_venue(uuid, text, text, text, text, int, text, boolean)',
    'q_admin_create_surprise(text, timestamptz, int, text, int, numeric, int, text, timestamptz, text, text, text, text, uuid)'] loop
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- =============================================================
--  Para hacerte administradora, ejecuta (cambiando el correo):
--  insert into public.q_admins(user_id)
--  select id from auth.users where email = 'tu-correo@ejemplo.com'
--  on conflict do nothing;
-- =============================================================
