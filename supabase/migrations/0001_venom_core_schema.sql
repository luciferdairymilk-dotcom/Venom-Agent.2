-- VENOM AGENT by CANDLE MIND AI
-- Migration 0001: Core SaaS, Intelligence, Platform, Payment & Audit Schema

create extension if not exists "pgcrypto";

-- 1. Profiles & Roles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  active_plan_code text not null default 'free_explorer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('CUSTOMER', 'OWNER', 'ANALYST')),
  assigned_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

-- 2. Plans & Subscriptions
create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text not null,
  price_pkr integer not null check (price_pkr >= 0),
  price_usd numeric(10,2) not null check (price_usd >= 0),
  duration_days integer not null check (duration_days >= 0),
  ad_free boolean not null default false,
  telegram_enabled boolean not null default false,
  ai_explanations_enabled boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid not null references public.plans(id),
  provider text not null check (provider in ('NAYAPAY', 'EASYPAISA', 'JAZZCASH', 'BANK_TRANSFER', 'GATEWAY')),
  receiving_account text not null,
  amount_pkr integer not null check (amount_pkr > 0),
  transaction_reference text not null,
  proof_storage_path text,
  status text not null default 'PENDING_APPROVAL' check (status in ('PENDING_APPROVAL', 'APPROVED', 'REJECTED')),
  reviewed_by uuid references public.profiles(id),
  review_note text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (provider, transaction_reference)
);

create table if not exists public.activation_keys (
  id uuid primary key default gen_random_uuid(),
  key_hash text not null unique,
  key_prefix text not null,
  plan_id uuid not null references public.plans(id),
  issued_to_user_id uuid references public.profiles(id),
  payment_id uuid unique references public.payments(id),
  duration_days integer not null check (duration_days > 0),
  status text not null default 'ISSUED' check (status in ('ISSUED', 'ACTIVATED', 'EXPIRED', 'REVOKED')),
  activated_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid not null references public.plans(id),
  payment_id uuid references public.payments(id),
  activation_key_id uuid references public.activation_keys(id),
  status text not null check (status in ('ACTIVE', 'EXPIRED', 'REVOKED')),
  starts_at timestamptz not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Telegram Accounts
create table if not exists public.telegram_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  telegram_numeric_id bigint unique,
  link_token_hash text,
  link_token_expires_at timestamptz,
  is_verified boolean not null default false,
  notify_signals boolean not null default true,
  notify_market_alerts boolean not null default true,
  notify_expiry_warnings boolean not null default true,
  linked_at timestamptz,
  updated_at timestamptz not null default now()
);

-- 4. Platforms & Integrations
create table if not exists public.platforms (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  official_url text not null,
  market_coverage text not null,
  supported_timeframes text[] not null default array['1m','5m','15m','1h'],
  created_at timestamptz not null default now()
);

create table if not exists public.platform_integrations (
  id uuid primary key default gen_random_uuid(),
  platform_id uuid not null unique references public.platforms(id) on delete cascade,
  integration_type text not null,
  authorized_data_available boolean not null default false,
  status_label text not null check (status_label in (
    'OFFICIAL API VERIFIED',
    'AUTHORIZED DATA AVAILABLE',
    'SIGNALS ONLY',
    'RESEARCH ONLY',
    'NOT CONFIGURED',
    'UNAVAILABLE'
  )),
  verification_notes text not null default '',
  available_features text[] not null default '{}',
  updated_at timestamptz not null default now()
);

-- 5. Market Data Providers, Candles & Features
create table if not exists public.market_providers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  asset_class text not null check (asset_class in ('FOREX', 'SYNTHETIC', 'OTC')),
  is_configured boolean not null default false,
  status text not null check (status in ('ACTIVE', 'NOT_CONFIGURED', 'OUTAGE', 'DEGRADED')),
  last_heartbeat_at timestamptz
);

create table if not exists public.market_candles (
  id bigint generated always as identity primary key,
  provider_code text not null,
  instrument text not null,
  asset_class text not null check (asset_class in ('FOREX', 'SYNTHETIC', 'OTC')),
  timeframe text not null check (timeframe in ('1m', '5m', '15m', '1h')),
  candle_time timestamptz not null,
  open_price numeric(18,8) not null,
  high_price numeric(18,8) not null,
  low_price numeric(18,8) not null,
  close_price numeric(18,8) not null,
  volume numeric(18,4) not null default 0,
  validation_status text not null default 'VALID',
  unique (provider_code, instrument, asset_class, timeframe, candle_time)
);

create table if not exists public.market_features (
  id uuid primary key default gen_random_uuid(),
  instrument text not null,
  timeframe text not null,
  candle_time timestamptz not null,
  atr_14 numeric(18,8) not null,
  body_wick_ratio numeric(8,4) not null,
  structure_bias text not null,
  detected_patterns text[] not null default '{}',
  htf_confluence text not null,
  created_at timestamptz not null default now()
);

-- 6. Signals, Outcomes, Historical Memory, Backtests & Performance
create table if not exists public.signals (
  id uuid primary key default gen_random_uuid(),
  instrument text not null,
  asset_class text not null check (asset_class in ('FOREX', 'SYNTHETIC', 'OTC')),
  timeframe text not null check (timeframe in ('1m', '5m', '15m', '1h')),
  direction text not null check (direction in ('UP', 'DOWN', 'WAIT')),
  tier text not null check (tier in ('WATCH', 'NORMAL', 'STRONG', 'EXCEPTIONAL')),
  evidence_summary text not null,
  ai_narrative text,
  model_version text not null,
  predicted_at timestamptz not null default now(),
  target_close_at timestamptz not null
);

create table if not exists public.signal_outcomes (
  id uuid primary key default gen_random_uuid(),
  signal_id uuid not null unique references public.signals(id) on delete cascade,
  verification_type text not null check (verification_type in ('BACKTEST', 'PAPER_TRADING', 'VERIFIED_LIVE')),
  outcome text not null check (outcome in ('WIN', 'LOSS', 'NEUTRAL', 'PENDING')),
  payout_adjusted_return numeric(10,4) not null default 0,
  evaluated_at timestamptz not null default now()
);

create table if not exists public.historical_patterns (
  id uuid primary key default gen_random_uuid(),
  instrument text not null,
  timeframe text not null,
  pattern_signature text not null,
  structure_context text not null,
  sample_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.backtests (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references public.profiles(id),
  instrument text not null,
  timeframe text not null,
  reporting_period text not null,
  sample_size integer not null check (sample_size >= 0),
  win_rate numeric(6,2) not null,
  payout_expectancy numeric(8,4) not null,
  max_drawdown numeric(6,2) not null,
  max_losing_streak integer not null,
  data_source text not null,
  methodology text not null,
  model_version text not null,
  outcome_rules text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.performance_reports (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('HISTORICAL_BACKTEST', 'FORWARD_PAPER', 'VERIFIED_LIVE')),
  reporting_period text not null,
  sample_size integer not null default 0,
  total_signals integer not null default 0,
  win_rate numeric(6,2),
  payout_expectancy numeric(8,4),
  max_drawdown numeric(6,2),
  max_losing_streak integer,
  data_source text not null,
  methodology text not null,
  model_version text not null,
  outcome_rules text not null,
  created_at timestamptz not null default now()
);

-- 7. Notifications, Advertising, Audit Logs & System Settings
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  channel text not null check (channel in ('IN_APP', 'TELEGRAM')),
  title text not null,
  body text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.ad_campaigns (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  placement text not null,
  sponsor_name text not null,
  target_url text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  impressions bigint not null default 0,
  clicks bigint not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id),
  action text not null,
  target_type text not null,
  target_id text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.system_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
