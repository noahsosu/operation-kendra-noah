-- Run after 20261211010000_create_standalone_platform.sql.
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
    'platform_user_controls'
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
    or to_regprocedure('public.submit_recipient_response(text,jsonb,text)') is null
    or to_regprocedure('public.get_customer_experience_results(uuid)') is null
    or to_regprocedure('public.publish_customer_experience(uuid)') is null
    or to_regprocedure('public.get_platform_admin_overview()') is null
    or to_regprocedure('public.archive_platform_experience(uuid)') is null then
    raise exception 'One or more required platform RPC functions are missing.';
  end if;
end;
$$;

select 'Standalone platform schema smoke check passed.' as result;
