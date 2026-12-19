-- Run after both the standalone platform migration and the 20261219000000 experience expansion migration.
-- This is a schema/policy smoke check, not a substitute for testing with real customer accounts.

do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'experiences',
    'recipient_responses',
    'platform_questions',
    'platform_question_suggestions',
    'platform_reports',
    'platform_settings',
    'platform_user_controls',
    'platform_slot_credit_grants',
    'platform_billing_settings'
  ]
  loop
    if to_regclass('public.' || v_table) is null then
      raise exception 'Missing required table: %', v_table;
    end if;
    if not exists (
      select 1 from pg_class
      where oid = to_regclass('public.' || v_table)
        and relrowsecurity = true
    ) then
      raise exception 'Row Level Security is not enabled on: %', v_table;
    end if;
  end loop;

  if exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'experiences'
      and cmd = 'SELECT'
      and 'anon' = any(roles::text[])
  ) then
    raise exception 'Anonymous users must not have direct SELECT access to experiences.';
  end if;

  if exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'recipient_responses'
      and cmd = 'SELECT'
      and 'anon' = any(roles::text[])
  ) then
    raise exception 'Anonymous users must not have direct SELECT access to recipient responses.';
  end if;

  if has_table_privilege('anon', 'public.experiences', 'SELECT')
    or has_table_privilege('anon', 'public.experiences', 'INSERT')
    or has_table_privilege('anon', 'public.experiences', 'UPDATE')
    or has_table_privilege('anon', 'public.experiences', 'DELETE')
    or has_table_privilege('anon', 'public.recipient_responses', 'SELECT')
    or has_table_privilege('anon', 'public.recipient_responses', 'INSERT') then
    raise exception 'Anonymous direct table privileges are too broad.';
  end if;

  if has_table_privilege('authenticated', 'public.recipient_responses', 'INSERT')
    or has_table_privilege('authenticated', 'public.platform_settings', 'UPDATE')
    or has_table_privilege('authenticated', 'public.platform_user_controls', 'UPDATE') then
    raise exception 'Customer direct table privileges are too broad.';
  end if;

  if (select payments_enabled from public.platform_billing_settings where id = 1) is distinct from false then
    raise exception 'Payments must remain disabled during initial launch and testing.';
  end if;

  if not exists (select 1 from storage.buckets where id = 'experience-images' and public = true) then
    raise exception 'The public experience-images storage bucket is missing.';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Owners read experience images'
      and cmd = 'SELECT'
  ) then
    raise exception 'The owner image-read policy is missing; upsert and delete operations may fail.';
  end if;

  if to_regprocedure('public.get_public_experience(text)') is null
    or to_regprocedure('public.submit_experience_response(text,text,jsonb,text)') is null
    or to_regprocedure('public.get_customer_experience_results(uuid)') is null
    or to_regprocedure('public.publish_customer_experience(uuid)') is null
    or to_regprocedure('public.get_platform_admin_overview()') is null
    or to_regprocedure('public.archive_platform_experience(uuid)') is null
    or to_regprocedure('public.get_creator_slot_status()') is null
    or to_regprocedure('public.set_experience_participation(uuid,boolean)') is null
    or to_regprocedure('public.get_platform_admin_experience_detail(uuid)') is null
    or to_regprocedure('public.is_platform_email_verified()') is null then
    raise exception 'One or more required platform RPC functions are missing.';
  end if;

  if not has_function_privilege('anon', 'public.get_public_experience(text)', 'EXECUTE')
    or not has_function_privilege('anon', 'public.submit_experience_response(text,text,jsonb,text)', 'EXECUTE') then
    raise exception 'Anonymous recipient RPC permissions are missing.';
  end if;

  if not has_function_privilege('authenticated', 'public.get_customer_experience_results(uuid)', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.publish_customer_experience(uuid)', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.get_platform_admin_overview()', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.is_platform_admin()', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.is_platform_user_suspended()', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.is_platform_email_verified()', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.get_creator_slot_status()', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.set_experience_participation(uuid,boolean)', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.get_platform_admin_experience_detail(uuid)', 'EXECUTE') then
    raise exception 'Authenticated platform RPC permissions are missing.';
  end if;

  if has_function_privilege('anon', 'public.submit_recipient_response(text,jsonb,text)', 'EXECUTE')
    or has_function_privilege('anon', 'public.is_platform_email_verified()', 'EXECUTE')
    or has_function_privilege('anon', 'public.is_platform_admin()', 'EXECUTE')
    or has_function_privilege('anon', 'public.protect_experience_public_token()', 'EXECUTE')
    or has_function_privilege('anon', 'public.platform_set_updated_at()', 'EXECUTE')
    or has_function_privilege('anon', 'public.enforce_platform_registration_settings()', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.protect_experience_public_token()', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.platform_set_updated_at()', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.enforce_platform_registration_settings()', 'EXECUTE') then
    raise exception 'An internal or administrator helper function has excessive execute privileges.';
  end if;

  if has_function_privilege('anon', 'public.get_customer_experience_results(uuid)', 'EXECUTE')
    or has_function_privilege('anon', 'public.publish_customer_experience(uuid)', 'EXECUTE')
    or has_function_privilege('anon', 'public.get_platform_admin_overview()', 'EXECUTE')
    or has_function_privilege('anon', 'public.seed_platform_question_library(jsonb)', 'EXECUTE')
    or has_function_privilege('anon', 'public.review_platform_question_suggestion(uuid,text)', 'EXECUTE')
    or has_function_privilege('anon', 'public.upsert_platform_question(jsonb)', 'EXECUTE')
    or has_function_privilege('anon', 'public.delete_platform_question(text)', 'EXECUTE')
    or has_function_privilege('anon', 'public.archive_platform_experience(uuid)', 'EXECUTE')
    or has_function_privilege('anon', 'public.review_platform_report(uuid,text)', 'EXECUTE')
    or has_function_privilege('anon', 'public.set_customer_account_status(uuid,boolean)', 'EXECUTE')
    or has_function_privilege('anon', 'public.update_platform_settings(jsonb)', 'EXECUTE')
    or has_function_privilege('anon', 'public.is_platform_user_suspended()', 'EXECUTE')
    or has_function_privilege('anon', 'public.get_platform_admin_experience_detail(uuid)', 'EXECUTE')
    or has_function_privilege('anon', 'public.get_creator_slot_status()', 'EXECUTE')
    or has_function_privilege('anon', 'public.set_experience_participation(uuid,boolean)', 'EXECUTE')
    or has_function_privilege('anon', 'public.get_platform_billing_settings()', 'EXECUTE')
    or has_function_privilege('anon', 'public.update_platform_billing_settings(boolean,bigint)', 'EXECUTE') then
    raise exception 'A customer/admin-only RPC is executable by anon.';
  end if;
end;
$$;

do $$
begin
  if to_regclass('public.platform_payment_transactions') is null
    or to_regprocedure('public.fulfill_platform_slot_purchase(text)') is null
    or to_regprocedure('public.get_platform_billing_settings()') is null
    or to_regprocedure('public.update_platform_billing_settings(boolean,bigint)') is null
    or to_regprocedure('public.is_valid_compatibility_matrix(jsonb)') is null
    or not exists (select 1 from pg_trigger where tgname = 'experiences_scoring_snapshot_guard' and not tgisinternal) then
    raise exception 'Paystack slot purchase infrastructure is missing.';
  end if;

  if not (select relrowsecurity from pg_class where oid = 'public.platform_payment_transactions'::regclass)
    or not has_table_privilege('service_role', 'public.platform_payment_transactions', 'SELECT')
    or has_table_privilege('anon', 'public.platform_payment_transactions', 'SELECT')
    or has_table_privilege('authenticated', 'public.platform_payment_transactions', 'SELECT')
    or has_table_privilege('anon', 'public.platform_payment_transactions', 'INSERT')
    or has_table_privilege('authenticated', 'public.platform_payment_transactions', 'INSERT') then
    raise exception 'Browser roles must not access the payment transaction ledger.';
  end if;

  if has_function_privilege('anon', 'public.fulfill_platform_slot_purchase(text)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.fulfill_platform_slot_purchase(text)', 'EXECUTE')
    or not has_function_privilege('service_role', 'public.fulfill_platform_slot_purchase(text)', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.get_platform_billing_settings()', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.update_platform_billing_settings(boolean,bigint)', 'EXECUTE') then
    raise exception 'Payment fulfilment must be restricted to the service role.';
  end if;

  if (select payments_enabled from public.platform_billing_settings where id = 1) is distinct from false
    or (select slot_price_kobo from public.platform_billing_settings where id = 1) is distinct from 0 then
    raise exception 'Paystack must remain disabled and unpriced until explicitly activated.';
  end if;
end;
$$;

select 'Standalone platform schema smoke check passed.' as result;
