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
  and (plan is null or plan->>'status' = 'pending')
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
  if msg.id is null or auth.uid() not in (m.user_a, m.user_b) or msg.sender = auth.uid() or msg.plan is null then
    raise exception 'no permitido';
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
  delete from storage.objects where bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text;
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

-- ---------- PERMISOS DE LA FUNCIÓN DE AVISOS ----------
-- La función "nexo-push" trabaja con la llave interna de Supabase
-- (service_role, que nunca sale de Supabase). Este proyecto no da
-- permisos automáticos, así que se los damos aquí.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
