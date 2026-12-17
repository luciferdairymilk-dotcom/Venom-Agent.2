-- VENOM AGENT by CANDLE MIND AI
-- Migration 0002: Zero-Trust Row Level Security (RLS) Policies

create or replace function public.is_owner(uid uuid)
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.roles r
    where r.user_id = uid and r.role = 'OWNER'
  );
$$;

create or replace function public.has_active_subscription(uid uuid)
returns boolean
language sql
stable
security definer
as $$
  select public.is_owner(uid) or exists (
    select 1 from public.subscriptions s
    where s.user_id = uid
      and s.status = 'ACTIVE'
      and s.expires_at > now()
  );
$$;

alter table public.profiles enable row level security;
alter table public.roles enable row level security;
alter table public.plans enable row level security;
alter table public.payments enable row level security;
alter table public.activation_keys enable row level security;
alter table public.subscriptions enable row level security;
alter table public.telegram_accounts enable row level security;
alter table public.platforms enable row level security;
alter table public.platform_integrations enable row level security;
alter table public.market_providers enable row level security;
alter table public.market_candles enable row level security;
alter table public.market_features enable row level security;
alter table public.signals enable row level security;
alter table public.signal_outcomes enable row level security;
alter table public.historical_patterns enable row level security;
alter table public.backtests enable row level security;
alter table public.performance_reports enable row level security;
alter table public.notifications enable row level security;
alter table public.ad_campaigns enable row level security;
alter table public.audit_logs enable row level security;
alter table public.system_settings enable row level security;

-- Profiles: user reads/updates own basic profile; OWNER reads all
create policy "profiles_select_own_or_owner" on public.profiles
  for select using (auth.uid() = id or public.is_owner(auth.uid()));
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id)
  with check (auth.uid() = id);

-- Roles: read own role or OWNER
create policy "roles_select" on public.roles
  for select using (auth.uid() = user_id or public.is_owner(auth.uid()));
create policy "roles_owner_manage" on public.roles
  for all using (public.is_owner(auth.uid()));

-- Plans: public read active plans, OWNER manages
create policy "plans_public_read" on public.plans
  for select using (is_active = true or public.is_owner(auth.uid()));
create policy "plans_owner_write" on public.plans
  for all using (public.is_owner(auth.uid()));

-- Payments: customer inserts only PENDING_APPROVAL for self; never approves own payment
create policy "payments_select_own_or_owner" on public.payments
  for select using (auth.uid() = user_id or public.is_owner(auth.uid()));
create policy "payments_insert_pending_own" on public.payments
  for insert with check (
    auth.uid() = user_id
    and status = 'PENDING_APPROVAL'
    and reviewed_by is null
  );
create policy "payments_owner_review" on public.payments
  for update using (public.is_owner(auth.uid()));

-- Subscriptions & Activation Keys: read own, write via server/OWNER only
create policy "subscriptions_select_own_or_owner" on public.subscriptions
  for select using (auth.uid() = user_id or public.is_owner(auth.uid()));
create policy "subscriptions_owner_manage" on public.subscriptions
  for all using (public.is_owner(auth.uid()));

create policy "activation_keys_select_own_or_owner" on public.activation_keys
  for select using (auth.uid() = issued_to_user_id or public.is_owner(auth.uid()));
create policy "activation_keys_owner_manage" on public.activation_keys
  for all using (public.is_owner(auth.uid()));

-- Telegram Accounts: customer manages own record
create policy "telegram_own" on public.telegram_accounts
  for all using (auth.uid() = user_id or public.is_owner(auth.uid()));

-- Public/Authenticated Intelligence & Platform Metadata
create policy "platforms_read" on public.platforms for select using (true);
create policy "platform_integrations_read" on public.platform_integrations for select using (true);
create policy "market_providers_read" on public.market_providers for select using (true);
create policy "market_candles_read" on public.market_candles for select using (auth.role() = 'authenticated');
create policy "market_features_read" on public.market_features for select using (auth.role() = 'authenticated');
create policy "signals_entitled_read" on public.signals
  for select using (tier = 'WATCH' or public.has_active_subscription(auth.uid()));
create policy "performance_reports_read" on public.performance_reports for select using (true);
create policy "backtests_read" on public.backtests for select using (auth.role() = 'authenticated');
create policy "notifications_own" on public.notifications
  for all using (auth.uid() = user_id or public.is_owner(auth.uid()));
create policy "ad_campaigns_read" on public.ad_campaigns for select using (is_active = true or public.is_owner(auth.uid()));
create policy "audit_logs_owner_only" on public.audit_logs for select using (public.is_owner(auth.uid()));
create policy "system_settings_owner_only" on public.system_settings for all using (public.is_owner(auth.uid()));
