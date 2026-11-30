-- Banco do app das granjas. Rodar UMA vez no Supabase: SQL Editor > New query > colar > Run.
create table if not exists public.registros (
  id text primary key,
  dados jsonb not null,
  atualizado timestamptz not null default now()
);
create index if not exists registros_atualizado_idx on public.registros (atualizado);

create or replace function public.registros_toca() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.atualizado := now();
  return new;
end $$;

drop trigger if exists registros_toca on public.registros;
create trigger registros_toca before insert or update on public.registros
for each row execute function public.registros_toca();

alter table public.registros enable row level security;

drop policy if exists "app le" on public.registros;
drop policy if exists "app grava" on public.registros;
drop policy if exists "app altera" on public.registros;
create policy "app le" on public.registros for select to anon using (true);
create policy "app grava" on public.registros for insert to anon with check (true);
create policy "app altera" on public.registros for update to anon using (true) with check (true);

grant select, insert, update on public.registros to anon;
