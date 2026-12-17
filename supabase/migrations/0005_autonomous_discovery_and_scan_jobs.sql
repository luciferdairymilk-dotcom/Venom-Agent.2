-- VENOM AGENT by CANDLE MIND AI
-- Migration 0005: Dynamic Market Discovery Registry, Background Manual Scan Jobs & Restart Recovery

-- 1. Extend scanner_config with restart recovery & discovery counters
alter table public.scanner_config
  add column if not exists paused_by_founder boolean not null default false,
  add column if not exists last_discovery_at timestamptz,
  add column if not exists discovered_forex_count integer not null default 0,
  add column if not exists discovered_otc_count integer not null default 0;

-- 2. Extend scanner_instrument_status check to allow INSUFFICIENT_HISTORY and UNSUPPORTED_INSTRUMENT
do $$
begin
  if exists (
    select 1 from pg_constraint
    where conname = 'scanner_instrument_status_data_status_check'
      and conrelid = 'public.scanner_instrument_status'::regclass
  ) then
    alter table public.scanner_instrument_status drop constraint scanner_instrument_status_data_status_check;
  end if;
end $$;

alter table public.scanner_instrument_status
  add constraint scanner_instrument_status_data_status_check
  check (data_status in ('VALID', 'DATA_UNAVAILABLE', 'STALE', 'PROVIDER_ERROR', 'INSUFFICIENT_HISTORY', 'UNSUPPORTED_INSTRUMENT'));

-- 3. Dynamically Discovered Supported Instruments Registry
create table if not exists public.discovered_instruments (
  id uuid primary key default gen_random_uuid(),
  instrument text not null,
  asset_class text not null check (asset_class in ('FOREX', 'SYNTHETIC', 'OTC')),
  provider_code text not null,
  is_supported boolean not null default true,
  status text not null default 'ACTIVE',
  last_verified_at timestamptz not null default now(),
  last_error text,
  unique (instrument, asset_class, provider_code)
);

alter table public.discovered_instruments enable row level security;
create policy "discovered_instruments_owner_write" on public.discovered_instruments
  for all using (public.is_owner(auth.uid()));
create policy "discovered_instruments_auth_read" on public.discovered_instruments
  for select using (auth.role() = 'authenticated' or public.is_owner(auth.uid()));

-- 4. Persistent Background Manual Full-Market Scan Jobs
create table if not exists public.scan_jobs (
  id uuid primary key default gen_random_uuid(),
  scan_code text not null unique,
  scope text not null check (scope in ('ALL', 'FOREX', 'OTC')),
  trigger_type text not null check (trigger_type in ('MANUAL_TELEGRAM', 'MANUAL_API', 'CONTINUOUS_AUTO')),
  requested_by text not null,
  status text not null check (status in ('QUEUED', 'RUNNING', 'COMPLETED', 'DEGRADED', 'FAILED')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  total_discovered integer not null default 0,
  analyzed_count integer not null default 0,
  unavailable_count integer not null default 0,
  rejected_count integer not null default 0,
  exceptional_count integer not null default 0,
  strong_count integer not null default 0,
  normal_count integer not null default 0,
  weak_count integer not null default 0,
  wait_count integer not null default 0,
  forex_provider_health text not null default 'NOT_CONFIGURED',
  otc_provider_health text not null default 'DATA_UNAVAILABLE',
  data_freshness_summary text not null default 'PENDING',
  unavailable_details jsonb not null default '[]'::jsonb,
  rejected_details jsonb not null default '[]'::jsonb,
  error_summary text
);

alter table public.scan_jobs enable row level security;
create policy "scan_jobs_owner_only" on public.scan_jobs
  for all using (public.is_owner(auth.uid()));
