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
