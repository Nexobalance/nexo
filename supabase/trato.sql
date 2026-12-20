-- Nexo · Cómo quiere cada persona que la app le hable
-- f = en femenino, m = en masculino, n = en neutro (sin género)
-- Copia TODO en Supabase > SQL Editor > New query > Run. Se puede ejecutar varias veces.

alter table public.profiles add column if not exists trato text check (trato is null or trato in ('f', 'm', 'n'));

notify pgrst, 'reload schema';
