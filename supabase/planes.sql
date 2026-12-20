-- =============================================================
--  NEXO · PLANES CON GENTE QUE VIENE
--  · Fiabilidad visible (porcentaje de planes a los que fuiste)
--  · «Después del plan»: locales asociados con descuento, que se
--    desbloquea al fichar con el QR
--  · Panel del local para comprobar códigos
--  · Plan sorpresa semanal: te apuntas a ciegas, se desvela antes
--  Se puede ejecutar varias veces sin romper nada.
-- =============================================================

-- ---------- fiabilidad ----------
create or replace function public.reliability(p_user uuid)
returns int
language sql stable security definer set search_path = public as $$
  select case when d + f = 0 then null else round(d * 100.0 / (d + f))::int end
  from (select count(*) filter (where reason = 'quedada') d,
               count(*) filter (where reason in ('cancelacion', 'planton')) f
        from league_points where user_id = p_user) x;
$$;
revoke all on function public.reliability(uuid) from public, anon;
grant execute on function public.reliability(uuid) to authenticated;

-- ---------- locales ----------
create table if not exists public.venues (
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
alter table public.venues enable row level security;   -- sin políticas: solo con las funciones
revoke all on public.venues from anon, authenticated;

alter table public.quedadas add column if not exists after_venue uuid references public.venues on delete set null;

-- códigos de descuento: uno por persona y plan
create table if not exists public.perks (
  quedada_id uuid not null references public.quedadas on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  venue_id uuid not null references public.venues on delete cascade,
  code text not null,
  created_at timestamptz not null default now(),
  redeemed_at timestamptz,
  primary key (quedada_id, user_id),
  unique (venue_id, code)
);
alter table public.perks enable row level security;
revoke all on public.perks from anon, authenticated;

create or replace function public.list_venues(p_city text)
returns table (id uuid, name text, address text, offer text, discount int)
language sql stable security definer set search_path = public as $$
  select id, name, address, offer, discount from venues
  where active and lower(trim(city)) = lower(trim(p_city)) order by name;
$$;

-- qué local va después de cada plan (solo de los planes que puedes ver)
create or replace function public.plan_afters(p_ids uuid[])
returns table (id uuid, venue_id uuid, name text, address text, offer text, discount int)
language sql stable security definer set search_path = public as $$
  select q.id, v.id, v.name, v.address, v.offer, v.discount
  from quedadas q join venues v on v.id = q.after_venue
  where q.id = any(p_ids[1:300]) and ((q.status <> 'cancelled' and not q.private) or is_qmember(q.id));
$$;

-- quien organiza elige el local del «después» (o lo quita con null)
create or replace function public.set_after_venue(p_q uuid, p_venue uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from quedadas where id = p_q and host = auth.uid() and status = 'open') then
    raise exception 'Solo quien organiza puede elegir el sitio de después';
  end if;
  if p_venue is not null and not exists (select 1 from venues where id = p_venue and active) then
    raise exception 'Ese local ya no está disponible';
  end if;
  update quedadas set after_venue = p_venue where id = p_q;
end $$;

-- tu código: se desbloquea al fichar con el QR (o si el plan se confirmó y fuiste)
create or replace function public.my_perk(p_q uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare q quedadas; m quedada_members; v venues; p perks; c text; n int := 0;
begin
  select * into q from quedadas where id = p_q;
  if q.after_venue is null then return null; end if;
  select * into v from venues where id = q.after_venue;
  select * into m from quedada_members where quedada_id = p_q and user_id = auth.uid();
  if m.user_id is null then return null; end if;
  if m.checked_in is null and not (q.status = 'done' and not m.absent) then
    return jsonb_build_object('locked', true, 'name', v.name, 'discount', v.discount, 'offer', v.offer, 'address', v.address);
  end if;
  select * into p from perks where quedada_id = p_q and user_id = auth.uid();
  if p.code is null then
    loop
      c := 'NX-' || lpad((floor(random() * 100000))::int::text, 5, '0');
      begin
        insert into perks(quedada_id, user_id, venue_id, code) values (p_q, auth.uid(), v.id, c) returning * into p;
        exit;
      exception when unique_violation then
        n := n + 1; if n > 20 then raise exception 'No hemos podido crear tu código. Inténtalo otra vez'; end if;
      end;
    end loop;
  end if;
  return jsonb_build_object('locked', false, 'name', v.name, 'discount', v.discount, 'offer', v.offer, 'address', v.address,
                            'code', p.code, 'redeemed_at', p.redeemed_at, 'expires_at', q.at_utc + interval '18 hours',
                            'checked_at', coalesce(m.checked_in, q.at_utc));
end $$;

-- ---------- panel del local ----------
create or replace function public.my_venues()
returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', v.id, 'name', v.name, 'address', v.address, 'offer', v.offer, 'discount', v.discount,
    'today', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'sport', q.sport, 'when_label', q.when_label, 'at_utc', q.at_utc,
                         'people', (select count(*) from quedada_members where quedada_id = q.id)) order by q.at_utc)
                       from quedadas q where q.after_venue = v.id and q.status <> 'cancelled'
                         and q.at_utc between now() - interval '12 hours' and now() + interval '36 hours'), '[]'::jsonb),
    'month_codes', (select count(*) from perks where venue_id = v.id and redeemed_at >= date_trunc('month', now())),
    'month_groups', (select count(distinct quedada_id) from perks where venue_id = v.id and redeemed_at >= date_trunc('month', now()))
  ) order by v.name), '[]'::jsonb)
  from venues v where v.owner = auth.uid() and v.active;
$$;

create or replace function public.venue_redeem(p_code text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare p perks; v venues; q quedadas; nm text;
begin
  select pk.* into p from perks pk join venues vv on vv.id = pk.venue_id
  where vv.owner = auth.uid() and upper(trim(pk.code)) = upper(trim(p_code)) for update of pk;
  if p.code is null then raise exception 'Este código no es de tu local'; end if;
  if p.redeemed_at is not null then raise exception 'Este código ya se usó a las %', to_char(p.redeemed_at at time zone 'Europe/Madrid', 'HH24:MI'); end if;
  select * into q from quedadas where id = p.quedada_id;
  if now() > q.at_utc + interval '18 hours' then raise exception 'Este código ha caducado'; end if;
  update perks set redeemed_at = now() where quedada_id = p.quedada_id and user_id = p.user_id;
  select * into v from venues where id = p.venue_id;
  select name into nm from profiles where id = p.user_id;
  return jsonb_build_object('name', coalesce(nm, 'Cliente'), 'discount', v.discount, 'offer', v.offer, 'sport', q.sport, 'when_label', q.when_label);
end $$;

-- ---------- administración de locales ----------
create or replace function public.admin_venues()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'no permitido'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name, 'city', v.city, 'address', v.address, 'offer', v.offer,
           'discount', v.discount, 'active', v.active, 'owner_email', u.email) order by v.city, v.name)
         from venues v left join auth.users u on u.id = v.owner), '[]'::jsonb);
end $$;

create or replace function public.admin_save_venue(p_id uuid, p_name text, p_city text, p_address text, p_offer text, p_discount int,
                                                   p_owner_email text, p_active boolean default true)
returns uuid
language plpgsql security definer set search_path = public as $$
declare own uuid; vid uuid;
begin
  if not is_admin() then raise exception 'no permitido'; end if;
  if coalesce(trim(p_owner_email), '') <> '' then
    select id into own from auth.users where lower(email) = lower(trim(p_owner_email));
    if own is null then raise exception 'No hay ninguna cuenta con ese correo: pide al local que se registre primero'; end if;
  end if;
  if p_id is null then
    insert into venues(name, city, address, offer, discount, owner, active)
    values (trim(p_name), trim(p_city), coalesce(trim(p_address), ''), coalesce(trim(p_offer), ''), p_discount, own, coalesce(p_active, true))
    returning id into vid;
  else
    update venues set name = trim(p_name), city = trim(p_city), address = coalesce(trim(p_address), ''), offer = coalesce(trim(p_offer), ''),
                      discount = p_discount, owner = own, active = coalesce(p_active, true)
    where id = p_id returning id into vid;
  end if;
  return vid;
end $$;

-- ---------- plan sorpresa semanal ----------
create table if not exists public.surprises (
  quedada_id uuid primary key references public.quedadas on delete cascade,
  zone text not null,
  intensity int not null check (intensity between 1 and 5),
  hours numeric not null default 2,
  price_max int,
  hint text not null default '',
  reveal_at timestamptz not null,
  min_reliab int not null default 85,
  real_title text not null,
  real_sport text not null,
  real_place text not null,
  real_note text not null default '',
  revealed boolean not null default false
);
alter table public.surprises enable row level security;   -- sin políticas: el secreto no se puede leer
revoke all on public.surprises from anon, authenticated;

-- nadie con fiabilidad baja entra al plan sorpresa (sin historial, sí puede)
create or replace function public.surprise_gate()
returns trigger
language plpgsql security definer set search_path = public as $$
declare s surprises; r int;
begin
  select * into s from surprises where quedada_id = new.quedada_id;
  if s.quedada_id is null then return new; end if;
  if new.user_id = (select host from quedadas where id = new.quedada_id) then return new; end if;
  r := reliability(new.user_id);
  if r is not null and r < s.min_reliab then
    raise exception 'El plan sorpresa es para quien tiene una fiabilidad del % %% o más (la tuya es %)', s.min_reliab, r || ' %';
  end if;
  return new;
end $$;
drop trigger if exists surprise_gate on public.quedada_members;
create trigger surprise_gate before insert on public.quedada_members for each row execute function public.surprise_gate();

-- el plan sorpresa de tu ciudad (el próximo). Si ya toca, se desvela para todo el mundo.
create or replace function public.surprise_week()
returns jsonb
language plpgsql security definer set search_path = public as $$
declare s surprises; q quedadas; my_city text; v venues;
begin
  select p.city into my_city from profiles p where p.id = auth.uid();
  select su.* into s from surprises su join quedadas qq on qq.id = su.quedada_id
  where lower(trim(qq.city)) = lower(trim(coalesce(my_city, ''))) and qq.status = 'open' and qq.at_utc > now() - interval '3 hours'
  order by qq.at_utc limit 1;
  if s.quedada_id is null then return null; end if;
  if not s.revealed and now() >= s.reveal_at then
    update quedadas set sport = s.real_sport, place = s.real_place, note = s.real_note where id = s.quedada_id;
    update surprises set revealed = true where quedada_id = s.quedada_id;
    s.revealed := true;
  end if;
  select * into q from quedadas where id = s.quedada_id;
  select * into v from venues where id = q.after_venue;
  return jsonb_build_object('id', q.id, 'at_utc', q.at_utc, 'when_label', q.when_label, 'city', q.city, 'slots', q.slots,
    'members', (select count(*) from quedada_members where quedada_id = q.id),
    'mine', exists (select 1 from quedada_members where quedada_id = q.id and user_id = auth.uid()),
    'zone', s.zone, 'intensity', s.intensity, 'hours', s.hours, 'price_max', s.price_max, 'hint', s.hint,
    'reveal_at', s.reveal_at, 'min_reliab', s.min_reliab, 'revealed', s.revealed,
    'my_reliab', reliability(auth.uid()),
    'title', case when s.revealed then s.real_title end,
    'sport', case when s.revealed then s.real_sport end,
    'place', case when s.revealed then s.real_place end,
    'note', case when s.revealed then s.real_note end,
    'after', case when s.revealed and v.id is not null then v.name end);
end $$;

-- solo administración: crear el plan sorpresa de la semana
create or replace function public.admin_create_surprise(p_city text, p_at timestamptz, p_when text, p_slots int, p_zone text, p_intensity int,
                                                        p_hours numeric, p_price_max int, p_hint text, p_reveal_at timestamptz,
                                                        p_title text, p_sport text, p_place text, p_note text, p_venue uuid default null,
                                                        p_min_reliab int default 85)
returns uuid
language plpgsql security definer set search_path = public as $$
declare qid uuid;
begin
  if not is_admin() then raise exception 'no permitido'; end if;
  if p_at < now() + interval '1 hour' then raise exception 'El plan tiene que ser en el futuro'; end if;
  if p_reveal_at >= p_at then raise exception 'Se tiene que desvelar antes de que empiece'; end if;
  insert into quedadas(host, sport, at_utc, when_label, place, city, slots, level, note, after_venue, duration_min)
  values (auth.uid(), 'Plan sorpresa', p_at, p_when, 'Se desvela ' || es_label(p_reveal_at), trim(p_city), p_slots, null, '', p_venue,
          greatest(15, least(600, round(coalesce(p_hours, 2) * 60)::int)))
  returning id into qid;
  insert into quedada_members(quedada_id, user_id) values (qid, auth.uid());
  insert into surprises(quedada_id, zone, intensity, hours, price_max, hint, reveal_at, min_reliab, real_title, real_sport, real_place, real_note)
  values (qid, trim(p_zone), p_intensity, coalesce(p_hours, 2), p_price_max, coalesce(trim(p_hint), ''), p_reveal_at, coalesce(p_min_reliab, 85),
          trim(p_title), trim(p_sport), trim(p_place), coalesce(trim(p_note), ''));
  return qid;
end $$;

-- ---------- Nexo es gratis: las quedadas semanales ya no son de pago ----------
create or replace function public.create_quedada(p_sport text, p_at timestamptz, p_when text, p_place text, p_city text, p_slots int, p_level int, p_note text,
                                                 p_lat double precision default null, p_lon double precision default null, p_weekly boolean default false,
                                                 p_duration int default 60)
returns uuid
language plpgsql security definer set search_path = public as $$
declare qid uuid; first uuid; sid uuid; i int;
begin
  if not exists (select 1 from profiles where id = auth.uid()) then raise exception 'Completa tu perfil primero'; end if;
  if p_at < now() + interval '15 minutes' or p_at > now() + interval '60 days' then raise exception 'Elige una fecha entre los próximos 15 minutos y 60 días'; end if;
  if (select count(distinct coalesce(series_id, id)) from quedadas where host = auth.uid() and status = 'open' and at_utc > now()) >= 5 then
    raise exception 'Puedes tener como mucho 5 planes abiertos a la vez';
  end if;
  if (p_lat is null) <> (p_lon is null) then raise exception 'Ubicación no válida'; end if;
  if p_duration is not null and p_duration not between 15 and 600 then raise exception 'Duración no válida'; end if;
  if p_weekly then sid := gen_random_uuid(); insert into series_members(series_id, user_id) values (sid, auth.uid()); end if;
  for i in 0 .. case when p_weekly then 3 else 0 end loop
    insert into quedadas(host, sport, at_utc, when_label, place, city, slots, level, note, lat, lon, series_id, duration_min)
    values (auth.uid(), trim(p_sport), p_at + i * interval '7 days', case when i = 0 then p_when else es_label(p_at + i * interval '7 days') end,
            trim(p_place), trim(p_city), p_slots, p_level, coalesce(trim(p_note), ''), round(p_lat::numeric, 4), round(p_lon::numeric, 4), sid, p_duration)
    returning id into qid;
    insert into quedada_members(quedada_id, user_id) values (qid, auth.uid());
    if i = 0 then first := qid; end if;
  end loop;
  return first;
end $$;

revoke all on function public.list_venues(text), public.plan_afters(uuid[]), public.set_after_venue(uuid, uuid), public.my_perk(uuid),
  public.my_venues(), public.venue_redeem(text), public.admin_venues(), public.admin_save_venue(uuid, text, text, text, text, int, text, boolean),
  public.surprise_week(), public.admin_create_surprise(text, timestamptz, text, int, text, int, numeric, int, text, timestamptz, text, text, text, text, uuid, int),
  public.surprise_gate() from public, anon;
grant execute on function public.list_venues(text), public.plan_afters(uuid[]), public.set_after_venue(uuid, uuid), public.my_perk(uuid),
  public.my_venues(), public.venue_redeem(text), public.admin_venues(), public.admin_save_venue(uuid, text, text, text, text, int, text, boolean),
  public.surprise_week(), public.admin_create_surprise(text, timestamptz, text, int, text, int, numeric, int, text, timestamptz, text, text, text, text, uuid, int)
  to authenticated;
