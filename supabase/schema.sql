-- =============================================================
--  NEXO · base de datos (Supabase / PostgreSQL)
--  Pega TODO este archivo en Supabase → SQL Editor → Run.
--  Se puede ejecutar más de una vez sin romper nada.
-- =============================================================

-- ---------- 1. PERFILES ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 40),
  age         int  not null check (age between 18 and 99),
  city        text not null check (char_length(city) between 1 and 60),
  zone        text default '' check (char_length(zone) <= 60),
  bio         text default '' check (char_length(bio) <= 300),
  sports      jsonb not null default '{}'::jsonb,   -- {"Pádel":"Intermedio","Running":"10K"}
  level       int  not null default 1 check (level between 0 and 2), -- 0 iniciación · 1 intermedio · 2 avanzado
  schedules   text[] not null default '{}',
  photo_path  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Género (para el filtro «Mostrar»). Se añade así para proyectos que ya tenían la tabla.
alter table public.profiles add column if not exists gender text
  check (gender in ('Mujer', 'Hombre', 'No binario', 'Prefiero no decirlo'));

-- ---------- 2. LIKES / PASES ----------
create table if not exists public.swipes (
  swiper     uuid not null references public.profiles(id) on delete cascade,
  target     uuid not null references public.profiles(id) on delete cascade,
  liked      boolean not null,
  super      boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (swiper, target),
  check (swiper <> target)
);

-- ---------- 3. NEXOS (matches) ----------
create table if not exists public.matches (
  id         uuid primary key default gen_random_uuid(),
  user_a     uuid not null references public.profiles(id) on delete cascade,
  user_b     uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_a, user_b),
  check (user_a < user_b)
);

-- ---------- 4. MENSAJES Y PLANES ----------
create table if not exists public.messages (
  id         uuid primary key default gen_random_uuid(),
  match_id   uuid not null references public.matches(id) on delete cascade,
  sender     uuid not null references public.profiles(id) on delete cascade,
  body       text not null default '' check (char_length(body) <= 1000),
  plan       jsonb,          -- {"sport":"Pádel","when":"Este finde","status":"pending|accepted|declined"}
  created_at timestamptz not null default now()
);
create index if not exists messages_match_idx on public.messages(match_id, created_at);
-- fotos y audios del chat: {"type":"image|audio","path":"<nexo>/<archivo>","once":true,"opened":false,"dur":12}
alter table public.messages add column if not exists media jsonb;

-- ---------- 5. BLOQUEOS Y DENUNCIAS ----------
create table if not exists public.blocks (
  blocker    uuid not null references public.profiles(id) on delete cascade,
  blocked    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);
create table if not exists public.reports (
  id         uuid primary key default gen_random_uuid(),
  reporter   uuid not null references public.profiles(id) on delete cascade,
  reported   uuid not null references public.profiles(id) on delete cascade,
  reason     text not null check (char_length(reason) <= 500),
  created_at timestamptz not null default now()
);

-- =============================================================
--  PERMISOS BÁSICOS: solo usuarios con sesión (nunca anónimos)
-- =============================================================
grant usage on schema public to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select on public.swipes, public.matches to authenticated;
grant select, insert on public.messages, public.blocks to authenticated;
grant insert on public.reports to authenticated;

-- =============================================================
--  SEGURIDAD (Row Level Security): cada uno solo toca lo suyo
-- =============================================================
alter table public.profiles enable row level security;
alter table public.swipes   enable row level security;
alter table public.matches  enable row level security;
alter table public.messages enable row level security;
alter table public.blocks   enable row level security;
alter table public.reports  enable row level security;

-- Perfiles: los ven los usuarios con sesión; cada uno crea/edita el suyo
drop policy if exists "perfiles visibles" on public.profiles;
create policy "perfiles visibles" on public.profiles for select to authenticated using (true);
drop policy if exists "crear mi perfil" on public.profiles;
create policy "crear mi perfil" on public.profiles for insert to authenticated with check (id = auth.uid());
drop policy if exists "editar mi perfil" on public.profiles;
create policy "editar mi perfil" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Swipes: nadie ve quién le ha dado like (solo los propios); se escriben vía función swipe()
drop policy if exists "mis swipes" on public.swipes;
create policy "mis swipes" on public.swipes for select to authenticated using (swiper = auth.uid());

-- Matches: solo los dos implicados
drop policy if exists "mis nexos" on public.matches;
create policy "mis nexos" on public.matches for select to authenticated using (auth.uid() in (user_a, user_b));

-- ¿Hay bloqueo entre dos personas (en cualquier sentido)?
create or replace function public.is_blocked(x uuid, y uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from blocks where (blocker = x and blocked = y) or (blocker = y and blocked = x));
$$;

-- Mensajes: solo los dos del nexo leen y escriben (y nunca si hay bloqueo)
drop policy if exists "leer mensajes" on public.messages;
create policy "leer mensajes" on public.messages for select to authenticated using (
  exists (select 1 from public.matches m where m.id = match_id and auth.uid() in (m.user_a, m.user_b)));
drop policy if exists "enviar mensajes" on public.messages;
create policy "enviar mensajes" on public.messages for insert to authenticated with check (
  sender = auth.uid()
  and (plan is null or (plan->>'status' = 'pending'
                        and (plan - 'sport' - 'when' - 'at' - 'at_utc' - 'place' - 'status') = '{}'::jsonb
                        and (plan->>'at_utc' is null or (plan->>'at_utc')::timestamptz > now() - interval '10 minutes')))
  and (media is null or (media->>'type' in ('image', 'audio')
                         and split_part(media->>'path', '/', 1) = match_id::text
                         and coalesce((media->>'opened')::boolean, false) = false))
  and exists (select 1 from public.matches m where m.id = match_id and auth.uid() in (m.user_a, m.user_b)
              and not public.is_blocked(m.user_a, m.user_b)));

-- Bloqueos y denuncias: cada uno ve/crea los suyos
drop policy if exists "mis bloqueos" on public.blocks;
create policy "mis bloqueos" on public.blocks for select to authenticated using (blocker = auth.uid());
drop policy if exists "bloquear" on public.blocks;
create policy "bloquear" on public.blocks for insert to authenticated with check (blocker = auth.uid());
drop policy if exists "denunciar" on public.reports;
create policy "denunciar" on public.reports for insert to authenticated with check (reporter = auth.uid());

-- =============================================================
--  FUNCIONES
-- =============================================================

-- Perfiles para descubrir: ni yo, ni ya vistos, ni bloqueados (en ningún sentido)
create or replace function public.discover()
returns setof public.profiles
language sql stable security definer set search_path = public as $$
  select p.* from profiles p
  where p.id <> auth.uid()
    and not exists (select 1 from swipes s where s.swiper = auth.uid() and s.target = p.id)
    and not exists (select 1 from blocks b where (b.blocker = auth.uid() and b.blocked = p.id)
                                             or (b.blocker = p.id and b.blocked = auth.uid()))
  order by p.updated_at desc
  limit 100;
$$;

-- Dar like / pasar. Si el like es mutuo crea el nexo y devuelve su id.
create or replace function public.swipe(p_target uuid, p_liked boolean, p_super boolean default false)
returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); mid uuid;
begin
  if me is null then raise exception 'sin sesión'; end if;
  insert into swipes(swiper, target, liked, super) values (me, p_target, p_liked, p_super)
  on conflict (swiper, target) do update set liked = excluded.liked, super = excluded.super, created_at = now();
  if p_liked and exists (select 1 from swipes where swiper = p_target and target = me and liked)
     and not exists (select 1 from blocks where (blocker = me and blocked = p_target) or (blocker = p_target and blocked = me)) then
    insert into matches(user_a, user_b) values (least(me, p_target), greatest(me, p_target))
    on conflict (user_a, user_b) do nothing;
    select id into mid from matches where user_a = least(me, p_target) and user_b = greatest(me, p_target);
  end if;
  return mid;
end $$;

-- Aceptar o rechazar un plan que te han propuesto
create or replace function public.respond_plan(p_message uuid, p_accept boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare msg messages; m matches;
begin
  select * into msg from messages where id = p_message;
  select * into m from matches where id = msg.match_id;
  if msg.id is null or auth.uid() not in (m.user_a, m.user_b) or msg.sender = auth.uid() or msg.plan is null
     or msg.plan->>'status' <> 'pending' then
    raise exception 'no permitido';
  end if;
  if p_accept and msg.plan->>'at_utc' is not null and (msg.plan->>'at_utc')::timestamptz < now() then
    raise exception 'Este plan ya ha pasado';
  end if;
  update messages set plan = jsonb_set(plan, '{status}', to_jsonb(case when p_accept then 'accepted' else 'declined' end))
  where id = p_message;
end $$;

-- Deshacer un nexo (desaparece para los dos, con sus mensajes)
create or replace function public.unmatch(p_match uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from matches where id = p_match and auth.uid() in (user_a, user_b);
end $$;

-- Desbloquear: quita el bloqueo y tu «sí/no» anterior, para que podáis volver a encontraros
create or replace function public.unblock(p_user uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from blocks where blocker = auth.uid() and blocked = p_user;
  delete from swipes where swiper = auth.uid() and target = p_user;
end $$;

-- Borrar mi cuenta y todos mis datos
create or replace function public.delete_my_account()
returns void
language plpgsql security definer set search_path = public, auth, storage as $$
begin
  -- las fotos se borran antes desde la app; si Supabase no deja borrarlas desde aquí, la cuenta se borra igual
  begin
    delete from storage.objects where bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text;
  exception when others then null;
  end;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.discover(), public.swipe(uuid,boolean,boolean), public.respond_plan(uuid,boolean),
  public.unmatch(uuid), public.delete_my_account(), public.is_blocked(uuid,uuid), public.unblock(uuid) from public, anon;
grant execute on function public.discover(), public.swipe(uuid,boolean,boolean), public.respond_plan(uuid,boolean),
  public.unmatch(uuid), public.delete_my_account(), public.is_blocked(uuid,uuid), public.unblock(uuid) to authenticated;

-- =============================================================
--  FOTOS (Storage): carpeta "photos", cada uno sube a su carpeta
-- =============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "ver mis fotos" on storage.objects;
create policy "ver mis fotos" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "subir mi foto" on storage.objects;
create policy "subir mi foto" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "cambiar mi foto" on storage.objects;
create policy "cambiar mi foto" on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "borrar mi foto" on storage.objects;
create policy "borrar mi foto" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- =============================================================
--  TIEMPO REAL: los mensajes y nexos llegan al momento
-- =============================================================
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.matches;
exception when duplicate_object then null; end $$;

-- =============================================================
--  REACCIONES A MENSAJES (👍 ❤️ 😂 😮 🔥 💪)
--  Una reacción por persona y mensaje; solo los dos del nexo.
-- =============================================================
create table if not exists public.reactions (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  emoji      text not null check (emoji in ('👍','❤️','😂','😮','🔥','💪')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
alter table public.reactions enable row level security;
grant select, insert, update, delete on public.reactions to authenticated;

-- ¿Soy uno de los dos del nexo de este mensaje (y sin bloqueos)?
create or replace function public.can_react(p_msg uuid, p_write boolean)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from messages g join matches m on m.id = g.match_id
                 where g.id = p_msg and auth.uid() in (m.user_a, m.user_b)
                   and (not p_write or not is_blocked(m.user_a, m.user_b)));
$$;
revoke all on function public.can_react(uuid, boolean) from public, anon;
grant execute on function public.can_react(uuid, boolean) to authenticated;

drop policy if exists "ver reacciones" on public.reactions;
create policy "ver reacciones" on public.reactions for select to authenticated using (public.can_react(message_id, false));
drop policy if exists "reaccionar" on public.reactions;
create policy "reaccionar" on public.reactions for insert to authenticated with check (user_id = auth.uid() and public.can_react(message_id, true));
drop policy if exists "cambiar reaccion" on public.reactions;
create policy "cambiar reaccion" on public.reactions for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.can_react(message_id, true));
drop policy if exists "quitar reaccion" on public.reactions;
create policy "quitar reaccion" on public.reactions for delete to authenticated using (user_id = auth.uid());

do $$ begin
  alter publication supabase_realtime add table public.reactions;
exception when duplicate_object then null; end $$;

-- =============================================================
--  FOTOS Y AUDIOS DEL CHAT (carpeta privada "chat")
--  Cada archivo va en la carpeta de su nexo: solo los dos lo ven.
--  Las fotos de "ver una vez" dejan de poder abrirse tras verlas.
-- =============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat', 'chat', false, 10485760, array['image/jpeg','image/png','image/webp','audio/webm','audio/mp4','audio/ogg','audio/mpeg','audio/aac'])
on conflict (id) do update set public = false, file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','audio/webm','audio/mp4','audio/ogg','audio/mpeg','audio/aac'];

-- ¿Es un archivo de un nexo mío? (p_write: además, sin bloqueos)
create or replace function public.chat_member(p_name text, p_write boolean)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from matches m where m.id::text = split_part(p_name, '/', 1)
                 and auth.uid() in (m.user_a, m.user_b)
                 and (not p_write or not is_blocked(m.user_a, m.user_b)));
$$;
-- ¿Es una foto de "ver una vez" que ya se ha abierto?
create or replace function public.chat_once_opened(p_name text)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from messages g where g.media->>'path' = p_name
                 and coalesce((g.media->>'once')::boolean, false) and coalesce((g.media->>'opened')::boolean, false));
$$;
-- Abrir una foto de "ver una vez" (solo quien la recibe, y solo una vez)
create or replace function public.open_once(p_message uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare msg messages; m matches;
begin
  select * into msg from messages where id = p_message;
  select * into m from matches where id = msg.match_id;
  if msg.id is null or auth.uid() not in (m.user_a, m.user_b) or msg.sender = auth.uid()
     or msg.media is null or not coalesce((msg.media->>'once')::boolean, false) then
    raise exception 'no permitido';
  end if;
  update messages set media = jsonb_set(media, '{opened}', 'true'::jsonb) where id = p_message;
end $$;
revoke all on function public.chat_member(text, boolean), public.chat_once_opened(text), public.open_once(uuid) from public, anon;
grant execute on function public.chat_member(text, boolean), public.chat_once_opened(text), public.open_once(uuid) to authenticated;

drop policy if exists "chat ver" on storage.objects;
create policy "chat ver" on storage.objects for select to authenticated
  using (bucket_id = 'chat' and public.chat_member(name, false) and not public.chat_once_opened(name));
drop policy if exists "chat subir" on storage.objects;
create policy "chat subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat' and public.chat_member(name, true));
drop policy if exists "chat borrar" on storage.objects;
create policy "chat borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'chat' and public.chat_member(name, false));

-- =============================================================
--  AVISOS AL MÓVIL (notificaciones push)
--  1) push_subs: los móviles/navegadores de cada persona que han
--     activado los avisos (cada uno solo ve y toca los suyos).
--  2) push_config y push_sent: privadas, solo las usa la función
--     "nexo-push" (claves de avisos y registro de lo ya avisado).
--  3) Al llegar un mensaje o un nexo nuevo, la base de datos llama
--     a la función "nexo-push", que envía el aviso.
-- =============================================================
create table if not exists public.push_subs (
  endpoint   text primary key,
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
grant select, insert, update, delete on public.push_subs to authenticated;
drop policy if exists "mis avisos" on public.push_subs;
create policy "mis avisos" on public.push_subs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.push_config (
  id          int primary key check (id = 1),
  public_key  text not null,
  private_key text not null
);
alter table public.push_config enable row level security;   -- sin políticas: nadie con sesión puede leerla
create table if not exists public.push_sent (
  kind       text not null,
  id         uuid not null,
  created_at timestamptz not null default now(),
  primary key (kind, id)
);
alter table public.push_sent enable row level security;     -- sin políticas: solo la función
revoke all on public.push_config, public.push_sent from anon, authenticated;

create extension if not exists pg_net;
create or replace function public.notify_push()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- dirección de la función de avisos de este proyecto de Supabase
  perform net.http_post(
    url := 'https://lxoxdzkyvtfygrxquben.supabase.co/functions/v1/nexo-push',
    body := jsonb_build_object('table', TG_TABLE_NAME, 'id', NEW.id),
    headers := '{"Content-Type": "application/json"}'::jsonb);
  return NEW;
exception when others then
  return NEW;   -- un fallo en los avisos nunca debe impedir enviar un mensaje
end $$;
revoke all on function public.notify_push() from public, anon, authenticated;

drop trigger if exists avisar_mensaje on public.messages;
create trigger avisar_mensaje after insert on public.messages for each row execute function public.notify_push();
drop trigger if exists avisar_nexo on public.matches;
create trigger avisar_nexo after insert on public.matches for each row execute function public.notify_push();

-- =============================================================
--  VARIAS FOTOS, "VISTO" Y DISTANCIA
-- =============================================================
-- Hasta 4 fotos más en el perfil (además de la principal)
alter table public.profiles add column if not exists photos text[] not null default '{}';
do $$ begin
  alter table public.profiles add constraint profiles_photos_max check (coalesce(array_length(photos, 1), 0) <= 4);
exception when duplicate_object then null; end $$;

-- "Visto": cuándo abrió cada uno el chat por última vez
alter table public.matches add column if not exists seen_a timestamptz;
alter table public.matches add column if not exists seen_b timestamptz;
create or replace function public.mark_seen(p_match uuid)
returns void
language sql security definer set search_path = public as $$
  update matches set seen_a = case when user_a = auth.uid() then now() else seen_a end,
                     seen_b = case when user_b = auth.uid() then now() else seen_b end
  where id = p_match and auth.uid() in (user_a, user_b);
$$;

-- Ubicación aproximada (privada: nadie ve la de otra persona, solo la distancia en km)
create table if not exists public.user_locations (
  user_id    uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  lat        double precision not null check (lat between -90 and 90),
  lon        double precision not null check (lon between -180 and 180),
  updated_at timestamptz not null default now()
);
alter table public.user_locations enable row level security;
grant select, insert, update, delete on public.user_locations to authenticated;
drop policy if exists "mi ubicacion" on public.user_locations;
create policy "mi ubicacion" on public.user_locations for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Distancia en km (redondeada, mínimo 1) entre yo y una lista de personas
create or replace function public.distances(p_ids uuid[])
returns table (id uuid, km int)
language sql stable security definer set search_path = public as $$
  with me as (select round(lat::numeric, 2)::float8 la, round(lon::numeric, 2)::float8 lo from user_locations where user_id = auth.uid()),
       o  as (select user_id, round(lat::numeric, 2)::float8 la, round(lon::numeric, 2)::float8 lo from user_locations
              where user_id = any(p_ids[1:300]) and user_id <> auth.uid()
                and not is_blocked(user_id, auth.uid()))
  select o.user_id, greatest(1, round(12742 * asin(sqrt(
           power(sin(radians(o.la - me.la) / 2), 2) + cos(radians(me.la)) * cos(radians(o.la)) * power(sin(radians(o.lo - me.lo) / 2), 2)))))::int
  from o, me;
$$;
revoke all on function public.mark_seen(uuid), public.distances(uuid[]) from public, anon;
grant execute on function public.mark_seen(uuid), public.distances(uuid[]) to authenticated;

-- =============================================================
--  QUEDADAS DE GRUPO (planes abiertos)
--  Cualquiera crea una quedada ("busco 2 para pádel el sábado") y
--  quien quiera se apunta. Solo se escribe a través de funciones,
--  para controlar plazas, bloqueos y puntos de la liga.
-- =============================================================
create table if not exists public.quedadas (
  id         uuid primary key default gen_random_uuid(),
  host       uuid not null references public.profiles(id) on delete cascade,
  sport      text not null check (char_length(sport) between 1 and 40),
  at_utc     timestamptz not null,
  when_label text not null check (char_length(when_label) <= 60),
  place      text not null check (char_length(place) between 1 and 80),
  city       text not null check (char_length(city) between 1 and 60),
  slots      int  not null check (slots between 2 and 30),
  level      int  check (level between 0 and 2),
  note       text not null default '' check (char_length(note) <= 300),
  status     text not null default 'open' check (status in ('open', 'cancelled', 'done')),
  created_at timestamptz not null default now()
);
create index if not exists quedadas_at_idx on public.quedadas(at_utc);
create table if not exists public.quedada_members (
  quedada_id uuid not null references public.quedadas(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  joined_at  timestamptz not null default now(),
  absent     boolean not null default false,
  primary key (quedada_id, user_id)
);
alter table public.quedada_members add column if not exists checked_in timestamptz;   -- escaneó el QR en el sitio
create table if not exists public.quedada_messages (
  id         uuid primary key default gen_random_uuid(),
  quedada_id uuid not null references public.quedadas(id) on delete cascade,
  sender     uuid not null references public.profiles(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists qmsg_idx on public.quedada_messages(quedada_id, created_at);
-- ubicación en el mapa (opcional) y quedadas semanales
alter table public.profiles add column if not exists verified boolean not null default false;   -- marca azul (solo la pone administración)
alter table public.quedadas add column if not exists lat double precision check (lat between -90 and 90);
alter table public.quedadas add column if not exists lon double precision check (lon between -180 and 180);
alter table public.quedadas add column if not exists series_id uuid;
alter table public.quedadas add column if not exists duration_min int check (duration_min between 15 and 600);   -- duración de la actividad
alter table public.quedadas add column if not exists flash boolean not null default false;
alter table public.quedadas add column if not exists private boolean not null default false;   -- solo con enlace
alter table public.quedadas add column if not exists invite_code text unique;                  -- código del enlace de invitación   -- quedada relámpago (avisa a gente cercana)
create index if not exists quedadas_series_idx on public.quedadas(series_id);
create table if not exists public.series_members (
  series_id uuid not null,
  user_id   uuid not null references public.profiles(id) on delete cascade,
  primary key (series_id, user_id)
);
alter table public.series_members enable row level security;
grant select on public.series_members to authenticated;
drop policy if exists "mis series" on public.series_members;
create policy "mis series" on public.series_members for select to authenticated using (user_id = auth.uid());
alter table public.quedadas enable row level security;
alter table public.quedada_members enable row level security;
alter table public.quedada_messages enable row level security;
grant select on public.quedadas, public.quedada_members to authenticated;
grant select, insert on public.quedada_messages to authenticated;

create or replace function public.is_qmember(p_q uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from quedada_members where quedada_id = p_q and user_id = auth.uid());
$$;
drop policy if exists "ver quedadas" on public.quedadas;
create policy "ver quedadas" on public.quedadas for select to authenticated using ((status <> 'cancelled' and not private) or public.is_qmember(id));
drop policy if exists "ver apuntados" on public.quedada_members;
create policy "ver apuntados" on public.quedada_members for select to authenticated using (true);
drop policy if exists "leer chat quedada" on public.quedada_messages;
create policy "leer chat quedada" on public.quedada_messages for select to authenticated using (public.is_qmember(quedada_id));
drop policy if exists "escribir chat quedada" on public.quedada_messages;
create policy "escribir chat quedada" on public.quedada_messages for insert to authenticated with check (
  sender = auth.uid() and public.is_qmember(quedada_id)
  and exists (select 1 from public.quedadas q where q.id = quedada_id and q.status <> 'cancelled'));

-- =============================================================
--  LIGA: puntos por quedar (solo insignias, sin premios)
--   +10 quedada hecha · +5 primera vez con alguien · +5 racha semanal
--   -15 cancelar o desapuntarse con menos de 24 h · -20 no presentarse
--   Límites: 2 quedadas puntuables por semana con la misma persona y 7 en total.
-- =============================================================
create table if not exists public.league_points (
  id      bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  pts     int  not null,
  reason  text not null check (reason in ('quedada', 'nueva', 'racha', 'cancelacion', 'planton')),
  ref     uuid not null,       -- el plan (mensaje) o la quedada
  other   uuid,                -- con quién (para el límite por persona)
  at      timestamptz not null default now(),
  unique (user_id, reason, ref)
);
create index if not exists league_at_idx on public.league_points(at);
alter table public.league_points enable row level security;
grant select on public.league_points to authenticated;
drop policy if exists "mis puntos" on public.league_points;
create policy "mis puntos" on public.league_points for select to authenticated using (user_id = auth.uid());

create table if not exists public.league_badges (
  user_id uuid not null references public.profiles(id) on delete cascade,
  month   date not null,
  city    text not null,
  place   int  not null check (place between 1 and 3),
  pts     int  not null,
  primary key (user_id, month)
);
alter table public.league_badges enable row level security;
grant select on public.league_badges to authenticated;
drop policy if exists "ver insignias" on public.league_badges;
create policy "ver insignias" on public.league_badges for select to authenticated using (true);

-- Sumar una quedada hecha (con sus extras y límites)
create or replace function public.award_done(u uuid, o uuid, r uuid, t timestamptz)
returns void
language plpgsql security definer set search_path = public as $$
declare wk timestamptz := date_trunc('week', t);
begin
  if exists (select 1 from league_points where user_id = u and reason = 'quedada' and ref = r) then return; end if;
  if (select count(*) from league_points where user_id = u and reason = 'quedada' and at >= wk and at < wk + interval '7 days') >= 7 then return; end if;
  if o is not null and (select count(*) from league_points where user_id = u and reason = 'quedada' and other = o
                        and at >= wk and at < wk + interval '7 days') >= 2 then return; end if;
  if o is not null and not exists (select 1 from league_points where user_id = u and reason = 'quedada' and other = o) then
    insert into league_points(user_id, pts, reason, ref, other, at) values (u, 5, 'nueva', r, o, t) on conflict do nothing;
  end if;
  if not exists (select 1 from league_points where user_id = u and reason = 'quedada' and at >= wk and at < wk + interval '7 days')
     and exists (select 1 from league_points where user_id = u and reason = 'quedada' and at >= wk - interval '7 days' and at < wk) then
    insert into league_points(user_id, pts, reason, ref, other, at) values (u, 5, 'racha', r, o, t) on conflict do nothing;
  end if;
  insert into league_points(user_id, pts, reason, ref, other, at) values (u, 10, 'quedada', r, o, t) on conflict do nothing;
end $$;
create or replace function public.penalize(u uuid, p int, why text, r uuid, o uuid)
returns void
language sql security definer set search_path = public as $$
  insert into league_points(user_id, pts, reason, ref, other) values (u, p, why, r, o) on conflict do nothing;
$$;

-- ---------- planes de dos (en el chat) ----------
-- Cerrar un plan: decide puntos según lo que haya respondido cada uno
create or replace function public.settle_plan(p_message uuid, p_force boolean)
returns text
language plpgsql security definer set search_path = public as $$
declare msg messages; m matches; ua uuid; ub uuid; a text; b text; res text; t timestamptz;
begin
  select * into msg from messages where id = p_message for update;
  if msg.id is null or msg.plan is null or msg.plan->>'status' <> 'accepted' or msg.plan ? 'league' then return null; end if;
  select * into m from matches where id = msg.match_id;
  if m.id is null then return null; end if;
  ua := m.user_a; ub := m.user_b; t := (msg.plan->>'at_utc')::timestamptz;
  a := msg.plan->'check'->>ua::text; b := msg.plan->'check'->>ub::text;
  if a is not null and b is not null then
    if a = 'si' and b = 'si' then res := 'hecho';
    elsif (a = 'noshow' and b = 'si') or (b = 'noshow' and a = 'si') or (a = 'noshow' and b = 'noshow') then res := 'disputa';
    elsif a = 'noshow' then res := 'planton_b';
    elsif b = 'noshow' then res := 'planton_a';
    else res := 'no';
    end if;
  elsif p_force then
    if coalesce(a, b) is null then res := 'sin_respuesta';
    elsif coalesce(a, b) = 'si' then res := 'hecho';
    elsif a = 'noshow' then res := 'planton_b';
    elsif b = 'noshow' then res := 'planton_a';
    else res := 'no';
    end if;
  else
    return null;   -- falta la otra respuesta
  end if;
  if res = 'hecho' then perform award_done(ua, ub, msg.id, t); perform award_done(ub, ua, msg.id, t);
  elsif res = 'planton_a' then perform penalize(ua, -20, 'planton', msg.id, ub);
  elsif res = 'planton_b' then perform penalize(ub, -20, 'planton', msg.id, ua);
  end if;
  update messages set plan = plan || jsonb_build_object('league', res) where id = msg.id;
  return res;
end $$;

-- "¿Se hizo el plan?": si / noshow (la otra persona no vino) / no (no se hizo)
create or replace function public.check_plan(p_message uuid, p_answer text)
returns text
language plpgsql security definer set search_path = public as $$
declare msg messages; m matches; t timestamptz;
begin
  if p_answer not in ('si', 'noshow', 'no') then raise exception 'respuesta no válida'; end if;
  select * into msg from messages where id = p_message;
  select * into m from matches where id = msg.match_id;
  if msg.id is null or m.id is null or auth.uid() not in (m.user_a, m.user_b) or msg.plan is null
     or msg.plan->>'status' <> 'accepted' or msg.plan->>'at_utc' is null or msg.plan ? 'league' then
    raise exception 'no permitido';
  end if;
  t := (msg.plan->>'at_utc')::timestamptz;
  if t > now() then raise exception 'Podrás confirmarlo cuando haya pasado la hora del plan'; end if;
  if t < now() - interval '7 days' then raise exception 'Ha pasado demasiado tiempo para confirmar este plan'; end if;
  if msg.plan->'check' ? auth.uid()::text then raise exception 'Ya has respondido'; end if;
  update messages set plan = jsonb_set(plan, '{check}', coalesce(plan->'check', '{}'::jsonb) || jsonb_build_object(auth.uid()::text, p_answer))
  where id = p_message;
  return settle_plan(p_message, false);
end $$;

-- Cancelar un plan aceptado (o retirar uno propio pendiente)
create or replace function public.cancel_plan(p_message uuid)
returns boolean
language plpgsql security definer set search_path = public as $$
declare msg messages; m matches; t timestamptz; late boolean := false;
begin
  select * into msg from messages where id = p_message;
  select * into m from matches where id = msg.match_id;
  if msg.id is null or m.id is null or auth.uid() not in (m.user_a, m.user_b) or msg.plan is null then raise exception 'no permitido'; end if;
  if not (msg.plan->>'status' = 'accepted' or (msg.plan->>'status' = 'pending' and msg.sender = auth.uid())) then raise exception 'no permitido'; end if;
  t := (msg.plan->>'at_utc')::timestamptz;
  if t is not null and t <= now() then raise exception 'El plan ya ha pasado: indica si se hizo o no'; end if;
  if msg.plan->>'status' = 'accepted' and t is not null and t - now() < interval '24 hours' then
    late := true;
    perform penalize(auth.uid(), -15, 'cancelacion', msg.id, case when auth.uid() = m.user_a then m.user_b else m.user_a end);
  end if;
  update messages set plan = plan || jsonb_build_object('status', 'cancelled', 'cancelled_by', auth.uid(), 'late', late) where id = p_message;
  return late;
end $$;

-- ---------- quedadas de grupo ----------
-- fecha legible en español (hora de España) para avisos de quedadas semanales
create or replace function public.es_label(t timestamptz)
returns text
language sql immutable set search_path = public as $$
  select (array['dom','lun','mar','mié','jue','vie','sáb'])[extract(dow from t at time zone 'Europe/Madrid')::int + 1] || ' ' ||
         extract(day from t at time zone 'Europe/Madrid')::int || ' ' ||
         (array['ene','feb','mar','abr','may','jun','jul','ago','sept','oct','nov','dic'])[extract(month from t at time zone 'Europe/Madrid')::int] || ' · ' ||
         to_char(t at time zone 'Europe/Madrid', 'HH24:MI');
$$;
drop function if exists public.create_quedada(text, timestamptz, text, text, text, int, int, text);
drop function if exists public.create_quedada(text, timestamptz, text, text, text, int, int, text, double precision, double precision, boolean);
create or replace function public.create_quedada(p_sport text, p_at timestamptz, p_when text, p_place text, p_city text, p_slots int, p_level int, p_note text,
                                                 p_lat double precision default null, p_lon double precision default null, p_weekly boolean default false,
                                                 p_duration int default 60)
returns uuid
language plpgsql security definer set search_path = public as $$
declare qid uuid; first uuid; sid uuid; i int;
begin
  if not exists (select 1 from profiles where id = auth.uid()) then raise exception 'Completa tu perfil primero'; end if;
  if p_at < now() + interval '15 minutes' or p_at > now() + interval '60 days' then raise exception 'Elige una fecha entre los próximos 15 minutos y 60 días'; end if;
  if p_weekly and not public.is_plus(auth.uid()) then raise exception 'Las quedadas semanales son de Nexo Plus'; end if;
  if (select count(distinct coalesce(series_id, id)) from quedadas where host = auth.uid() and status = 'open' and at_utc > now())
     >= (case when public.is_plus(auth.uid()) then 10 else 3 end) then
    raise exception '%', case when public.is_plus(auth.uid()) then 'Puedes tener como mucho 10 quedadas abiertas a la vez'
                              else 'Puedes tener como mucho 3 quedadas abiertas a la vez (10 con Nexo Plus)' end;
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

create or replace function public.leave_quedada(p_id uuid)
returns boolean
language plpgsql security definer set search_path = public as $$
declare q quedadas; late boolean := false;
begin
  select * into q from quedadas where id = p_id;
  if q.id is null or not exists (select 1 from quedada_members where quedada_id = p_id and user_id = auth.uid()) then raise exception 'no permitido'; end if;
  if q.host = auth.uid() then raise exception 'Eres quien organiza: si no puedes ir, cancela la quedada'; end if;
  if q.status <> 'open' or q.at_utc <= now() then raise exception 'La quedada ya ha pasado'; end if;
  if q.at_utc - now() < interval '24 hours' then late := true; perform penalize(auth.uid(), -15, 'cancelacion', p_id, q.host); end if;
  delete from quedada_members where quedada_id = p_id and user_id = auth.uid();
  return late;
end $$;

create or replace function public.cancel_quedada(p_id uuid)
returns boolean
language plpgsql security definer set search_path = public as $$
declare q quedadas; late boolean := false;
begin
  select * into q from quedadas where id = p_id;
  if q.id is null or q.host <> auth.uid() or q.status <> 'open' then raise exception 'no permitido'; end if;
  if q.at_utc <= now() then raise exception 'La quedada ya ha pasado: confirma quién vino'; end if;
  if q.at_utc - now() < interval '24 hours' and exists (select 1 from quedada_members where quedada_id = p_id and user_id <> q.host) then
    late := true; perform penalize(auth.uid(), -15, 'cancelacion', p_id, null);
  end if;
  update quedadas set status = 'cancelled' where id = p_id;
  return late;
end $$;

-- Quien organiza confirma la quedada al acabar y marca quién no vino
create or replace function public.finish_quedada(p_id uuid, p_absent uuid[], p_force boolean default false)
returns void
language plpgsql security definer set search_path = public as $$
declare q quedadas; mem record; came int;
begin
  select * into q from quedadas where id = p_id for update;
  if q.id is null or q.status <> 'open' then raise exception 'no permitido'; end if;
  if not p_force then
    if q.host <> auth.uid() then raise exception 'no permitido'; end if;
    if q.at_utc > now() then raise exception 'Podrás confirmarla cuando haya pasado la hora'; end if;
    if q.at_utc < now() - interval '7 days' then raise exception 'Ha pasado demasiado tiempo'; end if;
  end if;
  update quedada_members set absent = (user_id = any(coalesce(p_absent, '{}')) and user_id <> q.host) where quedada_id = p_id;
  select count(*) into came from quedada_members where quedada_id = p_id and not absent;
  update quedadas set status = 'done' where id = p_id;
  for mem in select user_id, absent from quedada_members where quedada_id = p_id loop
    if mem.absent then perform penalize(mem.user_id, -20, 'planton', p_id, q.host);
    elsif came >= 2 then perform award_done(mem.user_id, case when mem.user_id = q.host then null else q.host end, p_id, q.at_utc);
    end if;
  end loop;
end $$;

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

-- ---------- clasificación ----------
create or replace function public.league_table(p_city text default null, p_month date default null)
returns table (pos int, user_id uuid, name text, photo_path text, pts int)
language sql stable security definer set search_path = public as $$
  with mo as (select date_trunc('month', coalesce(p_month::timestamptz, now())) s),
       t as (select lp.user_id, sum(lp.pts)::int pts from league_points lp, mo
             where lp.at >= mo.s and lp.at < mo.s + interval '1 month' group by lp.user_id)
  select (rank() over (order by t.pts desc))::int, t.user_id, p.name, p.photo_path, t.pts
  from t join profiles p on p.id = t.user_id
  where (p_city is null or lower(trim(p.city)) = lower(trim(p_city)))
    and not is_blocked(t.user_id, auth.uid())
  order by t.pts desc, p.name
  limit 50;
$$;

-- Mi resumen: puntos del mes, puesto, racha, fiabilidad e insignias
create or replace function public.my_league()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); c text; mo timestamptz := date_trunc('month', now()); r jsonb; wk timestamptz; streak int := 0;
begin
  select city into c from profiles where id = me;
  wk := date_trunc('week', now());
  if not exists (select 1 from league_points where user_id = me and reason = 'quedada' and at >= wk) then wk := wk - interval '7 days'; end if;
  while exists (select 1 from league_points where user_id = me and reason = 'quedada' and at >= wk and at < wk + interval '7 days') loop
    streak := streak + 1; wk := wk - interval '7 days';
  end loop;
  select jsonb_build_object(
    'city', c,
    'month', coalesce((select sum(pts) from league_points where user_id = me and at >= mo), 0),
    'total', coalesce((select sum(pts) from league_points where user_id = me), 0),
    'pos', (select pos from league_table(c) where user_id = me),
    'done', (select count(*) from league_points where user_id = me and reason = 'quedada'),
    'flaky', (select count(*) from league_points where user_id = me and reason in ('cancelacion', 'planton')),
    'streak', streak,
    'badges', coalesce((select jsonb_agg(jsonb_build_object('month', month, 'place', place) order by month desc) from league_badges where user_id = me), '[]'::jsonb)
  ) into r;
  return r;
end $$;

-- Para las tarjetas: quedadas hechas, fiabilidad e insignias de una lista de personas
create or replace function public.league_stats(p_ids uuid[])
returns table (id uuid, done int, flaky int, badges jsonb)
language sql stable security definer set search_path = public as $$
  select u, (select count(*)::int from league_points where user_id = u and reason = 'quedada'),
            (select count(*)::int from league_points where user_id = u and reason in ('cancelacion', 'planton')),
            coalesce((select jsonb_agg(jsonb_build_object('month', month, 'place', place) order by month desc) from league_badges where user_id = u), '[]'::jsonb)
  from unnest(p_ids[1:300]) u;
$$;

-- Insignias del mes: podio por ciudad (lo ejecuta el reloj automático el día 1)
create or replace function public.award_badges(p_month date)
returns void
language sql security definer set search_path = public as $$
  insert into league_badges(user_id, month, city, place, pts)
  select user_id, date_trunc('month', p_month)::date, city, rk, pts from (
    select lp.user_id, p.city, sum(lp.pts)::int pts,
           rank() over (partition by lower(trim(p.city)) order by sum(lp.pts) desc, min(lp.at)) rk
    from league_points lp join profiles p on p.id = lp.user_id
    where lp.at >= date_trunc('month', p_month) and lp.at < date_trunc('month', p_month) + interval '1 month'
    group by lp.user_id, p.city) x
  where rk <= 3 and pts > 0
  on conflict (user_id, month) do nothing;
$$;

-- Cerrar lo pendiente (lo ejecuta el reloj automático cada hora)
create or replace function public.settle_due()
returns void
language plpgsql security definer set search_path = public as $$
declare x record;
begin
  for x in select id from messages where plan->>'status' = 'accepted' and plan->>'at_utc' is not null and not (plan ? 'league')
            and (plan->>'at_utc')::timestamptz < now() - interval '48 hours' loop
    perform settle_plan(x.id, true);
  end loop;
  for x in select q.id from quedadas q where q.status = 'open'
            and (q.at_utc < now() - interval '48 hours'
                 or (q.at_utc < now() - interval '6 hours' and exists (select 1 from quedada_members m where m.quedada_id = q.id and m.checked_in is not null and m.user_id <> q.host))) loop
    -- si alguien escaneó el QR, quien no lo escaneó cuenta como «no vino»
    perform finish_quedada(x.id,
      case when exists (select 1 from quedada_members m join quedadas q on q.id = m.quedada_id where m.quedada_id = x.id and m.checked_in is not null and m.user_id <> q.host)
           then (select array_agg(user_id) from quedada_members where quedada_id = x.id and checked_in is null) else '{}' end, true);
  end loop;
  perform extend_series();
end $$;

revoke all on function public.award_done(uuid, uuid, uuid, timestamptz), public.penalize(uuid, int, text, uuid, uuid),
  public.settle_plan(uuid, boolean), public.award_badges(date), public.settle_due(),
  public.finish_quedada(uuid, uuid[], boolean) from public, anon, authenticated;
revoke all on function public.check_plan(uuid, text), public.cancel_plan(uuid), public.is_qmember(uuid),
  public.create_quedada(text, timestamptz, text, text, text, int, int, text, double precision, double precision, boolean, int), public.join_quedada(uuid), public.leave_quedada(uuid),
  public.cancel_quedada(uuid), public.list_quedadas(), public.league_table(text, date), public.my_league(),
  public.league_stats(uuid[]) from public, anon;
grant execute on function public.check_plan(uuid, text), public.cancel_plan(uuid), public.is_qmember(uuid),
  public.create_quedada(text, timestamptz, text, text, text, int, int, text, double precision, double precision, boolean, int), public.join_quedada(uuid), public.leave_quedada(uuid),
  public.cancel_quedada(uuid), public.list_quedadas(), public.league_table(text, date), public.my_league(),
  public.league_stats(uuid[]) to authenticated;
-- quien organiza confirma con esta versión (sin el parámetro interno de "forzar")
create or replace function public.confirm_quedada(p_id uuid, p_absent uuid[])
returns void
language sql security definer set search_path = public as $$ select public.finish_quedada(p_id, p_absent, false); $$;
revoke all on function public.confirm_quedada(uuid, uuid[]) from public, anon;
grant execute on function public.confirm_quedada(uuid, uuid[]) to authenticated;

-- Tiempo real para las quedadas
do $$ begin alter publication supabase_realtime add table public.quedada_messages; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.quedada_members; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.quedadas; exception when duplicate_object then null; end $$;

-- Avisos de quedadas (alguien se apunta / mensaje en el grupo)
drop trigger if exists avisar_quedada_msg on public.quedada_messages;
create trigger avisar_quedada_msg after insert on public.quedada_messages for each row execute function public.notify_push();
create or replace function public.notify_push_member()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_setting('nexo.silent', true) = '1' then return NEW; end if;   -- altas automáticas de quedadas semanales: sin aviso
  perform net.http_post(
    url := 'https://lxoxdzkyvtfygrxquben.supabase.co/functions/v1/nexo-push',
    body := jsonb_build_object('table', 'quedada_members', 'id', NEW.quedada_id, 'user', NEW.user_id),
    headers := '{"Content-Type": "application/json"}'::jsonb);
  return NEW;
exception when others then return NEW;
end $$;
revoke all on function public.notify_push_member() from public, anon, authenticated;
drop trigger if exists avisar_apuntado on public.quedada_members;
create trigger avisar_apuntado after insert on public.quedada_members for each row execute function public.notify_push_member();

-- =============================================================
--  RELOJ AUTOMÁTICO (pg_cron)
--   - cada 10 min: recordatorios de planes y quedadas (2 h antes)
--   - cada hora: cerrar planes y quedadas pendientes de confirmar
--   - día 1 de cada mes: insignias del podio del mes anterior
-- =============================================================
do $cron$ begin
  create extension if not exists pg_cron with schema pg_catalog;
  perform cron.schedule('nexo-recordatorios', '*/10 * * * *', $c$
    select net.http_post(url := 'https://lxoxdzkyvtfygrxquben.supabase.co/functions/v1/nexo-push',
                         body := '{"table": "reminders"}'::jsonb, headers := '{"Content-Type": "application/json"}'::jsonb) $c$);
  perform cron.schedule('nexo-cerrar-planes', '7 * * * *', $c$ select public.settle_due() $c$);
  perform cron.schedule('nexo-insignias', '30 0 1 * *', $c$ select public.award_badges((now() - interval '1 day')::date) $c$);
exception when others then
  raise warning 'No se pudo activar el reloj automático (pg_cron): %. Actívalo en Integrations → Cron y vuelve a ejecutar.', sqlerrm;
end $cron$;

-- =============================================================
--  EXTRAS: "Hoy quiero entrenar" y responder citando un mensaje
-- =============================================================
alter table public.profiles add column if not exists available_until timestamptz;
-- deporte principal que elige cada uno (da color a su tarjeta y sale el primero)
alter table public.profiles add column if not exists main_sport text check (main_sport is null or char_length(main_sport) <= 40);
alter table public.profiles add column if not exists trato text check (trato is null or trato in ('f', 'm', 'n'));
alter table public.messages add column if not exists reply_to uuid references public.messages(id) on delete set null;
-- recrear Descubrir para que incluya la columna nueva
create or replace function public.discover()
returns setof public.profiles
language sql stable security definer set search_path = public as $$
  select p.* from profiles p
  where p.id <> auth.uid()
    and not exists (select 1 from swipes s where s.swiper = auth.uid() and s.target = p.id)
    and not exists (select 1 from blocks b where (b.blocker = auth.uid() and b.blocked = p.id)
                                             or (b.blocker = p.id and b.blocked = auth.uid()))
  order by (p.available_until > now()) desc nulls last, p.updated_at desc
  limit 100;
$$;

-- =============================================================
--  PERFIL VERIFICADO (selfie revisado por administración)
--  Para hacerte administradora, ejecuta UNA vez (con tu email):
--    insert into public.admins select id from auth.users where email = 'TU_EMAIL';
-- =============================================================
create table if not exists public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.admins enable row level security;            -- sin políticas: nadie la lee desde la app
revoke all on public.admins from anon, authenticated;
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;
-- nadie puede ponerse la marca azul a sí mismo: solo las funciones de administración
create or replace function public.protect_verified()
returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then NEW.verified := false; else NEW.verified := OLD.verified; end if;
  end if;
  return NEW;
end $$;
drop trigger if exists proteger_verificado on public.profiles;
create trigger proteger_verificado before insert or update on public.profiles for each row execute function public.protect_verified();

create table if not exists public.verifications (
  user_id     uuid primary key references public.profiles(id) on delete cascade,
  path        text not null,
  gesture     text not null check (char_length(gesture) <= 80),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at  timestamptz not null default now(),
  reviewed_at timestamptz
);
alter table public.verifications enable row level security;
grant select on public.verifications to authenticated;
drop policy if exists "mi verificacion" on public.verifications;
create policy "mi verificacion" on public.verifications for select to authenticated using (user_id = auth.uid());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('verify', 'verify', false, 4194304, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 4194304, allowed_mime_types = array['image/jpeg','image/png','image/webp'];
drop policy if exists "selfie subir" on storage.objects;
create policy "selfie subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'verify' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "selfie ver" on storage.objects;
create policy "selfie ver" on storage.objects for select to authenticated
  using (bucket_id = 'verify' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists "selfie borrar" on storage.objects;
create policy "selfie borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'verify' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

create or replace function public.request_verification(p_path text, p_gesture text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid()) then raise exception 'Completa tu perfil primero'; end if;
  if (select verified from profiles where id = auth.uid()) then raise exception 'Tu perfil ya está verificado'; end if;
  if split_part(p_path, '/', 1) <> auth.uid()::text then raise exception 'no permitido'; end if;
  insert into verifications(user_id, path, gesture, status, created_at, reviewed_at)
  values (auth.uid(), p_path, p_gesture, 'pending', now(), null)
  on conflict (user_id) do update set path = excluded.path, gesture = excluded.gesture, status = 'pending', created_at = now(), reviewed_at = null;
end $$;
create or replace function public.admin_pending()
returns table (user_id uuid, name text, age int, city text, photo_path text, path text, gesture text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'no permitido'; end if;
  return query select v.user_id, p.name, p.age, p.city, p.photo_path, v.path, v.gesture, v.created_at
               from verifications v join profiles p on p.id = v.user_id where v.status = 'pending' order by v.created_at;
end $$;
create or replace function public.admin_review(p_user uuid, p_ok boolean)
returns text
language plpgsql security definer set search_path = public as $$
declare pth text;
begin
  if not is_admin() then raise exception 'no permitido'; end if;
  update verifications set status = case when p_ok then 'approved' else 'rejected' end, reviewed_at = now()
  where user_id = p_user returning path into pth;
  update profiles set verified = p_ok where id = p_user;
  return pth;   -- la app borra el selfie después de revisarlo
end $$;

-- =============================================================
--  VALORACIONES (solo etiquetas positivas, tras quedar de verdad)
-- =============================================================
create table if not exists public.kudos (
  from_user  uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  to_user    uuid not null references public.profiles(id) on delete cascade,
  ref        uuid not null,
  tag        text not null check (tag in ('puntual', 'nivel', 'rollo', 'motiva', 'repetiria', 'explica')),
  created_at timestamptz not null default now(),
  primary key (from_user, to_user, ref, tag),
  check (from_user <> to_user)
);
alter table public.kudos enable row level security;
grant select on public.kudos to authenticated;
drop policy if exists "mis valoraciones dadas" on public.kudos;
create policy "mis valoraciones dadas" on public.kudos for select to authenticated using (from_user = auth.uid());
create or replace function public.give_kudos(p_to uuid, p_ref uuid, p_tags text[])
returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_to = auth.uid() or coalesce(array_length(p_tags, 1), 0) not between 1 and 3 then raise exception 'Elige entre 1 y 3 etiquetas'; end if;
  if not (exists (select 1 from messages msg join matches m on m.id = msg.match_id
                  where msg.id = p_ref and msg.plan->>'league' = 'hecho' and auth.uid() in (m.user_a, m.user_b) and p_to in (m.user_a, m.user_b))
       or exists (select 1 from quedadas q where q.id = p_ref and q.status = 'done'
                  and exists (select 1 from quedada_members a where a.quedada_id = q.id and a.user_id = auth.uid() and not a.absent)
                  and exists (select 1 from quedada_members b where b.quedada_id = q.id and b.user_id = p_to and not b.absent))) then
    raise exception 'Solo puedes valorar a gente con la que has quedado';
  end if;
  if exists (select 1 from kudos where from_user = auth.uid() and to_user = p_to and ref = p_ref) then raise exception 'Ya has valorado a esta persona por esta quedada'; end if;
  insert into kudos(from_user, to_user, ref, tag)
  select auth.uid(), p_to, p_ref, t from unnest(p_tags) t
  where t in ('puntual', 'nivel', 'rollo', 'motiva', 'repetiria', 'explica') on conflict do nothing;
end $$;
create or replace function public.kudos_stats(p_ids uuid[])
returns table (id uuid, tags jsonb)
language sql stable security definer set search_path = public as $$
  select u, coalesce((select jsonb_object_agg(tag, n) from (select tag, count(*)::int n from kudos where to_user = u group by tag) t), '{}'::jsonb)
  from unnest(p_ids[1:300]) u;
$$;

-- =============================================================
--  QUEDADAS SEMANALES (apuntarse fijo)
-- =============================================================
create or replace function public.join_series(p_series uuid)
returns int
language plpgsql security definer set search_path = public as $$
declare q record; h uuid; n int := 0;
begin
  select host into h from quedadas where series_id = p_series limit 1;
  if h is null then raise exception 'no permitido'; end if;
  if is_blocked(h, auth.uid()) then raise exception 'No puedes apuntarte a esta quedada'; end if;
  if not exists (select 1 from profiles where id = auth.uid()) then raise exception 'Completa tu perfil primero'; end if;
  insert into series_members(series_id, user_id) values (p_series, auth.uid()) on conflict do nothing;
  for q in select id, slots from quedadas where series_id = p_series and status = 'open' and at_utc > now() order by at_utc loop
    if not exists (select 1 from quedada_members where quedada_id = q.id and user_id = auth.uid())
       and (select count(*) from quedada_members where quedada_id = q.id) < q.slots then
      if n > 0 then perform set_config('nexo.silent', '1', true); end if;   -- solo un aviso a quien organiza
      insert into quedada_members(quedada_id, user_id) values (q.id, auth.uid()); n := n + 1;
    end if;
  end loop;
  perform set_config('nexo.silent', '', true);
  return n;
end $$;
create or replace function public.leave_series(p_series uuid)
returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if exists (select 1 from quedadas where series_id = p_series and host = auth.uid()) then raise exception 'Eres quien organiza: cancela la serie si ya no se hace'; end if;
  delete from series_members where series_id = p_series and user_id = auth.uid();
  -- te quita de las próximas sin penalizar (las de menos de 24 h siguen: desapúntate de esa si no vas)
  delete from quedada_members qm using quedadas q
  where qm.quedada_id = q.id and q.series_id = p_series and qm.user_id = auth.uid() and q.status = 'open' and q.at_utc > now() + interval '24 hours';
  get diagnostics n = row_count;
  return n;
end $$;
create or replace function public.cancel_series(p_series uuid)
returns int
language plpgsql security definer set search_path = public as $$
declare q record; n int := 0;
begin
  if not exists (select 1 from quedadas where series_id = p_series and host = auth.uid()) then raise exception 'no permitido'; end if;
  for q in select id from quedadas where series_id = p_series and status = 'open' and at_utc > now() loop
    perform cancel_quedada(q.id); n := n + 1;
  end loop;
  delete from series_members where series_id = p_series;
  return n;
end $$;
-- mantiene siempre 4 semanas por delante (lo llama el reloj cada hora)
create or replace function public.extend_series()
returns void
language plpgsql security definer set search_path = public as $$
declare s record; lq quedadas; n int; qid uuid;
begin
  perform set_config('nexo.silent', '1', true);
  for s in select distinct q.series_id sid from quedadas q where q.series_id is not null and q.status = 'open' and q.at_utc > now()
             and exists (select 1 from series_members sm where sm.series_id = q.series_id) loop
    select count(*) into n from quedadas where series_id = s.sid and status = 'open' and at_utc > now();
    while n < 4 loop
      select * into lq from quedadas where series_id = s.sid order by at_utc desc limit 1;
      insert into quedadas(host, sport, at_utc, when_label, place, city, slots, level, note, lat, lon, series_id, duration_min)
      values (lq.host, lq.sport, lq.at_utc + interval '7 days', es_label(lq.at_utc + interval '7 days'), lq.place, lq.city, lq.slots, lq.level, lq.note, lq.lat, lq.lon, s.sid, lq.duration_min)
      returning id into qid;
      insert into quedada_members(quedada_id, user_id) values (qid, lq.host) on conflict do nothing;
      insert into quedada_members(quedada_id, user_id)
      select qid, sm.user_id from series_members sm
      where sm.series_id = s.sid and sm.user_id <> lq.host and not is_blocked(lq.host, sm.user_id)
      order by sm.user_id limit greatest(lq.slots - 1, 0)
      on conflict do nothing;
      n := n + 1;
    end loop;
  end loop;
  perform set_config('nexo.silent', '', true);
end $$;

-- =============================================================
--  TU AÑO EN NEXO (resumen tipo "Wrapped")
-- =============================================================
create or replace function public.my_year(p_year int)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); y0 timestamptz := make_timestamptz(p_year, 1, 1, 0, 0, 0, 'Europe/Madrid'); y1 timestamptz;
        best int := 0; cur int := 0; wk timestamptz; prev timestamptz; r jsonb;
begin
  y1 := y0 + interval '1 year';
  for wk in select distinct date_trunc('week', at) from league_points where user_id = me and reason = 'quedada' and at >= y0 and at < y1 order by 1 loop
    if prev is not null and wk = prev + interval '7 days' then cur := cur + 1; else cur := 1; end if;
    best := greatest(best, cur); prev := wk;
  end loop;
  with done as (select ref, other, at from league_points where user_id = me and reason = 'quedada' and at >= y0 and at < y1),
       sp as (select coalesce(m.plan->>'sport', q.sport) sport from done d left join messages m on m.id = d.ref left join quedadas q on q.id = d.ref),
       ppl as (select other u from done where other is not null
               union select qm.user_id from done d join quedada_members qm on qm.quedada_id = d.ref where qm.user_id <> me and not qm.absent)
  select jsonb_build_object(
    'year', p_year,
    'done', (select count(*) from done),
    'people', (select count(*) from ppl),
    'pts', coalesce((select sum(pts) from league_points where user_id = me and at >= y0 and at < y1), 0),
    'sport', (select sport from sp where sport is not null group by sport order by count(*) desc limit 1),
    'sports', (select count(distinct sport) from sp),
    'month', (select extract(month from at at time zone 'Europe/Madrid')::int from done group by 1 order by count(*) desc limit 1),
    'streak', best,
    'badges', (select count(*) from league_badges where user_id = me and month >= y0::date and month < y1::date),
    'top_kudo', (select tag from kudos where to_user = me and created_at >= y0 and created_at < y1 group by tag order by count(*) desc limit 1),
    'kudos', (select count(*) from kudos where to_user = me and created_at >= y0 and created_at < y1)
  ) into r;
  return r;
end $$;

revoke all on function public.extend_series(), public.protect_verified() from public, anon, authenticated;
revoke all on function public.is_admin(), public.request_verification(text, text), public.admin_pending(), public.admin_review(uuid, boolean),
  public.give_kudos(uuid, uuid, text[]), public.kudos_stats(uuid[]), public.join_series(uuid), public.leave_series(uuid), public.cancel_series(uuid),
  public.my_year(int), public.es_label(timestamptz) from public, anon;
grant execute on function public.is_admin(), public.request_verification(text, text), public.admin_pending(), public.admin_review(uuid, boolean),
  public.give_kudos(uuid, uuid, text[]), public.kudos_stats(uuid[]), public.join_series(uuid), public.leave_series(uuid), public.cancel_series(uuid),
  public.my_year(int), public.es_label(timestamptz) to authenticated;


-- =============================================================
--  QR DE ASISTENCIA EN LAS QUEDADAS
--  Quien organiza enseña un QR en el sitio (desde 1 h antes hasta 6 h
--  después) y cada participante lo escanea con la cámara del móvil.
--  Al confirmar, quien no lo escaneó aparece como «no vino».
-- =============================================================
create table if not exists public.quedada_secrets (
  quedada_id uuid primary key references public.quedadas(id) on delete cascade,
  code       text not null
);
alter table public.quedada_secrets enable row level security;   -- sin políticas: privada
revoke all on public.quedada_secrets from anon, authenticated;

-- si ya ha escaneado todo el mundo (y sois 2 o más), la quedada se confirma sola
create or replace function public.qr_try_finish(p_q uuid)
returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from quedadas where id = p_q and status = 'open')
     and (select count(*) from quedada_members where quedada_id = p_q) >= 2
     and not exists (select 1 from quedada_members where quedada_id = p_q and checked_in is null) then
    perform finish_quedada(p_q, '{}', true);
    return true;
  end if;
  return false;
end $$;
revoke all on function public.qr_try_finish(uuid) from public, anon, authenticated;

-- quien organiza confirma ya, sin esperar: quien no escaneó cuenta como «no vino»
create or replace function public.qr_confirm(p_q uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare q quedadas;
begin
  select * into q from quedadas where id = p_q;
  if q.id is null or q.host <> auth.uid() or q.status <> 'open' then raise exception 'no permitido'; end if;
  if (select count(*) from quedada_members where quedada_id = p_q and checked_in is not null) < 2 then
    raise exception 'Hace falta que al menos otra persona escanee el QR';
  end if;
  perform finish_quedada(p_q, (select coalesce(array_agg(user_id), '{}') from quedada_members where quedada_id = p_q and checked_in is null), true);
end $$;

create or replace function public.qr_code(p_q uuid)
returns text
language plpgsql security definer set search_path = public as $$
declare q quedadas; c text;
begin
  select * into q from quedadas where id = p_q;
  if q.id is null or q.host <> auth.uid() then raise exception 'no permitido'; end if;
  if q.status <> 'open' then raise exception 'Esta quedada ya está cerrada'; end if;
  if now() < q.at_utc - interval '1 hour' then raise exception 'El QR se activa 1 hora antes de la quedada'; end if;
  if now() > q.at_utc + interval '6 hours' then raise exception 'Ya ha pasado demasiado tiempo desde la quedada'; end if;
  select code into c from quedada_secrets where quedada_id = p_q;
  if c is null then
    c := substr(replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), 1, 24);
    insert into quedada_secrets values (p_q, c) on conflict (quedada_id) do nothing;
    select code into c from quedada_secrets where quedada_id = p_q;
  end if;
  update quedada_members set checked_in = coalesce(checked_in, now()) where quedada_id = p_q and user_id = q.host;
  perform qr_try_finish(p_q);
  return c;
end $$;

create or replace function public.check_in(p_q uuid, p_code text)
returns text
language plpgsql security definer set search_path = public as $$
declare q quedadas;
begin
  select * into q from quedadas where id = p_q;
  if q.id is null then raise exception 'Este QR no es de ninguna quedada'; end if;
  if not exists (select 1 from quedada_secrets where quedada_id = p_q and code = p_code) then raise exception 'Este QR no es válido'; end if;
  if q.status <> 'open' or now() > q.at_utc + interval '6 hours' then raise exception 'Esta quedada ya está cerrada'; end if;
  if now() < q.at_utc - interval '1 hour' then raise exception 'Aún es pronto: el QR vale desde 1 hora antes'; end if;
  if not exists (select 1 from quedada_members where quedada_id = p_q and user_id = auth.uid()) then
    raise exception 'No estás apuntado a esta quedada';
  end if;
  update quedada_members set checked_in = coalesce(checked_in, now()) where quedada_id = p_q and user_id = auth.uid();
  perform qr_try_finish(p_q);
  return q.sport;
end $$;

revoke all on function public.qr_code(uuid), public.check_in(uuid, text), public.qr_confirm(uuid) from public, anon;
grant execute on function public.qr_code(uuid), public.check_in(uuid, text), public.qr_confirm(uuid) to authenticated;

-- =============================================================
--  NEXO PLUS (suscripción de pago con Stripe)
--  Gratis: 25 perfiles al día, 1 súper nexo al día, 3 quedadas abiertas.
--  Plus: sin límite de perfiles, 5 súper nexos,
--  deshacer, quedadas semanales, hasta 10 quedadas abiertas y «Hoy quiero entrenar».
--  Solo la función de pagos (nexo-pay) puede activar o quitar el Plus.
-- =============================================================
alter table public.profiles add column if not exists plus_until timestamptz;

create table if not exists public.subscriptions (
  user_id         uuid primary key references public.profiles(id) on delete cascade,
  customer_id     text,
  subscription_id text,
  status          text,
  plan            text,
  period_end      timestamptz,
  updated_at      timestamptz not null default now()
);
alter table public.subscriptions enable row level security;   -- sin políticas: privada
revoke all on public.subscriptions from anon, authenticated;
create table if not exists public.pay_events (id text primary key, created_at timestamptz not null default now());
alter table public.pay_events enable row level security;
revoke all on public.pay_events from anon, authenticated;

-- nadie puede darse la marca de verificado ni el Plus a sí mismo
create or replace function public.protect_verified()
returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then NEW.verified := false; NEW.plus_until := null; NEW.available_until := null;
    else
      NEW.verified := OLD.verified; NEW.plus_until := OLD.plus_until;
      -- «Hoy quiero entrenar» es de Nexo Plus (quitarlo siempre se puede)
      if NEW.available_until is not null and NEW.available_until is distinct from OLD.available_until
         and not coalesce(OLD.plus_until > now(), false) then
        raise exception 'El modo «Hoy quiero entrenar» es de Nexo Plus';
      end if;
    end if;
  end if;
  return NEW;
end $$;

create or replace function public.is_plus(p uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select plus_until > now() from profiles where id = p), false);
$$;
create or replace function public.madrid_today()
returns timestamptz
language sql stable as $$ select date_trunc('day', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid'; $$;

-- deslizar, con los límites diarios
create or replace function public.swipe(p_target uuid, p_liked boolean, p_super boolean default false)
returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); mid uuid; plus boolean;
begin
  if me is null then raise exception 'sin sesión'; end if;
  plus := is_plus(me);
  if not plus and (select count(*) from swipes where swiper = me and created_at >= madrid_today()) >= 25 then
    raise exception 'LIMITE_PERFILES';
  end if;
  if p_super and (select count(*) from swipes where swiper = me and super and created_at >= madrid_today()) >= (case when plus then 5 else 1 end) then
    raise exception 'LIMITE_SUPER';
  end if;
  insert into swipes(swiper, target, liked, super) values (me, p_target, p_liked, p_super)
  on conflict (swiper, target) do update set liked = excluded.liked, super = excluded.super, created_at = now();
  if p_liked and exists (select 1 from swipes where swiper = p_target and target = me and liked)
     and not exists (select 1 from blocks where (blocker = me and blocked = p_target) or (blocker = p_target and blocked = me)) then
    insert into matches(user_a, user_b) values (least(me, p_target), greatest(me, p_target))
    on conflict (user_a, user_b) do nothing;
    select id into mid from matches where user_a = least(me, p_target) and user_b = greatest(me, p_target);
  end if;
  return mid;
end $$;

-- cuánto te queda hoy
create or replace function public.my_limits()
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'plus', is_plus(auth.uid()),
    'swipes', (select count(*) from swipes where swiper = auth.uid() and created_at >= madrid_today()),
    'supers', (select count(*) from swipes where swiper = auth.uid() and super and created_at >= madrid_today()));
$$;

-- gente que te ha dado like y a la que aún no has contestado
create or replace function public.likes_count()
returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from swipes s
  where s.target = auth.uid() and s.liked
    and not exists (select 1 from swipes m where m.swiper = auth.uid() and m.target = s.swiper)
    and not exists (select 1 from blocks b where (b.blocker = auth.uid() and b.blocked = s.swiper) or (b.blocker = s.swiper and b.blocked = auth.uid()));
$$;
create or replace function public.likes_me()
returns setof public.profiles
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_plus(auth.uid()) then raise exception 'SOLO_PLUS'; end if;
  return query
    select p.* from swipes s join profiles p on p.id = s.swiper
    where s.target = auth.uid() and s.liked
      and not exists (select 1 from swipes m where m.swiper = auth.uid() and m.target = s.swiper)
      and not exists (select 1 from blocks b where (b.blocker = auth.uid() and b.blocked = s.swiper) or (b.blocker = s.swiper and b.blocked = auth.uid()))
    order by s.super desc, s.created_at desc
    limit 100;
end $$;

-- deshacer el último deslizamiento (si no hizo nexo y fue hace menos de 1 hora)
create or replace function public.undo_swipe()
returns uuid
language plpgsql security definer set search_path = public as $$
declare t uuid;
begin
  if not is_plus(auth.uid()) then raise exception 'SOLO_PLUS'; end if;
  select target into t from swipes where swiper = auth.uid() and created_at > now() - interval '1 hour' order by created_at desc limit 1;
  if t is null then raise exception 'No hay nada que deshacer'; end if;
  if exists (select 1 from matches where user_a = least(auth.uid(), t) and user_b = greatest(auth.uid(), t)) then
    raise exception 'Con esa persona ya tienes nexo: no se puede deshacer';
  end if;
  delete from swipes where swiper = auth.uid() and target = t;
  return t;
end $$;

revoke all on function public.is_plus(uuid), public.my_limits(), public.likes_count(), public.likes_me(), public.undo_swipe(),
  public.swipe(uuid, boolean, boolean) from public, anon;
grant execute on function public.is_plus(uuid), public.my_limits(), public.likes_count(), public.likes_me(), public.undo_swipe(),
  public.swipe(uuid, boolean, boolean) to authenticated;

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

-- =============================================================
--  QUEDADA RELÁMPAGO Y COMPAÑEROS HABITUALES
-- =============================================================
-- Convierte tu quedada en «relámpago»: empieza en menos de 3 horas y avisamos
-- al móvil a la gente de tu ciudad que hace ese deporte. Una al día como máximo.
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

-- Con cuántas quedadas has hecho deporte junto a cada persona (planes de dos y quedadas de grupo)
create or replace function public.partners(p_ids uuid[])
returns table (id uuid, n int)
language sql stable security definer set search_path = public as $$
  select u, (select count(distinct a.ref)::int from league_points a
             join league_points b on b.ref = a.ref and b.user_id = u and b.reason = 'quedada'
             where a.user_id = auth.uid() and a.reason = 'quedada')
  from unnest(p_ids[1:300]) u
  where u <> auth.uid();
$$;
revoke all on function public.partners(uuid[]) from public, anon;
grant execute on function public.partners(uuid[]) to authenticated;

-- =============================================================
--  ALERTAS DE QUEDADAS (cada uno elige qué quiere que le avisemos)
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

-- ---------- PERMISOS DE LA FUNCIÓN DE AVISOS ----------
-- La función "nexo-push" trabaja con la llave interna de Supabase
-- (service_role, que nunca sale de Supabase). Este proyecto no da
-- permisos automáticos, así que se los damos aquí.
grant usage on schema public to service_role;
-- =============================================================
--  NEXO · avisos de eventos sugeridos
--  - Alguien sugiere un evento  → aviso a las administradoras.
--  - Una administradora lo publica → aviso a quien lo sugirió.
--  - admin_todo(): cuántas cosas hay por revisar (para el numerito).
--  Se puede ejecutar varias veces sin problema.
-- =============================================================

create or replace function public.notify_push_event()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (TG_OP = 'INSERT' and NEW.status = 'pending')
     or (TG_OP = 'UPDATE' and OLD.status = 'pending' and NEW.status = 'ok' and NEW.created_by is not null) then
    perform net.http_post(
      url := 'https://lxoxdzkyvtfygrxquben.supabase.co/functions/v1/nexo-push',
      body := jsonb_build_object('table', 'events', 'id', NEW.id),
      headers := '{"Content-Type": "application/json"}'::jsonb);
  end if;
  return NEW;
exception when others then return NEW;
end $$;
revoke all on function public.notify_push_event() from public, anon, authenticated;
drop trigger if exists avisar_evento on public.events;
create trigger avisar_evento after insert or update of status on public.events
  for each row execute function public.notify_push_event();

-- lo pendiente de revisar (solo responde a administradoras)
create or replace function public.admin_todo()
returns jsonb
language sql stable security definer set search_path = public as $$
  select case when not is_admin() then null else jsonb_build_object(
    'events', (select count(*) from events where status = 'pending'),
    'verif',  (select count(*) from verifications where status = 'pending'),
    'photos', (select count(distinct photo_id) from qphoto_reports)) end
$$;
revoke all on function public.admin_todo() from public, anon;
grant execute on function public.admin_todo() to authenticated;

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

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;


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
