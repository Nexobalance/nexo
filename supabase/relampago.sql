-- Nexo · Quedada relámpago, niveles y compañeros habituales
-- Copia TODO este archivo en Supabase > SQL Editor > New query > Run. Se puede ejecutar varias veces.

alter table public.quedadas add column if not exists flash boolean not null default false;   -- quedada relámpago (avisa a gente cercana)


-- Lista de quedadas próximas (sin las de gente bloqueada)
drop function if exists public.list_quedadas();
create or replace function public.list_quedadas()
returns table (id uuid, host uuid, host_name text, host_photo text, sport text, at_utc timestamptz, when_label text, place text, city text,
               slots int, level int, note text, status text, members int, mine boolean, hosting boolean,
               lat double precision, lon double precision, series_id uuid, fixed boolean, host_verified boolean, duration_min int, flash boolean)
language sql stable security definer set search_path = public as $$
  select q.id, q.host, p.name, p.photo_path, q.sport, q.at_utc, q.when_label, q.place, q.city, q.slots, q.level, q.note, q.status,
         (select count(*)::int from quedada_members x where x.quedada_id = q.id),
         exists (select 1 from quedada_members x where x.quedada_id = q.id and x.user_id = auth.uid()),
         q.host = auth.uid(), q.lat, q.lon, q.series_id,
         q.series_id is not null and exists (select 1 from series_members sm where sm.series_id = q.series_id and sm.user_id = auth.uid()),
         coalesce(p.verified, false), q.duration_min, q.flash
  from quedadas q join profiles p on p.id = q.host
  where not is_blocked(q.host, auth.uid())
    and ((q.status = 'open' and q.at_utc > now() - interval '3 hours')
         or (q.status <> 'cancelled' and q.at_utc > now() - interval '7 days'
             and exists (select 1 from quedada_members x where x.quedada_id = q.id and x.user_id = auth.uid())))
  order by q.at_utc
  limit 200;
$$;
revoke all on function public.list_quedadas() from public, anon;
grant execute on function public.list_quedadas() to authenticated;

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

notify pgrst, 'reload schema';
