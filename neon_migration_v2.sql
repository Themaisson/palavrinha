-- Migração v2: E-mail obrigatório, Login Google, Foto de Perfil e Recuperação de Senha
-- Sem comandos destrutivos.

alter table players
  add column if not exists email text,
  add column if not exists email_lower text,
  add column if not exists google_id text,
  add column if not exists avatar_url text;

-- Garante que password_hash possa ser nulo para contas criadas apenas via Google
alter table players
  alter column password_hash drop not null;

create unique index if not exists idx_players_email_lower on players (email_lower) where email_lower is not null;
create unique index if not exists idx_players_google_id on players (google_id) where google_id is not null;

create table if not exists password_resets (
  id bigserial primary key,
  email_lower text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  used boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_password_resets_email on password_resets (email_lower, created_at desc);
