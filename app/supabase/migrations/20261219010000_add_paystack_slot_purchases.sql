-- Paystack slot purchases. Payment activation remains disabled by default.
alter table public.platform_billing_settings
  add column if not exists slot_price_kobo bigint not null default 0
    check (slot_price_kobo >= 0);

create table if not exists public.platform_payment_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  payment_reference text not null unique,
  slots_requested integer not null check (slots_requested between 1 and 10),
  amount_kobo bigint not null check (amount_kobo > 0),
  currency text not null default 'NGN' check (currency = 'NGN'),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  authorization_url text,
  access_code text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

alter table public.platform_payment_transactions enable row level security;
revoke all on public.platform_payment_transactions from public, anon, authenticated;
grant all on public.platform_payment_transactions to service_role;

create or replace function public.fulfill_platform_slot_purchase(p_reference text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.platform_payment_transactions%rowtype;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'Payment fulfilment is restricted to the verified server webhook.';
  end if;

  select * into v_payment
  from public.platform_payment_transactions
  where payment_reference = p_reference
  for update;

  if not found then
    raise exception 'Payment reference was not found.';
  end if;

  if v_payment.status = 'paid' then
    return jsonb_build_object('success', true, 'alreadyFulfilled', true);
  end if;

  if v_payment.status <> 'pending' then
    raise exception 'This payment is not awaiting fulfilment.';
  end if;

  update public.platform_payment_transactions
  set status = 'paid', paid_at = now()
  where id = v_payment.id;

  insert into public.platform_slot_credit_grants
    (user_id, credits_granted, source, payment_reference)
  values
    (v_payment.user_id, v_payment.slots_requested, 'paystack', v_payment.payment_reference)
  on conflict (payment_reference) do nothing;

  return jsonb_build_object(
    'success', true,
    'slotsGranted', v_payment.slots_requested,
    'userId', v_payment.user_id
  );
end;
$$;

revoke all on function public.fulfill_platform_slot_purchase(text) from public, anon, authenticated;
grant execute on function public.fulfill_platform_slot_purchase(text) to service_role;

create or replace function public.get_creator_slot_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_launched integer;
  v_extra integer;
  v_payments_enabled boolean;
  v_slot_price_kobo bigint;
begin
  if auth.uid() is null or not public.is_platform_email_verified() or public.is_platform_user_suspended() then
    raise exception 'Please sign in with an active creator account.';
  end if;

  select count(*) into v_launched
  from public.experiences
  where owner_id = auth.uid() and published_at is not null;

  select coalesce(sum(credits_granted), 0) into v_extra
  from public.platform_slot_credit_grants
  where user_id = auth.uid();

  select payments_enabled, slot_price_kobo
  into v_payments_enabled, v_slot_price_kobo
  from public.platform_billing_settings where id = 1;

  return jsonb_build_object(
    'freeSlots', 3,
    'launchedCount', v_launched,
    'extraSlots', v_extra,
    'availableSlots', greatest(0, 3 + v_extra - v_launched),
    'paymentsEnabled', coalesce(v_payments_enabled, false) and coalesce(v_slot_price_kobo, 0) > 0,
    'slotPriceKobo', coalesce(v_slot_price_kobo, 0)
  );
end;
$$;

revoke all on function public.get_creator_slot_status() from public, anon, authenticated;
grant execute on function public.get_creator_slot_status() to authenticated;

create or replace function public.get_platform_billing_settings()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_settings public.platform_billing_settings%rowtype;
begin
  if not public.is_platform_admin() then
    raise exception 'Platform administrator access is required.';
  end if;

  select * into v_settings
  from public.platform_billing_settings
  where id = 1;

  return jsonb_build_object(
    'paymentsEnabled', coalesce(v_settings.payments_enabled, false),
    'slotPriceKobo', coalesce(v_settings.slot_price_kobo, 0),
    'paymentProvider', v_settings.payment_provider
  );
end;
$$;

create or replace function public.update_platform_billing_settings(
  p_payments_enabled boolean,
  p_slot_price_kobo bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Platform administrator access is required.';
  end if;
  if p_slot_price_kobo is null or p_slot_price_kobo < 0 then
    raise exception 'The additional slot price must be zero or greater.';
  end if;
  if p_payments_enabled and p_slot_price_kobo <= 0 then
    raise exception 'Set a price greater than zero before enabling payments.';
  end if;

  update public.platform_billing_settings
  set payments_enabled = p_payments_enabled,
      slot_price_kobo = p_slot_price_kobo,
      updated_at = now()
  where id = 1;

  return jsonb_build_object(
    'success', true,
    'paymentsEnabled', p_payments_enabled,
    'slotPriceKobo', p_slot_price_kobo
  );
end;
$$;

revoke all on function public.get_platform_billing_settings() from public, anon, authenticated;
revoke all on function public.update_platform_billing_settings(boolean, bigint) from public, anon, authenticated;
grant execute on function public.get_platform_billing_settings() to authenticated;
grant execute on function public.update_platform_billing_settings(boolean, bigint) to authenticated;

create or replace function public.is_valid_compatibility_matrix(p_matrix jsonb)
returns boolean
language plpgsql
immutable
security definer
set search_path = ''
as $$
declare
  v_row integer;
  v_column integer;
  v_value jsonb;
  v_mirror jsonb;
  v_number numeric;
  v_mirror_number numeric;
begin
  if jsonb_typeof(p_matrix) is distinct from 'array' then
    return false;
  end if;
  if jsonb_array_length(p_matrix) <> 4 then
    return false;
  end if;

  for v_row in 0..3 loop
    if jsonb_typeof(p_matrix -> v_row) is distinct from 'array' then
      return false;
    end if;
    if jsonb_array_length(p_matrix -> v_row) <> 4 then
      return false;
    end if;

    for v_column in 0..3 loop
      v_value := p_matrix -> v_row -> v_column;
      v_mirror := p_matrix -> v_column -> v_row;
      if jsonb_typeof(v_value) is distinct from 'number'
        or jsonb_typeof(v_mirror) is distinct from 'number' then
        return false;
      end if;
      v_number := (v_value #>> '{}')::numeric;
      v_mirror_number := (v_mirror #>> '{}')::numeric;
      if v_number < 0 or v_number > 1
        or abs(v_number - v_mirror_number) > 0.000001 then
        return false;
      end if;
    end loop;
  end loop;

  return true;
end;
$$;

create or replace function public.enforce_experience_scoring_snapshot()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_question jsonb;
begin
  if new.status = 'published' then
    if jsonb_typeof(new.questions) is distinct from 'array' then
      raise exception 'Launched experiences must contain a question array.';
    end if;
    for v_question in
      select value from jsonb_array_elements(coalesce(new.questions, '[]'::jsonb))
    loop
      if not public.is_valid_compatibility_matrix(v_question -> 'compatibilityMatrix') then
        raise exception 'Every launched question must contain a valid, symmetric scoring matrix snapshot.';
      end if;
    end loop;
  end if;
  return new;
end;
$$;

revoke all on function public.is_valid_compatibility_matrix(jsonb) from public, anon, authenticated;
revoke all on function public.enforce_experience_scoring_snapshot() from public, anon, authenticated;
drop trigger if exists experiences_scoring_snapshot_guard on public.experiences;
create trigger experiences_scoring_snapshot_guard
before update of status, questions on public.experiences
for each row execute function public.enforce_experience_scoring_snapshot();

comment on table public.platform_payment_transactions is
  'Server-only Paystack transaction ledger. Never expose this table to browser clients.';
comment on column public.platform_billing_settings.slot_price_kobo is
  'Owner-configured price per additional launch slot in kobo. Zero disables checkout.';
