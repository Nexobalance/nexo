-- Solo la parte de ÁLBUMES (ya incluida también en schema.sql).

-- =============================================================
--  ÁLBUMES POR DEPORTE (fotos de quedadas a las que fuiste de verdad)
--  Las fotos van al almacén "photos" (carpeta de cada uno).
--  Gratis: 10 fotos por deporte · Nexo Plus: 30.
-- =============================================================
create table if not exists public.qphotos (
  id         uuid primary key default gen_random_uuid(),
  quedada_id uuid not null references public.quedadas(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  sport      text not null,
  path       text not null check (char_length(path) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists qphotos_user_idx on public.qphotos(user_id, sport, created_at desc);
create index if not exists qphotos_q_idx on public.qphotos(quedada_id);
alter table public.qphotos enable row level security;            -- sin políticas: solo con las funciones de abajo
revoke all on public.qphotos from anon, authenticated;
create table if not exists public.qphoto_reports (
  photo_id   uuid not null references public.qphotos(id) on delete cascade,
  reporter   uuid not null references public.profiles(id) on delete cascade,
  reason     text not null default '' check (char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  primary key (photo_id, reporter)
);
alter table public.qphoto_reports enable row level security;
revoke all on public.qphoto_reports from anon, authenticated;

-- ¿fue de verdad? (escaneó el QR, o la quedada se cerró y no le marcaron ausente)
create or replace function public.went_to(p_q uuid, p_user uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from quedada_members m join quedadas q on q.id = m.quedada_id
                 where m.quedada_id = p_q and m.user_id = p_user
                   and (m.checked_in is not null or (q.status = 'done' and not m.absent)));
$$;

-- quedadas a las que fui (para elegir dónde subir la foto)
create or replace function public.my_attended()
returns table (id uuid, sport text, place text, at_utc timestamptz, photos int)
language sql stable security definer set search_path = public as $$
  select q.id, q.sport, q.place, q.at_utc, (select count(*)::int from qphotos f where f.quedada_id = q.id and f.user_id = auth.uid())
  from quedadas q
  where q.at_utc < now() + interval '6 hours' and q.at_utc > now() - interval '120 days' and public.went_to(q.id, auth.uid())
  order by q.at_utc desc limit 50;
$$;

create or replace function public.add_qphoto(p_q uuid, p_path text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare sp text; lim int; nid uuid;
begin
  select sport into sp from quedadas where id = p_q;
  if sp is null then raise exception 'Quedada no encontrada'; end if;
  if not public.went_to(p_q, auth.uid()) then raise exception 'Solo puedes subir fotos de quedadas a las que hayas ido'; end if;
  if split_part(p_path, '/', 1) <> auth.uid()::text then raise exception 'no permitido'; end if;
  lim := (case when public.is_plus(auth.uid()) then 30 else 10 end);
  if (select count(*) from qphotos where user_id = auth.uid() and sport = sp) >= lim then raise exception 'LIMITE_FOTOS'; end if;
  if (select count(*) from qphotos where user_id = auth.uid() and quedada_id = p_q) >= 5 then raise exception 'Máximo 5 fotos por quedada'; end if;
  insert into qphotos(quedada_id, user_id, sport, path) values (p_q, auth.uid(), sp, p_path) returning id into nid;
  return nid;
end $$;

-- fotos del álbum de una persona (o de una quedada)
create or replace function public.qphotos_of(p_user uuid default null, p_q uuid default null)
returns table (id uuid, quedada_id uuid, user_id uuid, name text, sport text, path text, created_at timestamptz,
               place text, at_utc timestamptz, mine boolean, can_remove boolean)
language sql stable security definer set search_path = public as $$
  select f.id, f.quedada_id, f.user_id, p.name, f.sport, f.path, f.created_at, q.place, q.at_utc,
         f.user_id = auth.uid(),
         f.user_id = auth.uid() or exists (select 1 from quedada_members m where m.quedada_id = f.quedada_id and m.user_id = auth.uid())
  from qphotos f join quedadas q on q.id = f.quedada_id join profiles p on p.id = f.user_id
  where (p_user is null or f.user_id = p_user) and (p_q is null or f.quedada_id = p_q)
    and (p_user is not null or p_q is not null)
    and not public.is_blocked(auth.uid(), f.user_id)
  order by f.created_at desc limit 200;
$$;

-- quitar una foto: quien la subió, cualquiera que estuviera en esa quedada (sale en ella) o administración
create or replace function public.del_qphoto(p_id uuid)
returns text
language plpgsql security definer set search_path = public as $$
declare f qphotos;
begin
  select * into f from qphotos where id = p_id;
  if f.id is null then return null; end if;
  if not (f.user_id = auth.uid() or public.is_admin()
          or exists (select 1 from quedada_members m where m.quedada_id = f.quedada_id and m.user_id = auth.uid())) then
    raise exception 'no permitido';
  end if;
  delete from qphotos where id = p_id;
  return case when f.user_id = auth.uid() then f.path else null end;   -- la app borra el archivo si es suyo
end $$;

create or replace function public.report_qphoto(p_id uuid, p_reason text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from qphotos where id = p_id) then raise exception 'Foto no encontrada'; end if;
  insert into qphoto_reports(photo_id, reporter, reason) values (p_id, auth.uid(), left(coalesce(p_reason, ''), 200))
  on conflict (photo_id, reporter) do update set reason = excluded.reason, created_at = now();
end $$;

create or replace function public.admin_qreports()
returns table (id uuid, path text, sport text, name text, reports int, reason text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'no permitido'; end if;
  return query
    select f.id, f.path, f.sport, p.name, count(r.*)::int, max(r.reason), max(r.created_at)
    from qphoto_reports r join qphotos f on f.id = r.photo_id join profiles p on p.id = f.user_id
    group by f.id, f.path, f.sport, p.name order by max(r.created_at);
end $$;
create or replace function public.admin_qreport_done(p_id uuid, p_remove boolean)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'no permitido'; end if;
  if p_remove then delete from qphotos where id = p_id; else delete from qphoto_reports where photo_id = p_id; end if;
end $$;

revoke all on function public.went_to(uuid, uuid), public.my_attended(), public.add_qphoto(uuid, text), public.qphotos_of(uuid, uuid),
  public.del_qphoto(uuid), public.report_qphoto(uuid, text), public.admin_qreports(), public.admin_qreport_done(uuid, boolean) from public, anon;
grant execute on function public.my_attended(), public.add_qphoto(uuid, text), public.qphotos_of(uuid, uuid),
  public.del_qphoto(uuid), public.report_qphoto(uuid, text), public.admin_qreports(), public.admin_qreport_done(uuid, boolean) to authenticated;

