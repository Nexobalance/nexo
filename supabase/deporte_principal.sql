-- Nexo · Deporte principal elegido por cada persona
-- Copia TODO en Supabase > SQL Editor > New query > Run. Se puede ejecutar varias veces.

-- deporte principal que elige cada uno (da color a su tarjeta y sale el primero)
alter table public.profiles add column if not exists main_sport text check (main_sport is null or char_length(main_sport) <= 40);

notify pgrst, 'reload schema';
