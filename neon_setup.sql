-- Script de criação da tabela de jogadores e Rank Geral no Neon (Postgres)
-- Sem comandos destrutivos.

create table if not exists players (
  id bigserial primary key,
  gamertag varchar(20) not null unique,
  gamertag_lower varchar(20) not null unique,
  password_hash text not null,
  points integer not null default 0 check (points >= 0),
  played integer not null default 0 check (played >= 0),
  wins integer not null default 0 check (wins >= 0),
  streak integer not null default 0 check (streak >= 0),
  best_streak integer not null default 0 check (best_streak >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_players_points_desc on players (points desc);
