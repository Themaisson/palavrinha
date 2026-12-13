-- Script de criação da tabela de perfis e Rank Geral da Comunidade (Supabase Postgres)
-- Revisado com RLS ativado e sem comandos destrutivos.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  gamertag text not null unique,
  points integer not null default 0 check (points >= 0),
  played integer not null default 0 check (played >= 0),
  wins integer not null default 0 check (wins >= 0),
  streak integer not null default 0 check (streak >= 0),
  best_streak integer not null default 0 check (best_streak >= 0),
  updated_at timestamptz not null default now()
);

-- Índice para ordenar o Rank Geral rapidamente
create index if not exists idx_profiles_points_desc on public.profiles (points desc);

-- Ativa Row Level Security (RLS)
alter table public.profiles enable row level security;

-- Qualquer pessoa pode visualizar o Rank Geral (somente leitura pública)
create policy "Leitura publica do Rank Geral"
  on public.profiles
  for select
  using (true);

-- Usuário autenticado só pode criar o próprio perfil
create policy "Usuario cria proprio perfil"
  on public.profiles
  for insert
  to authenticated
  with check (auth.uid() = id);

-- Usuário autenticado só pode atualizar a própria pontuação e gamertag
create policy "Usuario atualiza proprio perfil"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Bloqueia exclusão direta pelo cliente (usuário não apaga perfil de outros)
create policy "Usuario remove apenas proprio perfil"
  on public.profiles
  for delete
  to authenticated
  using (auth.uid() = id);
