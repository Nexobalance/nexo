-- Nexo · arreglo para borrar la cuenta
-- Copia TODO en Supabase > SQL Editor > New query > Run. Se puede ejecutar varias veces.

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
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
