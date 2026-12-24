-- Outils gratuits (24/12/2026) : compteurs d'usage et contacts consentants.
-- Les e-mails et IP ne sont stockés qu'en empreinte dans gabriel_free_tool_runs.
-- Accès réservé au serveur (clé de service) : RLS activée, aucun droit public.

create table if not exists public.gabriel_free_tool_runs (
  id          bigserial primary key,
  tool        text        not null,
  day         date        not null,
  email_hash  text        not null,
  ip_hash     text        not null,
  target      text        not null default '',
  created_at  timestamptz not null default now()
);
create index if not exists gabriel_free_tool_runs_tool_day_idx   on public.gabriel_free_tool_runs (tool, day);
create index if not exists gabriel_free_tool_runs_email_day_idx  on public.gabriel_free_tool_runs (tool, day, email_hash);
create index if not exists gabriel_free_tool_runs_ip_day_idx     on public.gabriel_free_tool_runs (tool, day, ip_hash);

create table if not exists public.gabriel_free_tool_leads (
  email        text primary key,
  tool         text        not null,
  consent_at   timestamptz not null,
  consent_text text        not null,
  unsubscribed_at timestamptz
);

alter table public.gabriel_free_tool_runs  enable row level security;
alter table public.gabriel_free_tool_leads enable row level security;
revoke all on public.gabriel_free_tool_runs  from anon, authenticated;
revoke all on public.gabriel_free_tool_leads from anon, authenticated;
