-- =============================================================
--  NEXO · gasolina compartida (añadido a viajes.sql)
--  Quien conduce pone lo que cuesta el viaje en coche (gasolina y
--  peajes, ida y vuelta). Se divide entre todos los que van en ese
--  coche, conductor incluido. Cada pasajero marca cuando ha pagado
--  (Bizum o en mano) y el conductor lo ve.
--  Se puede ejecutar más de una vez sin problema.
-- =============================================================

alter table public.nt_people add column if not exists fuel_cost numeric(7, 2) not null default 0;
alter table public.nt_people add column if not exists fuel_paid boolean not null default false;
do $$ begin
  alter table public.nt_people add constraint nt_people_fuel_cost check (fuel_cost between 0 and 2000);
exception when duplicate_object then null; end $$;

-- si alguien deja de ir o de llevar coche, quienes iban con esa persona vuelven a buscar plaza (y su pago se reinicia)
create or replace function public.nt_fix_rides(p_trip uuid)
returns void language plpgsql security definer set search_path = public as $$
declare d record;
begin
  update nt_people r set ride_with = null, need_ride = true, fuel_paid = false
   where r.trip_id = p_trip and r.ride_with is not null
     and not exists (select 1 from nt_people d2 where d2.trip_id = p_trip and d2.user_id = r.ride_with and d2.status = 'going' and d2.seats > 0);
  for d in select user_id, seats from nt_people where trip_id = p_trip and seats > 0 loop
    update nt_people r set ride_with = null, need_ride = true, fuel_paid = false
     where r.trip_id = p_trip and r.ride_with = d.user_id
       and r.user_id in (select user_id from nt_people where trip_id = p_trip and ride_with = d.user_id order by updated_at desc offset d.seats);
  end loop;
  update nt_people set fuel_cost = 0 where trip_id = p_trip and seats = 0 and fuel_cost <> 0;
end $$;

-- el viaje completo, ahora con la gasolina de cada coche
create or replace function public.nt_trip(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare t nt_trips;
begin
  perform nt_need_profile();
  select * into t from nt_trips where id = p_id;
  if t.id is null or nt_role(t.id) is null then return null; end if;
  return nt_trip_json(t) || jsonb_build_object(
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', p.user_id, 'name', pr.name, 'city', pr.city, 'role', p.role, 'status', p.status,
        'distance', p.distance, 'registered', p.registered, 'room', p.room, 'seats', p.seats, 'need_ride', p.need_ride, 'ride_with', p.ride_with,
        'fuel_cost', p.fuel_cost, 'fuel_paid', p.fuel_paid)
      order by p.role = 'owner' desc, p.status, p.joined_at)
      from nt_people p join nt_profiles pr on pr.id = p.user_id where p.trip_id = t.id), '[]'::jsonb),
    'plan_list', coalesce((select jsonb_agg(jsonb_build_object('id', pl.id, 'day', pl.day, 'at_time', to_char(pl.at_time, 'HH24:MI'), 'title', pl.title,
        'place', pl.place, 'kind', pl.kind, 'note', pl.note, 'price', pl.price, 'by', pr.name,
        'mine_edit', pl.created_by = auth.uid() or t.owner = auth.uid(),
        'joined', exists (select 1 from nt_plan_people x where x.plan_id = pl.id and x.user_id = auth.uid()),
        'count', (select count(*) from nt_plan_people x where x.plan_id = pl.id),
        'who', coalesce((select jsonb_agg(q.name order by x.at) from nt_plan_people x join nt_profiles q on q.id = x.user_id where x.plan_id = pl.id), '[]'::jsonb))
      order by pl.day, pl.at_time nulls first, pl.created_at)
      from nt_plans pl left join nt_profiles pr on pr.id = pl.created_by where pl.trip_id = t.id), '[]'::jsonb));
end $$;

-- coger plaza en el coche de alguien (p_driver nulo = dejar la plaza); al cambiar de coche, el pago empieza de cero
create or replace function public.nt_ride(p_id uuid, p_driver uuid)
returns void language plpgsql security definer set search_path = public as $$
declare m nt_people; d nt_people;
begin
  perform nt_need_profile();
  select * into m from nt_people where trip_id = p_id and user_id = auth.uid();
  if m.user_id is null or m.status <> 'going' then raise exception 'Primero dinos que vas'; end if;
  if p_driver is null then
    update nt_people set ride_with = null, need_ride = true, fuel_paid = false, updated_at = now() where trip_id = p_id and user_id = auth.uid();
    return;
  end if;
  if m.seats > 0 then raise exception 'Llevas tu propio coche'; end if;
  select * into d from nt_people where trip_id = p_id and user_id = p_driver for update;
  if d.user_id is null or d.status <> 'going' or d.seats = 0 or d.user_id = auth.uid() then raise exception 'Ese coche ya no está disponible'; end if;
  if (select count(*) from nt_people where trip_id = p_id and ride_with = p_driver and user_id <> auth.uid()) >= d.seats then
    raise exception 'Ese coche ya está lleno';
  end if;
  update nt_people set ride_with = p_driver, need_ride = false, fuel_paid = (m.ride_with = p_driver and m.fuel_paid), updated_at = now()
   where trip_id = p_id and user_id = auth.uid();
end $$;

-- quien conduce pone lo que cuesta el coche (gasolina y peajes, ida y vuelta)
create or replace function public.nt_fuel(p_id uuid, p_cost numeric)
returns void language plpgsql security definer set search_path = public as $$
declare m nt_people;
begin
  perform nt_need_profile(); perform nt_need_member(p_id);
  select * into m from nt_people where trip_id = p_id and user_id = auth.uid();
  if m.seats = 0 or m.status <> 'going' then raise exception 'Solo quien lleva coche puede poner la gasolina'; end if;
  if p_cost is null or p_cost < 0 or p_cost > 2000 then raise exception 'Pon una cantidad entre 0 y 2.000 €'; end if;
  update nt_people set fuel_cost = round(p_cost, 2), updated_at = now() where trip_id = p_id and user_id = auth.uid();
end $$;

-- marcar un pago: el pasajero (lo suyo) o el conductor (los de su coche)
create or replace function public.nt_fuel_paid(p_id uuid, p_rider uuid, p_paid boolean)
returns void language plpgsql security definer set search_path = public as $$
declare r nt_people;
begin
  perform nt_need_profile(); perform nt_need_member(p_id);
  select * into r from nt_people where trip_id = p_id and user_id = p_rider;
  if r.user_id is null or r.ride_with is null then raise exception 'Esa persona no va en ningún coche'; end if;
  if auth.uid() <> r.user_id and auth.uid() <> r.ride_with then raise exception 'Solo quien paga o quien conduce puede marcarlo'; end if;
  update nt_people set fuel_paid = coalesce(p_paid, false) where trip_id = p_id and user_id = p_rider;
end $$;

do $$ declare f text; begin
  foreach f in array array['nt_fix_rides(uuid)', 'nt_trip(uuid)', 'nt_ride(uuid, uuid)', 'nt_fuel(uuid, numeric)', 'nt_fuel_paid(uuid, uuid, boolean)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['nt_trip(uuid)', 'nt_ride(uuid, uuid)', 'nt_fuel(uuid, numeric)', 'nt_fuel_paid(uuid, uuid, boolean)'] loop
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
