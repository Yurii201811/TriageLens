create extension if not exists pgcrypto;
create extension if not exists vector;

create table if not exists public.repositories (
  id bigint generated always as identity primary key,
  public_id text not null default concat(
    to_char(now() at time zone 'utc', 'YYYYMMDDHH24MISSMS'),
    '-',
    replace(gen_random_uuid()::text, '-', '')
  ) unique,
  full_name text not null unique,
  default_owner text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.triage_issues (
  id bigint generated always as identity primary key,
  public_id text not null default concat(
    to_char(now() at time zone 'utc', 'YYYYMMDDHH24MISSMS'),
    '-',
    replace(gen_random_uuid()::text, '-', '')
  ) unique,
  repository_id bigint not null references public.repositories(id) on delete cascade,
  github_issue_number integer not null,
  title text not null,
  author_login text not null,
  status text not null check (status in ('needs_review', 'draft_ready', 'approved', 'rejected')),
  risk text not null check (risk in ('low', 'medium', 'high')),
  severity text not null check (severity in ('s1', 's2', 's3', 's4')),
  summary text not null,
  embedding vector(1536),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(repository_id, github_issue_number)
);

create table if not exists public.triage_recommendations (
  id bigint generated always as identity primary key,
  triage_issue_id bigint not null references public.triage_issues(id) on delete cascade,
  provider_name text not null,
  recommendation text not null,
  draft_reply text not null,
  confidence integer not null check (confidence between 0 and 100),
  required_approval boolean not null default true,
  approved_at timestamptz,
  rejected_at timestamptz,
  created_at timestamptz not null default now(),
  check ((approved_at is null) or (rejected_at is null))
);

create table if not exists public.triage_review_gates (
  id bigint generated always as identity primary key,
  triage_issue_id bigint not null references public.triage_issues(id) on delete cascade,
  label text not null,
  owner text not null,
  status text not null check (status in ('passed', 'needs_review', 'blocked')),
  detail text not null,
  required boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(triage_issue_id, label)
);

create table if not exists public.eval_runs (
  id bigint generated always as identity primary key,
  name text not null,
  status text not null check (status in ('passing', 'watching', 'failing')),
  score integer not null check (score between 0 and 100),
  sample_size integer not null check (sample_size >= 0),
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

create table if not exists public.audit_events (
  id bigint generated always as identity primary key,
  triage_issue_id bigint references public.triage_issues(id) on delete set null,
  actor_id uuid,
  event_type text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.repositories enable row level security;
alter table public.triage_issues enable row level security;
alter table public.triage_recommendations enable row level security;
alter table public.triage_review_gates enable row level security;
alter table public.eval_runs enable row level security;
alter table public.audit_events enable row level security;

create index if not exists repositories_full_name_idx on public.repositories(full_name);
create index if not exists triage_issues_repository_status_idx on public.triage_issues(repository_id, status);
create index if not exists triage_issues_risk_created_idx on public.triage_issues(risk, created_at desc);
create index if not exists triage_recommendations_issue_idx on public.triage_recommendations(triage_issue_id);
create index if not exists triage_review_gates_issue_status_idx on public.triage_review_gates(triage_issue_id, status);
create index if not exists eval_runs_started_idx on public.eval_runs(started_at desc);
create index if not exists audit_events_issue_created_idx on public.audit_events(triage_issue_id, created_at desc);
create index if not exists triage_issues_embedding_idx
  on public.triage_issues using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);
