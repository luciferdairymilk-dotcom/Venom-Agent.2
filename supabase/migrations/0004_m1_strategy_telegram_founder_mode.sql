-- VENOM AGENT by CANDLE MIND AI
-- Migration 0004: M1 Strategy Comparison, Auth Signup Trigger, Seeds, & Founder-Only Telegram Mode

-- 1. Extend signals table with M1/HTF attribution & strategy metadata
alter table public.signals
  add column if not exists strategy_id text not null default 'M1_ENSEMBLE',
  add column if not exists htf_m5_bias text,
  add column if not exists htf_m15_bias text,
  add column if not exists session_name text,
  add column if not exists volatility_regime text,
  add column if not exists is_stale boolean not null default false;

-- 2. Strategy Out-of-Sample & Paper Evaluation Ledger
create table if not exists public.strategy_evaluations (
  id uuid primary key default gen_random_uuid(),
  strategy_id text not null,
  strategy_version text not null,
  evaluation_scope text not null check (evaluation_scope in ('IN_SAMPLE', 'OUT_OF_SAMPLE', 'FORWARD_PAPER')),
  instrument text not null default 'ALL',
  timeframe text not null default '1m',
  sample_size integer not null default 0,
  wins integer not null default 0,
  losses integer not null default 0,
  win_rate numeric(6,2) not null default 0,
  net_expectancy_r numeric(8,4) not null default 0,
  profit_factor numeric(8,4) not null default 0,
  max_drawdown_percent numeric(6,2) not null default 0,
  max_losing_streak integer not null default 0,
  assumed_spread_pips numeric(6,2) not null default 1.20,
  assumed_slippage_pips numeric(6,2) not null default 0.30,
  data_source text not null,
  created_at timestamptz not null default now()
);

alter table public.strategy_evaluations enable row level security;
create policy "strategy_evaluations_read_auth" on public.strategy_evaluations
  for select using (auth.role() = 'authenticated' or public.is_owner(auth.uid()));
create policy "strategy_evaluations_owner_write" on public.strategy_evaluations
  for all using (public.is_owner(auth.uid()));

-- 3. Extend telegram_accounts & scanner_config for Founder-Only Testing Mode
alter table public.telegram_accounts
  alter column notify_normal set default false;

alter table public.scanner_config
  add column if not exists active_strategy_id text not null default 'M1_LIQUIDITY_SWEEP',
  add column if not exists founder_only_mode boolean not null default true;

-- 4. Auto-Provision Profile & Role on Supabase Auth Signup
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  assigned_role text;
begin
  assigned_role := case
    when lower(coalesce(new.email, '')) = 'official.venom.ai@gmail.com' then 'OWNER'
    else 'CUSTOMER'
  end;

  insert into public.profiles (id, email, full_name, active_plan_code)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, ''), '@', 1)),
    case when assigned_role = 'OWNER' then 'founder_internal' else 'free_explorer' end
  )
  on conflict (id) do nothing;

  insert into public.roles (user_id, role)
  values (new.id, assigned_role)
  on conflict (user_id, role) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- 5. Enforce Founder-Only Signal Access While Testing Mode Is Active
drop policy if exists "signals_entitled_read" on public.signals;
create policy "signals_entitled_read" on public.signals
  for select using (
    public.is_owner(auth.uid())
    or (
      not coalesce((select founder_only_mode from public.scanner_config where id = 'primary'), true)
      and (
        tier in ('WAIT', 'WEAK', 'WATCH')
        or public.has_active_subscription(auth.uid())
      )
    )
  );

-- 6. Seed Default Plans, Platforms, & Primary M1 Scanner Config
insert into public.plans (code, name, description, price_pkr, price_usd, duration_days, ad_free, telegram_enabled, ai_explanations_enabled, is_active)
values
  ('free_explorer', 'Free Explorer', 'Market structure preview and watchlist access.', 0, 0, 0, false, false, false, true),
  ('pass_7_day', '7-Day Tactical Pass', 'Multi-pair FX scanner and Telegram signal alerts.', 2500, 9, 7, true, true, true, true),
  ('pro_30_day', 'Pro Intelligence (30D)', 'Full M1 intelligence, Gemini explanations, and Telegram alerts.', 7500, 27, 30, true, true, true, true),
  ('elite_30_day', 'Elite Quant (30D)', 'Priority M1 scanning and extended research.', 14500, 52, 30, true, true, true, true),
  ('annual_research', 'Annual Research Desk', '365-day institutional research desk access.', 120000, 430, 365, true, true, true, true)
on conflict (code) do nothing;

insert into public.platforms (slug, name, official_url, market_coverage, supported_timeframes)
values
  ('quotex', 'Quotex', 'https://qxbroker.com', 'Forex, Crypto, OTC (Unconfigured)', array['1m','5m','15m','1h']),
  ('pocket_option', 'Pocket Option', 'https://pocketoption.com', 'Forex, OTC (Unconfigured)', array['1m','5m','15m','1h']),
  ('deriv', 'Deriv', 'https://deriv.com', 'Forex, Synthetics, Commodities', array['1m','5m','15m','1h']),
  ('binomo', 'Binomo', 'https://binomo.com', 'Forex, Crypto', array['1m','5m','15m']),
  ('iq_option', 'IQ Option', 'https://iqoption.com', 'Forex, CFDs', array['1m','5m','15m','1h']),
  ('olymp_trade', 'Olymp Trade', 'https://olymptrade.com', 'Forex, Fixed Time', array['1m','5m','15m','1h'])
on conflict (slug) do nothing;

insert into public.scanner_config (
  id,
  status,
  scan_interval_seconds,
  active_instruments,
  active_timeframes,
  otc_enabled,
  data_provider_code,
  active_strategy_id,
  founder_only_mode
)
values (
  'primary',
  'STOPPED',
  60,
  array['EUR/USD','GBP/USD','USD/JPY','AUD/USD','EUR/JPY','GBP/JPY','USD/CAD','EUR/GBP'],
  array['1m'],
  false,
  'NOT_CONFIGURED',
  'M1_LIQUIDITY_SWEEP',
  true
)
on conflict (id) do nothing;
