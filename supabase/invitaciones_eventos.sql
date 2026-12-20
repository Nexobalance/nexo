-- Nexo · Quedadas privadas, invitaciones con enlace (también sin cuenta) y eventos de la ciudad
-- Copia TODO en Supabase > SQL Editor > New query > Run. Se puede ejecutar varias veces.

alter table public.quedadas add column if not exists private boolean not null default false;
alter table public.quedadas add column if not exists invite_code text unique;
-- invitados sin cuenta (se apuntan con el enlace de invitación)
create table if not exists public.quedada_guests (
  id         uuid primary key default gen_random_uuid(),
  quedada_id uuid not null references public.quedadas(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 40),
  token      uuid not null unique default gen_random_uuid(),   -- solo lo tiene el móvil de quien se apuntó
  created_at timestamptz not null default now()
);
create index if not exists quedada_guests_q on public.quedada_guests(quedada_id);
alter table public.quedada_guests enable row level security;   -- sin políticas: solo a través de funciones
revoke all on public.quedada_guests from anon, authenticated;
create or replace function public.guest_count(p_q uuid)
returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from quedada_guests where quedada_id = p_q;
$$;
revoke all on function public.guest_count(uuid) from public, anon, authenticated;

-- Lista de quedadas próximas (sin las de gente bloqueada)
drop function if exists public.list_quedadas();
create or replace function public.list_quedadas()
returns table (id uuid, host uuid, host_name text, host_photo text, sport text, at_utc timestamptz, when_label text, place text, city text,
               slots int, level int, note text, status text, members int, mine boolean, hosting boolean,
               lat double precision, lon double precision, series_id uuid, fixed boolean, host_verified boolean, duration_min int, flash boolean, private boolean)
language sql stable security definer set search_path = public as $$
  select q.id, q.host, p.name, p.photo_path, q.sport, q.at_utc, q.when_label, q.place, q.city, q.slots, q.level, q.note, q.status,
         (select count(*)::int from quedada_members x where x.quedada_id = q.id) + public.guest_count(q.id),
         exists (select 1 from quedada_members x where x.quedada_id = q.id and x.user_id = auth.uid()),
         q.host = auth.uid(), q.lat, q.lon, q.series_id,
         q.series_id is not null and exists (select 1 from series_members sm where sm.series_id = q.series_id and sm.user_id = auth.uid()),
         coalesce(p.verified, false), q.duration_min, q.flash, q.private
  from quedadas q join profiles p on p.id = q.host
  where not is_blocked(q.host, auth.uid())
    and (not q.private or exists (select 1 from quedada_members x where x.quedada_id = q.id and x.user_id = auth.uid()))
    and ((q.status = 'open' and q.at_utc > now() - interval '3 hours')
         or (q.status <> 'cancelled' and q.at_utc > now() - interval '7 days'
             and exists (select 1 from quedada_members x where x.quedada_id = q.id and x.user_id = auth.uid())))
  order by q.at_utc
  limit 200;
$$;

revoke all on function public.list_quedadas() from public, anon;
grant execute on function public.list_quedadas() to authenticated;

create or replace function public.join_quedada(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare q quedadas;
begin
  select * into q from quedadas where id = p_id for update;
  if q.id is null or q.status <> 'open' or q.at_utc <= now() then raise exception 'Esta quedada ya no admite gente'; end if;
  if not exists (select 1 from profiles where id = auth.uid()) then raise exception 'Completa tu perfil primero'; end if;
  if is_blocked(q.host, auth.uid()) then raise exception 'No puedes apuntarte a esta quedada'; end if;
  if exists (select 1 from quedada_members where quedada_id = p_id and user_id = auth.uid()) then return; end if;
  if q.private then raise exception 'Esta quedada es privada: necesitas el enlace de invitación'; end if;
  if (select count(*) from quedada_members where quedada_id = p_id) + guest_count(p_id) >= q.slots then raise exception 'La quedada está completa'; end if;
  insert into quedada_members(quedada_id, user_id) values (p_id, auth.uid());
end $$;

revoke all on function public.join_quedada(uuid) from public, anon;
grant execute on function public.join_quedada(uuid) to authenticated;

drop policy if exists "ver quedadas" on public.quedadas;
create policy "ver quedadas" on public.quedadas for select to authenticated using ((status <> 'cancelled' and not private) or public.is_qmember(id));

create or replace function public.make_flash(p_q uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); q quedadas;
begin
  select * into q from quedadas where id = p_q for update;
  if q.id is null or q.host <> me then raise exception 'no permitido'; end if;
  if q.private then raise exception 'Una quedada privada no puede ser relámpago'; end if;
  if q.status <> 'open' or q.at_utc < now() or q.at_utc > now() + interval '3 hours' then raise exception 'RELAMPAGO_HORA'; end if;
  if q.flash then return; end if;
  if exists (select 1 from quedadas where host = me and flash and created_at > now() - interval '20 hours') then raise exception 'RELAMPAGO_LIMITE'; end if;
  update quedadas set flash = true where id = p_q;
  begin
    perform net.http_post(
      url := 'https://lxoxdzkyvtfygrxquben.supabase.co/functions/v1/nexo-push',
      body := jsonb_build_object('table', 'flash', 'id', p_q),
      headers := '{"Content-Type": "application/json"}'::jsonb);
  exception when others then null;   -- si los avisos fallan, la quedada sigue siendo relámpago
  end;
end $$;
revoke all on function public.make_flash(uuid) from public, anon;
grant execute on function public.make_flash(uuid) to authenticated;

-- =============================================================
--  QUEDADAS PRIVADAS E INVITACIONES CON ENLACE (también sin cuenta)
-- =============================================================
-- quien organiza la hace privada (solo entra quien tenga el enlace) o pública otra vez
create or replace function public.set_private(p_q uuid, p_private boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare q quedadas;
begin
  select * into q from quedadas where id = p_q;
  if q.id is null or q.host <> auth.uid() then raise exception 'no permitido'; end if;
  if p_private and q.flash then raise exception 'Una quedada relámpago no puede ser privada'; end if;
  update quedadas set private = p_private where id = p_q;
end $$;

-- código del enlace de invitación (lo puede pedir cualquiera que esté apuntado)
create or replace function public.quedada_invite(p_q uuid)
returns text
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not exists (select 1 from quedada_members where quedada_id = p_q and user_id = auth.uid()) then raise exception 'no permitido'; end if;
  select invite_code into c from quedadas where id = p_q;
  if c is null then
    loop
      c := substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 10);
      begin update quedadas set invite_code = c where id = p_q; exit;
      exception when unique_violation then null; end;
    end loop;
  end if;
  return c;
end $$;

-- lo que ve quien abre el enlace (aunque no tenga cuenta)
create or replace function public.invite_info(p_code text)
returns table (id uuid, sport text, at_utc timestamptz, when_label text, place text, city text, slots int, taken int,
               host_name text, host_photo text, status text, duration_min int, note text, people text[])
language sql stable security definer set search_path = public as $$
  select q.id, q.sport, q.at_utc, q.when_label, q.place, q.city, q.slots,
         (select count(*)::int from quedada_members m where m.quedada_id = q.id) + guest_count(q.id),
         p.name, p.photo_path, q.status, q.duration_min, q.note,
         array(select pr.name from quedada_members m join profiles pr on pr.id = m.user_id where m.quedada_id = q.id order by m.joined_at limit 12)
           || array(select g.name from quedada_guests g where g.quedada_id = q.id order by g.created_at limit 12)
  from quedadas q join profiles p on p.id = q.host
  where q.invite_code = p_code and length(p_code) >= 8;
$$;

-- apuntarse sin cuenta: solo con el nombre. Devuelve un código secreto que se guarda en el móvil
create or replace function public.guest_join(p_code text, p_name text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare q quedadas; t uuid;
begin
  select * into q from quedadas where invite_code = p_code and length(p_code) >= 8 for update;
  if q.id is null then raise exception 'Este enlace no es válido'; end if;
  if q.status <> 'open' or q.at_utc <= now() then raise exception 'Esta quedada ya no admite gente'; end if;
  if char_length(trim(coalesce(p_name, ''))) not between 1 and 40 then raise exception 'Escribe tu nombre'; end if;
  if guest_count(q.id) >= 20 then raise exception 'Ya hay muchas personas apuntadas sin cuenta'; end if;
  if (select count(*) from quedada_members where quedada_id = q.id) + guest_count(q.id) >= q.slots then raise exception 'La quedada está completa'; end if;
  insert into quedada_guests(quedada_id, name) values (q.id, trim(p_name)) returning token into t;
  return t;
end $$;

create or replace function public.guest_leave(p_token uuid)
returns void
language sql security definer set search_path = public as $$
  delete from quedada_guests where token = p_token;
$$;

-- con cuenta: entrar con el enlace (también en privadas). Si te habías apuntado sin cuenta, pasas a estar dentro con tu cuenta
create or replace function public.join_by_code(p_code text, p_token uuid default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare q quedadas;
begin
  select * into q from quedadas where invite_code = p_code and length(p_code) >= 8 for update;
  if q.id is null then raise exception 'Este enlace no es válido'; end if;
  if not exists (select 1 from profiles where id = auth.uid()) then raise exception 'Completa tu perfil primero'; end if;
  if exists (select 1 from quedada_members where quedada_id = q.id and user_id = auth.uid()) then
    delete from quedada_guests where token = p_token and quedada_id = q.id; return q.id;
  end if;
  if q.status <> 'open' or q.at_utc <= now() then raise exception 'Esta quedada ya no admite gente'; end if;
  if is_blocked(q.host, auth.uid()) then raise exception 'No puedes apuntarte a esta quedada'; end if;
  if p_token is not null and exists (select 1 from quedada_guests where token = p_token and quedada_id = q.id) then
    delete from quedada_guests where token = p_token;      -- su plaza de invitada pasa a ser de su cuenta
  elsif (select count(*) from quedada_members where quedada_id = q.id) + guest_count(q.id) >= q.slots then
    raise exception 'La quedada está completa';
  end if;
  insert into quedada_members(quedada_id, user_id) values (q.id, auth.uid());
  return q.id;
end $$;

-- invitados sin cuenta de una quedada (solo para quien está dentro)
create or replace function public.q_guests(p_q uuid)
returns table (id uuid, name text)
language sql stable security definer set search_path = public as $$
  select g.id, g.name from quedada_guests g
  where g.quedada_id = p_q and exists (select 1 from quedada_members m where m.quedada_id = p_q and m.user_id = auth.uid())
  order by g.created_at;
$$;

-- quien organiza puede quitar a un invitado
create or replace function public.remove_guest(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from quedada_guests g join quedadas q on q.id = g.quedada_id where g.id = p_id and q.host = auth.uid()) then raise exception 'no permitido'; end if;
  delete from quedada_guests where id = p_id;
end $$;

revoke all on function public.set_private(uuid, boolean), public.quedada_invite(uuid), public.invite_info(text), public.guest_join(text, text),
  public.guest_leave(uuid), public.join_by_code(text, uuid), public.q_guests(uuid), public.remove_guest(uuid) from public, anon;
grant execute on function public.set_private(uuid, boolean), public.quedada_invite(uuid), public.invite_info(text), public.guest_join(text, text),
  public.guest_leave(uuid), public.join_by_code(text, uuid), public.q_guests(uuid), public.remove_guest(uuid) to authenticated;
grant execute on function public.invite_info(text), public.guest_join(text, text), public.guest_leave(uuid) to anon;

-- =============================================================
--  EVENTOS DE LA CIUDAD (carreras, torneos, marchas…)
-- =============================================================
create table if not exists public.events (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (char_length(title) between 3 and 80),
  sport      text not null check (char_length(sport) between 1 and 40),
  city       text not null check (char_length(city) between 1 and 60),
  place      text not null check (char_length(place) between 1 and 80),
  at_utc     timestamptz not null,
  url        text check (url is null or (url ~ '^https?://' and char_length(url) <= 300)),
  note       text not null default '' check (char_length(note) <= 300),
  created_by uuid references auth.users(id) on delete set null,
  status     text not null default 'pending' check (status in ('pending', 'ok', 'rejected')),
  created_at timestamptz not null default now()
);
create index if not exists events_city_at on public.events (lower(city), at_utc) where status = 'ok';
create table if not exists public.event_going (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id  uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
alter table public.events enable row level security;        -- sin políticas: solo a través de funciones
alter table public.event_going enable row level security;
revoke all on public.events, public.event_going from anon, authenticated;

-- eventos próximos de una ciudad (y los que has propuesto tú aunque estén en revisión)
create or replace function public.list_events(p_city text)
returns table (id uuid, title text, sport text, city text, place text, at_utc timestamptz, url text, note text, status text,
               mine boolean, going int, i_go boolean, faces jsonb)
language sql stable security definer set search_path = public as $$
  select e.id, e.title, e.sport, e.city, e.place, e.at_utc, e.url, e.note, e.status, e.created_by = auth.uid(),
         (select count(*)::int from event_going g where g.event_id = e.id),
         exists (select 1 from event_going g where g.event_id = e.id and g.user_id = auth.uid()),
         coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'photo_path', p.photo_path))
                   from (select p.* from event_going g join profiles p on p.id = g.user_id
                         where g.event_id = e.id and p.id <> auth.uid() and not is_blocked(p.id, auth.uid())
                         order by g.created_at desc limit 4) p), '[]'::jsonb)
  from events e
  where e.at_utc > now() - interval '6 hours' and e.at_utc < now() + interval '180 days'
    and ((e.status = 'ok' and lower(trim(e.city)) = lower(trim(p_city))) or (e.created_by = auth.uid() and e.status = 'pending'))
  order by e.at_utc
  limit 100;
$$;

-- quién va a un evento (sin gente bloqueada)
create or replace function public.event_people(p_id uuid)
returns table (id uuid, name text, photo_path text, age int, verified boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.photo_path, p.age, coalesce(p.verified, false)
  from event_going g join profiles p on p.id = g.user_id
  where g.event_id = p_id and p.id <> auth.uid() and not is_blocked(p.id, auth.uid())
  order by g.created_at
  limit 200;
$$;

create or replace function public.set_going(p_id uuid, p_go boolean)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid()) then raise exception 'Completa tu perfil primero'; end if;
  if p_go then
    if not exists (select 1 from events where id = p_id and status = 'ok' and at_utc > now() - interval '6 hours') then raise exception 'Este evento ya no está disponible'; end if;
    insert into event_going(event_id, user_id) values (p_id, auth.uid()) on conflict do nothing;
  else
    delete from event_going where event_id = p_id and user_id = auth.uid();
  end if;
end $$;

-- cualquiera propone un evento; lo revisa el equipo de Nexo antes de que salga a todos
create or replace function public.propose_event(p_title text, p_sport text, p_city text, p_place text, p_at timestamptz, p_url text, p_note text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare nid uuid;
begin
  if not exists (select 1 from profiles where id = auth.uid()) then raise exception 'Completa tu perfil primero'; end if;
  if p_at < now() or p_at > now() + interval '180 days' then raise exception 'Elige una fecha en los próximos 6 meses'; end if;
  if not is_admin() and (select count(*) from events where created_by = auth.uid() and status = 'pending') >= 3 then
    raise exception 'Ya tienes 3 eventos en revisión. Espera a que los revisemos';
  end if;
  insert into events(title, sport, city, place, at_utc, url, note, created_by, status)
  values (trim(p_title), trim(p_sport), trim(p_city), trim(p_place), p_at, nullif(trim(coalesce(p_url, '')), ''), coalesce(trim(p_note), ''), auth.uid(),
          case when is_admin() then 'ok' else 'pending' end)
  returning id into nid;
  return nid;
end $$;

create or replace function public.admin_events()
returns table (id uuid, title text, sport text, city text, place text, at_utc timestamptz, url text, note text, by_name text)
language sql stable security definer set search_path = public as $$
  select e.id, e.title, e.sport, e.city, e.place, e.at_utc, e.url, e.note, p.name
  from events e left join profiles p on p.id = e.created_by
  where e.status = 'pending' and is_admin()
  order by e.created_at;
$$;

create or replace function public.admin_event_review(p_id uuid, p_ok boolean)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'no permitido'; end if;
  update events set status = case when p_ok then 'ok' else 'rejected' end where id = p_id;
end $$;

-- quien lo propuso puede borrarlo (y el equipo de Nexo, cualquiera)
create or replace function public.delete_event(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from events where id = p_id and (created_by = auth.uid() or is_admin())) then raise exception 'no permitido'; end if;
  delete from events where id = p_id;
end $$;

revoke all on function public.list_events(text), public.event_people(uuid), public.set_going(uuid, boolean),
  public.propose_event(text, text, text, text, timestamptz, text, text), public.admin_events(), public.admin_event_review(uuid, boolean),
  public.delete_event(uuid) from public, anon;
grant execute on function public.list_events(text), public.event_people(uuid), public.set_going(uuid, boolean),
  public.propose_event(text, text, text, text, timestamptz, text, text), public.admin_events(), public.admin_event_review(uuid, boolean),
  public.delete_event(uuid) to authenticated;

notify pgrst, 'reload schema';
