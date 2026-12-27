-- Da eseguire una volta nel database (Supabase > SQL Editor)
create table if not exists public.nexora_ordini (
  id bigint generated always as identity primary key,
  creato timestamptz not null default now(),
  stato text not null default 'nuovo',
  dati jsonb not null
);
create table if not exists public.nexora_magazzino (
  id bigint generated always as identity primary key,
  creato timestamptz not null default now(),
  ingrediente text not null,
  quantita numeric not null  -- grammi (negativo = rettifica)
);
-- Nessun accesso dal browser: legge e scrive solo il server, con la chiave segreta
alter table public.nexora_ordini enable row level security;
alter table public.nexora_magazzino enable row level security;
revoke all on public.nexora_ordini, public.nexora_magazzino from anon, authenticated;
grant select, insert, update on public.nexora_ordini, public.nexora_magazzino to service_role;

-- Account dei clienti (password salvata solo come impronta scrypt)
create table if not exists public.nexora_clienti (
  id bigint generated always as identity primary key,
  creato timestamptz not null default now(),
  email text not null unique,
  nome text not null,
  password text not null
);
alter table public.nexora_clienti enable row level security;
revoke all on public.nexora_clienti from anon, authenticated;
grant select, insert, delete on public.nexora_clienti to service_role;
alter table public.nexora_clienti add column if not exists verificata boolean not null default false;
grant update on public.nexora_clienti to service_role;
create index if not exists nexora_ordini_cliente on public.nexora_ordini ((dati->>'clienteId'));
