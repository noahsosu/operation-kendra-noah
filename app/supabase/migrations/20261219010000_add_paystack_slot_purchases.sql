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

comment on table public.platform_payment_transactions is
  'Server-only Paystack transaction ledger. Never expose this table to browser clients.';
comment on column public.platform_billing_settings.slot_price_kobo is
  'Owner-configured price per additional launch slot in kobo. Zero disables checkout.';
