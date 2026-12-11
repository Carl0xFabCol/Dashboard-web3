-- Chainboard: preferencias de cada usuario.
-- Pégalo una vez en Supabase -> SQL Editor -> New query -> Run.
-- Se puede ejecutar varias veces sin romper nada.

create table if not exists public.user_settings (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  settings   jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Límite de tamaño para que nadie use la tabla como almacén (plan gratuito: 500 MB).
alter table public.user_settings
  drop constraint if exists user_settings_size;
alter table public.user_settings
  add constraint user_settings_size check (pg_column_size(settings) < 32768);

-- Seguridad a nivel de fila: cada usuario solo ve y cambia su propia fila.
alter table public.user_settings enable row level security;

drop policy if exists "leer mis ajustes" on public.user_settings;
create policy "leer mis ajustes" on public.user_settings
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "crear mis ajustes" on public.user_settings;
create policy "crear mis ajustes" on public.user_settings
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "cambiar mis ajustes" on public.user_settings;
create policy "cambiar mis ajustes" on public.user_settings
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "borrar mis ajustes" on public.user_settings;
create policy "borrar mis ajustes" on public.user_settings
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Los anónimos no tienen ningún permiso.
revoke all on public.user_settings from anon;
grant select, insert, update, delete on public.user_settings to authenticated;

-- Borrar mi cuenta: cada usuario puede eliminar su propia cuenta y sus datos (RGPD).
create or replace function public.delete_my_account()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.users where id = (select auth.uid());
$$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
