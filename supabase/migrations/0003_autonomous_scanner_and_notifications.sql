-- VENOM AGENT by CANDLE MIND AI
-- Migration 0003: 24/7 Autonomous Cloud Scanner, Immutable Signal Ledger, & Future Telegram Outbox

-- 1. Extend Signals Table with Full Institutional Audit Fields & Immutability
alter table public.signals
  add column if not exists signal_code text unique,
  add column if not exists market_type text not null default 'FOREX' check (market_type in ('FOREX', 'SYNTHETIC', 'OTC')),
  add column if not exists entry_reference numeric(18,8),
  add column if not exists analysis_horizon text,
  add column if not exists technical_evidence jsonb not null default '{}'::jsonb,
  add column if not exists risk_warnings text[] not null default '{}',
  add column if not exists data_provider text not null default 'UNCONFIGURED',
  add column if not exists market_data_timestamp timestamptz not null default now(),
  add column if not exists dedup_key text unique,
  add column if not exists is_immutable boolean not null default true;

-- Allow all 5 classification tiers ('EXCEPTIONAL', 'STRONG', 'NORMAL', 'WEAK', 'WAIT') plus legacy 'WATCH'
do $$
begin
  if exists (
    select 1 from pg_constraint
    where conname = 'signals_tier_check' and conrelid = 'public.signals'::regclass
  ) then
    alter table public.signals drop constraint signals_tier_check;
  end if;
end $$;

alter table public.signals
  add constraint signals_tier_check
  check (tier in ('EXCEPTIONAL', 'STRONG', 'NORMAL', 'WEAK', 'WAIT', 'WATCH'));

-- Prevent modifying historical signal predictions after insertion
create or replace function public.prevent_signal_mutation()
returns trigger
language plpgsql
as $$
begin
  if old.direction is distinct from new.direction
     or old.tier is distinct from new.tier
     or old.entry_reference is distinct from new.entry_reference
     or old.predicted_at is distinct from new.predicted_at
     or old.target_close_at is distinct from new.target_close_at
     or old.technical_evidence is distinct from new.technical_evidence
     or old.data_provider is distinct from new.data_provider
     or old.market_data_timestamp is distinct from new.market_data_timestamp
     or old.model_version is distinct from new.model_version
  then
    raise exception 'VENOM_INTEGRITY_VIOLATION: Historical signal predictions are immutable.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_signal_mutation on public.signals;
create trigger trg_prevent_signal_mutation
  before update on public.signals
  for each row execute function public.prevent_signal_mutation();

-- 2. Extend Signal Outcomes for Multi-Dimensional Performance Attribution
alter table public.signal_outcomes
  add column if not exists instrument text,
  add column if not exists timeframe text,
  add column if not exists tier text,
  add column if not exists market_condition text;

-- 3. Extend Telegram Accounts for Strength-Based Notification Preferences
alter table public.telegram_accounts
  add column if not exists notify_exceptional boolean not null default true,
  add column if not exists notify_strong boolean not null default true,
  add column if not exists notify_normal boolean not null default true,
  add column if not exists notify_weak boolean not null default false,
  add column if not exists notify_founder_health boolean not null default false;

-- 4. Autonomous Scanner Configuration, Runs & Instrument Health
create table if not exists public.scanner_config (
  id text primary key default 'primary',
  status text not null default 'STOPPED' check (status in ('RUNNING', 'STOPPED', 'DEGRADED')),
  scan_interval_seconds integer not null default 60 check (scan_interval_seconds >= 15),
  active_instruments text[] not null default array['EUR/USD','GBP/USD','USD/JPY','AUD/USD','EUR/JPY','GBP/JPY','USD/CAD','EUR/GBP'],
  active_timeframes text[] not null default array['1m','5m','15m','1h'],
  otc_enabled boolean not null default false,
  data_provider_code text not null default 'NOT_CONFIGURED',
  last_successful_scan_at timestamptz,
  next_scheduled_scan_at timestamptz,
  worker_heartbeat_at timestamptz,
  worker_instance_id text,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.scanner_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null check (status in ('RUNNING', 'COMPLETED', 'DEGRADED', 'FAILED', 'PAUSED')),
  provider_status text not null,
  instruments_scanned integer not null default 0,
  opportunities_detected integer not null default 0,
  strong_signals_count integer not null default 0,
  weak_observations_count integer not null default 0,
  wait_decisions_count integer not null default 0,
  failed_data_requests integer not null default 0,
  duplicates_prevented integer not null default 0,
  data_unavailable_count integer not null default 0,
  error_summary text
);

create table if not exists public.scanner_instrument_status (
  id uuid primary key default gen_random_uuid(),
  instrument text not null,
  asset_class text not null check (asset_class in ('FOREX', 'SYNTHETIC', 'OTC')),
  timeframe text not null check (timeframe in ('1m', '5m', '15m', '1h')),
  data_status text not null check (data_status in ('VALID', 'DATA_UNAVAILABLE', 'STALE', 'PROVIDER_ERROR')),
  provider_code text not null,
  last_candle_at timestamptz,
  last_checked_at timestamptz not null default now(),
  last_signal_id uuid references public.signals(id),
  last_direction text,
  last_strength text,
  error_message text,
  unique (instrument, asset_class, timeframe)
);

-- 5. Modular Notification Outbox (Future Telegram Bot Ready, Disconnected by Default)
create table if not exists public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  signal_id uuid references public.signals(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  channel text not null check (channel in ('TELEGRAM', 'IN_APP')),
  signal_strength text,
  delivery_status text not null default 'DISCONNECTED_HOLD'
    check (delivery_status in ('QUEUED', 'DISCONNECTED_HOLD', 'SENT', 'SKIPPED_ENTITLEMENT', 'FAILED')),
  dedup_key text unique,
  payload jsonb not null default '{}'::jsonb,
  attempt_count integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

-- 6. Zero-Trust RLS Policies for New Scanner & Notification Tables
alter table public.scanner_config enable row level security;
alter table public.scanner_runs enable row level security;
alter table public.scanner_instrument_status enable row level security;
alter table public.notification_outbox enable row level security;

create policy "scanner_config_owner_only" on public.scanner_config
  for all using (public.is_owner(auth.uid()));

create policy "scanner_runs_owner_only" on public.scanner_runs
  for all using (public.is_owner(auth.uid()));

create policy "scanner_instrument_status_owner_or_entitled" on public.scanner_instrument_status
  for select using (public.is_owner(auth.uid()) or public.has_active_subscription(auth.uid()));

create policy "notification_outbox_own_or_owner" on public.notification_outbox
  for select using (auth.uid() = user_id or public.is_owner(auth.uid()));
