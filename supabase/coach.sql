-- =============================================================
--  NEXO · Coach suplente
--  Un box publica una clase que se ha quedado sin coach y Nexo avisa a
--  coaches verificados de su ciudad. El primero que acepta se la queda,
--  ficha con el QR del box al llegar y el box le valora.
--  Todo se hace con funciones (las tablas no se pueden leer directamente).
--  Se puede ejecutar varias veces sin problema.
-- =============================================================

create table if not exists public.boxes (
  id         uuid primary key default gen_random_uuid(),
  owner      uuid not null unique references public.profiles(id) on delete cascade,
  name       text not null check (char_length(name) between 2 and 60),
  city       text not null check (char_length(city) between 1 and 60),
  zone       text not null default '' check (char_length(zone) <= 60),
  address    text not null default '' check (char_length(address) <= 120),
  status     text not null default 'pending' check (status in ('pending', 'ok', 'rejected')),
  created_at timestamptz not null default now()
);

create table if not exists public.coaches (
  user_id     uuid primary key references public.profiles(id) on delete cascade,
  disciplines text[] not null check (cardinality(disciplines) between 1 and 12),
  certs       text not null check (char_length(certs) between 2 and 300),
  has_l1      boolean not null default false,
  available   boolean not null default true,
  status      text not null default 'pending' check (status in ('pending', 'ok', 'rejected')),
  created_at  timestamptz not null default now()
);

create table if not exists public.cover_requests (
  id          uuid primary key default gen_random_uuid(),
  box_id      uuid not null references public.boxes(id) on delete cascade,
  discipline  text not null check (char_length(discipline) between 2 and 30),
  starts_at   timestamptz not null,
  minutes     int not null default 60 check (minutes between 30 and 180),
  group_size  int not null default 10 check (group_size between 1 and 60),
  level       text not null default 'Mixto' check (level in ('Iniciación', 'Mixto', 'Avanzado')),
  need_l1     boolean not null default false,
  pay_eur     numeric(6,2) not null check (pay_eur between 5 and 300),
  notes       text not null default '' check (char_length(notes) <= 300),
  code        text not null default substr(md5(random()::text || clock_timestamp()::text), 1, 10),
  status      text not null default 'open' check (status in ('open', 'filled', 'done', 'cancelled')),
  coach_id    uuid references public.profiles(id) on delete set null,
  accepted_at timestamptz,
  checkin_at  timestamptz,
  done_at     timestamptz,
  rating      int check (rating between 1 and 5),
  tags        text[] not null default '{}',
  created_at  timestamptz not null default now()
);
alter table public.cover_requests add column if not exists reopened int not null default 0;   -- veces que volvió a buscar coach
create index if not exists cover_requests_open on public.cover_requests (status, starts_at);
create index if not exists cover_requests_coach on public.cover_requests (coach_id);
create index if not exists cover_requests_box on public.cover_requests (box_id, starts_at desc);

-- coaches de confianza de cada box (reciben el aviso los primeros)
create table if not exists public.cover_bench (
  box_id     uuid not null references public.boxes(id) on delete cascade,
  coach_id   uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (box_id, coach_id)
);

-- veces que un coach falló: se borró a última hora o no apareció
create table if not exists public.cover_drops (
  request_id uuid not null references public.cover_requests(id) on delete cascade,
  coach_id   uuid not null references public.profiles(id) on delete cascade,
  kind       text not null check (kind in ('withdraw', 'noshow')),
  created_at timestamptz not null default now(),
  primary key (request_id, coach_id)
);

alter table public.boxes enable row level security;
alter table public.coaches enable row level security;
alter table public.cover_requests enable row level security;
alter table public.cover_bench enable row level security;
alter table public.cover_drops enable row level security;
-- sin políticas: solo se accede con las funciones de abajo

-- ---------- ficha pública de un coach (la ve el box) ----------
create or replace function public.coach_card(p uuid)
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', pr.id, 'name', pr.name, 'photo_path', pr.photo_path, 'city', pr.city, 'zone', pr.zone,
    'verified', coalesce(pr.verified, false), 'certs', c.certs, 'has_l1', coalesce(c.has_l1, false), 'disciplines', c.disciplines,
    'done',   (select count(*) from cover_requests r where r.coach_id = p and r.status = 'done'),
    'drops',  (select count(*) from cover_drops d where d.coach_id = p),
    'rating', (select round(avg(r.rating)::numeric, 1) from cover_requests r where r.coach_id = p and r.rating is not null),
    'benches', (select count(*) from cover_bench b where b.coach_id = p))
  from profiles pr left join coaches c on c.user_id = pr.id where pr.id = p
$$;

-- ---------- lo mío: mi box, mi ficha de coach y lo cobrado este mes ----------
create or replace function public.coach_me()
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'box',   (select to_jsonb(b) - 'owner' from boxes b where b.owner = auth.uid()),
    'coach', (select to_jsonb(c) from coaches c where c.user_id = auth.uid()),
    'card',  case when exists (select 1 from coaches c where c.user_id = auth.uid()) then coach_card(auth.uid()) end,
    'month', (select coalesce(sum(r.pay_eur), 0) from cover_requests r where r.coach_id = auth.uid() and r.status = 'done'
                and r.done_at >= date_trunc('month', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid'),
    'month_n', (select count(*) from cover_requests r where r.coach_id = auth.uid() and r.status = 'done'
                and r.done_at >= date_trunc('month', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid'))
$$;

-- ---------- alta y cambios ----------
create or replace function public.box_save(p_name text, p_address text)
returns void
language plpgsql security definer set search_path = public as $$
declare pr profiles;
begin
  select * into pr from profiles where id = auth.uid();
  if pr.id is null then raise exception 'Primero completa tu perfil'; end if;
  insert into boxes (owner, name, city, zone, address)
  values (pr.id, trim(p_name), pr.city, coalesce(pr.zone, ''), trim(coalesce(p_address, '')))
  on conflict (owner) do update set
    name = excluded.name, address = excluded.address, city = excluded.city, zone = excluded.zone,
    status = case when boxes.status = 'ok' and boxes.name = excluded.name and boxes.city = excluded.city then 'ok' else 'pending' end;
end $$;

create or replace function public.coach_save(p_disc text[], p_certs text, p_l1 boolean)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid()) then raise exception 'Primero completa tu perfil'; end if;
  if exists (select 1 from unnest(p_disc) d where char_length(d) not between 2 and 30) then raise exception 'Disciplina no válida'; end if;
  insert into coaches (user_id, disciplines, certs, has_l1)
  values (auth.uid(), p_disc, trim(p_certs), coalesce(p_l1, false))
  on conflict (user_id) do update set
    disciplines = excluded.disciplines, certs = excluded.certs, has_l1 = excluded.has_l1,
    status = case when coaches.status = 'ok' and coaches.certs = excluded.certs and (coaches.has_l1 or not excluded.has_l1) then 'ok' else 'pending' end;
end $$;

create or replace function public.coach_available(p_on boolean)
returns void
language sql security definer set search_path = public as $$
  update coaches set available = coalesce(p_on, false) where user_id = auth.uid()
$$;

-- ---------- el box publica una clase ----------
create or replace function public.cover_create(p_disc text, p_at timestamptz, p_min int, p_size int, p_level text,
  p_l1 boolean, p_pay numeric, p_notes text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare b boxes; nid uuid;
begin
  select * into b from boxes where owner = auth.uid();
  if b.id is null then raise exception 'Primero da de alta tu box'; end if;
  if b.status <> 'ok' then raise exception 'Tu box aún no está verificado'; end if;
  if p_at < now() + interval '10 minutes' or p_at > now() + interval '14 days' then
    raise exception 'Elige una hora entre los próximos 10 minutos y 14 días'; end if;
  if (select count(*) from cover_requests where box_id = b.id and status = 'open') >= 10 then
    raise exception 'Tienes 10 clases buscando coach. Espera a que se cubra alguna.'; end if;
  insert into cover_requests (box_id, discipline, starts_at, minutes, group_size, level, need_l1, pay_eur, notes)
  values (b.id, trim(p_disc), p_at, p_min, p_size, p_level, coalesce(p_l1, false), p_pay, trim(coalesce(p_notes, '')))
  returning id into nid;
  return nid;
end $$;

-- coaches que reciben el aviso de una clase (verificados, disponibles, misma ciudad, la disciplina y el título que pide)
create or replace function public.cover_eligible(p_req uuid)
returns table (user_id uuid, bench boolean)
language sql stable security definer set search_path = public as $$
  select c.user_id, exists (select 1 from cover_bench x where x.box_id = b.id and x.coach_id = c.user_id)
  from cover_requests r join boxes b on b.id = r.box_id
  join coaches c on c.status = 'ok' and c.available and r.discipline = any (c.disciplines) and (not r.need_l1 or c.has_l1)
  join profiles pr on pr.id = c.user_id and lower(trim(pr.city)) = lower(trim(b.city))
  where r.id = p_req and c.user_id <> b.owner
    and not exists (select 1 from cover_drops d where d.request_id = r.id and d.coach_id = c.user_id)
$$;

-- las clases de mi box
create or replace function public.cover_box_list()
returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x->>'starts_at' desc), '[]'::jsonb) from (
    select (to_jsonb(r) - 'code') || jsonb_build_object(
      'coach', case when r.coach_id is not null then coach_card(r.coach_id) end,
      'notified', (select count(*) from cover_eligible(r.id)),
      'bench', exists (select 1 from cover_bench x where x.box_id = r.box_id and x.coach_id = r.coach_id)) x
    from cover_requests r join boxes b on b.id = r.box_id
    where b.owner = auth.uid() and (r.status in ('open', 'filled') or r.starts_at > now() - interval '30 days')
    order by r.starts_at desc limit 60) s
$$;

create or replace function public.cover_cancel(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  update cover_requests r set status = 'cancelled' from boxes b
  where r.id = p_id and b.id = r.box_id and b.owner = auth.uid() and r.status in ('open', 'filled') and r.checkin_at is null;
  if not found then raise exception 'Esta clase ya no se puede cancelar'; end if;
end $$;

-- ---------- el coach ----------
-- clases que puedo cubrir ahora
create or replace function public.cover_offers()
returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x->>'starts_at'), '[]'::jsonb) from (
    select (to_jsonb(r) - 'code' - 'coach_id' - 'rating' - 'tags') || jsonb_build_object(
      'box_name', b.name, 'box_zone', b.zone, 'box_address', b.address, 'box_city', b.city, 'bench', e.bench) x
    from cover_requests r join boxes b on b.id = r.box_id and b.status = 'ok'
    cross join lateral cover_eligible(r.id) e
    where r.status = 'open' and r.starts_at > now() and e.user_id = auth.uid()
    limit 40) s
$$;

create or replace function public.cover_accept(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare r cover_requests;
begin
  if not exists (select 1 from cover_eligible(p_id) e where e.user_id = auth.uid()) then
    raise exception 'Esta clase no está disponible para ti'; end if;
  select * into r from cover_requests where id = p_id;
  if r.status <> 'open' or r.starts_at <= now() then raise exception 'YA_CUBIERTA'; end if;
  if exists (select 1 from cover_requests o where o.id <> r.id and o.coach_id = auth.uid() and o.status = 'filled'
      and tstzrange(o.starts_at, o.starts_at + make_interval(mins => o.minutes)) && tstzrange(r.starts_at, r.starts_at + make_interval(mins => r.minutes))) then
    raise exception 'Ya tienes otra clase a esa hora'; end if;
  update cover_requests set status = 'filled', coach_id = auth.uid(), accepted_at = now()
  where id = p_id and status = 'open' and starts_at > now();
  if not found then raise exception 'YA_CUBIERTA'; end if;
end $$;

-- mis clases aceptadas y hechas
create or replace function public.cover_mine()
returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x->>'starts_at' desc), '[]'::jsonb) from (
    select (to_jsonb(r) - 'code') || jsonb_build_object('box_name', b.name, 'box_zone', b.zone, 'box_address', b.address, 'box_city', b.city) x
    from cover_requests r join boxes b on b.id = r.box_id
    where r.coach_id = auth.uid() and (r.status = 'filled' or r.starts_at > now() - interval '60 days')
    order by r.starts_at desc limit 60) s
$$;

-- me borro: la clase vuelve a buscar coach. Si falta menos de un día, cuenta como fallo.
create or replace function public.cover_withdraw(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare r cover_requests;
begin
  select * into r from cover_requests where id = p_id and coach_id = auth.uid() and status = 'filled' and checkin_at is null;
  if r.id is null then raise exception 'No puedes dejar esta clase'; end if;
  if r.starts_at - now() < interval '24 hours' then
    insert into cover_drops (request_id, coach_id, kind) values (r.id, auth.uid(), 'withdraw') on conflict do nothing; end if;
  if r.starts_at > now() + interval '10 minutes' then
    update cover_requests set status = 'open', coach_id = null, accepted_at = null, reopened = reopened + 1 where id = r.id;
  else
    update cover_requests set status = 'cancelled' where id = r.id;
  end if;
end $$;

-- el box enseña este código en un QR al llegar el coach
create or replace function public.cover_code(p_id uuid)
returns text
language plpgsql security definer set search_path = public as $$
declare r cover_requests;
begin
  select r2.* into r from cover_requests r2 join boxes b on b.id = r2.box_id where r2.id = p_id and b.owner = auth.uid();
  if r.id is null then raise exception 'no permitido'; end if;
  if r.status <> 'filled' then raise exception 'La clase no tiene coach'; end if;
  if now() < r.starts_at - interval '3 hours' then raise exception 'El QR se activa 3 horas antes de la clase'; end if;
  if now() > r.starts_at + make_interval(mins => r.minutes) then raise exception 'La clase ya ha terminado'; end if;
  return r.code;
end $$;

create or replace function public.cover_checkin(p_id uuid, p_code text)
returns text
language plpgsql security definer set search_path = public as $$
declare r cover_requests; bn text;
begin
  select * into r from cover_requests where id = p_id;
  if r.id is null or r.code <> p_code then raise exception 'Este QR no es válido'; end if;
  if r.coach_id is distinct from auth.uid() or r.status <> 'filled' then raise exception 'Esta clase no es tuya'; end if;
  if now() < r.starts_at - interval '2 hours' then raise exception 'Aún es pronto: el fichaje se abre 2 horas antes'; end if;
  if now() > r.starts_at + make_interval(mins => r.minutes) then raise exception 'La clase ya ha terminado'; end if;
  update cover_requests set checkin_at = coalesce(checkin_at, now()) where id = r.id;
  select name into bn from boxes where id = r.box_id;
  return bn;
end $$;

-- el box valora y cierra la clase
create or replace function public.cover_finish(p_id uuid, p_rating int, p_tags text[], p_bench boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare r cover_requests;
begin
  select r2.* into r from cover_requests r2 join boxes b on b.id = r2.box_id where r2.id = p_id and b.owner = auth.uid();
  if r.id is null then raise exception 'no permitido'; end if;
  if r.status <> 'filled' or r.checkin_at is null then raise exception 'El coach aún no ha fichado'; end if;
  if p_rating not between 1 and 5 or cardinality(coalesce(p_tags, '{}')) > 6 then raise exception 'Valoración no válida'; end if;
  update cover_requests set status = 'done', done_at = now(), rating = p_rating, tags = coalesce(p_tags, '{}') where id = r.id;
  if p_bench then insert into cover_bench (box_id, coach_id) values (r.box_id, r.coach_id) on conflict do nothing;
  else delete from cover_bench where box_id = r.box_id and coach_id = r.coach_id; end if;
end $$;

-- el coach no ha venido (15 minutos después de la hora)
create or replace function public.cover_noshow(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare r cover_requests;
begin
  select r2.* into r from cover_requests r2 join boxes b on b.id = r2.box_id where r2.id = p_id and b.owner = auth.uid();
  if r.id is null then raise exception 'no permitido'; end if;
  if r.status <> 'filled' or r.checkin_at is not null then raise exception 'No se puede marcar'; end if;
  if now() < r.starts_at + interval '15 minutes' then raise exception 'Espera 15 minutos desde la hora de la clase'; end if;
  insert into cover_drops (request_id, coach_id, kind) values (r.id, r.coach_id, 'noshow') on conflict do nothing;
  update cover_requests set status = 'cancelled' where id = r.id;
  delete from cover_bench where box_id = r.box_id and coach_id = r.coach_id;
end $$;

-- ---------- administración: verificar boxes y coaches ----------
create or replace function public.admin_coach_pending()
returns jsonb
language sql stable security definer set search_path = public as $$
  select case when not is_admin() then null else jsonb_build_object(
    'boxes', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name, 'city', b.city, 'zone', b.zone, 'address', b.address,
                'owner_name', p.name, 'owner_photo', p.photo_path) order by b.created_at), '[]'::jsonb)
              from boxes b join profiles p on p.id = b.owner where b.status = 'pending'),
    'coaches', (select coalesce(jsonb_agg(jsonb_build_object('id', c.user_id, 'name', p.name, 'photo_path', p.photo_path, 'city', p.city,
                'certs', c.certs, 'has_l1', c.has_l1, 'disciplines', c.disciplines) order by c.created_at), '[]'::jsonb)
              from coaches c join profiles p on p.id = c.user_id where c.status = 'pending')) end
$$;

create or replace function public.admin_coach_review(p_kind text, p_id uuid, p_ok boolean)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'no permitido'; end if;
  if p_kind = 'box' then update boxes set status = case when p_ok then 'ok' else 'rejected' end where id = p_id;
  elsif p_kind = 'coach' then update coaches set status = case when p_ok then 'ok' else 'rejected' end where user_id = p_id;
  else raise exception 'no permitido'; end if;
end $$;

-- el numerito del panel cuenta también boxes y coaches por verificar
create or replace function public.admin_todo()
returns jsonb
language sql stable security definer set search_path = public as $$
  select case when not is_admin() then null else jsonb_build_object(
    'events', (select count(*) from events where status = 'pending'),
    'verif',  (select count(*) from verifications where status = 'pending'),
    'photos', (select count(distinct photo_id) from qphoto_reports),
    'coach',  (select count(*) from boxes where status = 'pending') + (select count(*) from coaches where status = 'pending')) end
$$;

-- ---------- avisos al móvil ----------
create or replace function public.notify_push_cover()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if TG_OP = 'INSERT' or OLD.status is distinct from NEW.status or (OLD.checkin_at is null and NEW.checkin_at is not null) then
    perform net.http_post(
      url := 'https://lxoxdzkyvtfygrxquben.supabase.co/functions/v1/nexo-push',
      body := jsonb_build_object('table', 'cover_requests', 'id', NEW.id),
      headers := '{"Content-Type": "application/json"}'::jsonb);
  end if;
  return NEW;
exception when others then return NEW;
end $$;
drop trigger if exists avisar_cover on public.cover_requests;
create trigger avisar_cover after insert or update of status, checkin_at on public.cover_requests
  for each row execute function public.notify_push_cover();

-- ---------- permisos ----------
revoke all on function public.coach_card(uuid), public.cover_eligible(uuid), public.notify_push_cover() from public, anon, authenticated;
revoke all on function public.coach_me(), public.box_save(text, text), public.coach_save(text[], text, boolean), public.coach_available(boolean),
  public.cover_create(text, timestamptz, int, int, text, boolean, numeric, text), public.cover_box_list(), public.cover_cancel(uuid),
  public.cover_offers(), public.cover_accept(uuid), public.cover_mine(), public.cover_withdraw(uuid), public.cover_code(uuid),
  public.cover_checkin(uuid, text), public.cover_finish(uuid, int, text[], boolean), public.cover_noshow(uuid),
  public.admin_coach_pending(), public.admin_coach_review(text, uuid, boolean), public.admin_todo() from public, anon;
grant execute on function public.coach_me(), public.box_save(text, text), public.coach_save(text[], text, boolean), public.coach_available(boolean),
  public.cover_create(text, timestamptz, int, int, text, boolean, numeric, text), public.cover_box_list(), public.cover_cancel(uuid),
  public.cover_offers(), public.cover_accept(uuid), public.cover_mine(), public.cover_withdraw(uuid), public.cover_code(uuid),
  public.cover_checkin(uuid, text), public.cover_finish(uuid, int, text[], boolean), public.cover_noshow(uuid),
  public.admin_coach_pending(), public.admin_coach_review(text, uuid, boolean), public.admin_todo() to authenticated;
grant execute on function public.cover_eligible(uuid) to service_role;
grant all on public.boxes, public.coaches, public.cover_requests, public.cover_bench, public.cover_drops to service_role;
