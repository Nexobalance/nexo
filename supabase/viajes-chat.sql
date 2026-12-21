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
