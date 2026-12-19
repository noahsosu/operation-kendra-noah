-- Connection Theory expansion: individual/group experiences, respondent identity,
-- permanent launch slots, controlled participation and immediate result payloads.
-- Additive migration. Does not modify the original demo submissions tables.

alter table public.experiences
  add column if not exists experience_mode text not null default 'individual'
    check (experience_mode in ('individual', 'group')),
  add column if not exists participation_open boolean not null default true;

alter table public.recipient_responses
  add column if not exists respondent_name text not null default 'Participant';

-- A launched experience consumes its lifetime slot permanently. Only drafts
-- may be deleted by their owner; admin archival does not restore a slot.
drop policy if exists "Customers can delete their own experiences" on public.experiences;
create policy "Customers can delete their own draft experiences"
  on public.experiences for delete to authenticated
  using (owner_id = auth.uid() and status = 'draft' and not public.is_platform_user_suspended());


alter table public.platform_questions
  drop constraint if exists platform_questions_options_check;
alter table public.platform_questions
  add constraint platform_questions_options_exactly_four
  check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4);

alter table public.platform_question_suggestions
  drop constraint if exists platform_question_suggestions_options_check;
alter table public.platform_question_suggestions
  add constraint platform_question_suggestions_options_exactly_four
  check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4);

create index if not exists recipient_responses_experience_name_idx
  on public.recipient_responses(experience_id, respondent_name);

create or replace function public.is_platform_email_verified()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users
    where id = auth.uid() and email_confirmed_at is not null
  );
$$;
revoke all on function public.is_platform_email_verified() from public, anon, authenticated;
grant execute on function public.is_platform_email_verified() to authenticated;

drop policy if exists "Customers can read their own experiences" on public.experiences;
create policy "Verified customers can read their own experiences"
  on public.experiences for select to authenticated
  using (owner_id = auth.uid() and public.is_platform_email_verified() and not public.is_platform_user_suspended());

drop policy if exists "Customers can create their own experiences" on public.experiences;
create policy "Verified customers can create their own experiences"
  on public.experiences for insert to authenticated
  with check (owner_id = auth.uid() and status = 'draft' and public.is_platform_email_verified() and not public.is_platform_user_suspended());

drop policy if exists "Customers can update their own experiences" on public.experiences;
create policy "Verified customers can update their own draft experiences"
  on public.experiences for update to authenticated
  using (owner_id = auth.uid() and status = 'draft' and public.is_platform_email_verified() and not public.is_platform_user_suspended())
  with check (owner_id = auth.uid() and status = 'draft' and public.is_platform_email_verified() and not public.is_platform_user_suspended());

drop policy if exists "Customers can delete their own draft experiences" on public.experiences;
create policy "Verified customers can delete their own draft experiences"
  on public.experiences for delete to authenticated
  using (owner_id = auth.uid() and status = 'draft' and public.is_platform_email_verified() and not public.is_platform_user_suspended());


-- Slot grants are deliberately separate from payment processing. The payment
-- switch remains off until the owner explicitly enables Paystack in a later release.
create table if not exists public.platform_slot_credit_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  credits_granted integer not null check (credits_granted > 0 and credits_granted <= 100),
  credits_used integer not null default 0 check (credits_used >= 0 and credits_used <= credits_granted),
  source text not null default 'admin' check (source in ('admin', 'paystack')),
  payment_reference text unique,
  created_at timestamptz not null default now()
);

create table if not exists public.platform_billing_settings (
  id smallint primary key default 1 check (id = 1),
  payments_enabled boolean not null default false,
  payment_provider text not null default 'paystack' check (payment_provider in ('paystack')),
  updated_at timestamptz not null default now()
);
insert into public.platform_billing_settings (id, payments_enabled, payment_provider)
values (1, false, 'paystack')
on conflict (id) do nothing;

alter table public.platform_slot_credit_grants enable row level security;
alter table public.platform_billing_settings enable row level security;

drop policy if exists "Platform admins can inspect slot grants" on public.platform_slot_credit_grants;
create policy "Platform admins can inspect slot grants"
  on public.platform_slot_credit_grants for select to authenticated
  using (public.is_platform_admin());

drop policy if exists "Platform admins can inspect billing settings" on public.platform_billing_settings;
create policy "Platform admins can inspect billing settings"
  on public.platform_billing_settings for select to authenticated
  using (public.is_platform_admin());

grant select on public.platform_slot_credit_grants to authenticated;
grant select on public.platform_billing_settings to authenticated;

create or replace function public.get_public_experience(p_public_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  select jsonb_build_object(
    'id', experience.id,
    'title', experience.title,
    'experienceMode', experience.experience_mode,
    'participationOpen', experience.participation_open,
    'alreadyCompleted', (experience.experience_mode = 'individual' and exists (select 1 from public.recipient_responses as response where response.experience_id = experience.id)),
    'creatorName', experience.creator_name,
    'recipientName', experience.recipient_name,
    'welcomeMessage', experience.welcome_message,
    'closingMessage', experience.closing_message,
    'theme', experience.theme,
    'coverImageUrl', experience.cover_image_url,
    'creatorImageUrl', experience.creator_image_url,
    'recipientImageUrl', experience.recipient_image_url,
    'questions', experience.questions
  )
  into v_result
  from public.experiences as experience
  where experience.public_token = p_public_token
    and experience.status = 'published';

  return v_result;
end;
$$;

create or replace function public.submit_experience_response(
  p_public_token text,
  p_respondent_name text,
  p_answers jsonb,
  p_final_response text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_experience public.experiences%rowtype;
  v_question jsonb;
  v_question_id text;
  v_answer jsonb;
  v_option_id text;
  v_response_id uuid;
begin
  if length(trim(coalesce(p_respondent_name, ''))) not between 1 and 80 then
    raise exception 'Enter your name so the creator knows who completed the experience.';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or p_answers = '{}'::jsonb then
    raise exception 'Answer every question before submitting.';
  end if;
  if p_final_response is not null and p_final_response not in ('talk', 'not_ready', 'no') then
    raise exception 'The optional final response is invalid.';
  end if;

  select * into v_experience
  from public.experiences as experience
  where experience.public_token = p_public_token
    and experience.status = 'published'
  for update;

  if v_experience.id is null then
    raise exception 'This experience link is invalid or no longer available.';
  end if;
  if not v_experience.participation_open then
    raise exception 'This experience is currently closed to new responses.';
  end if;
  if v_experience.experience_mode = 'individual' and exists (
    select 1 from public.recipient_responses as response
    where response.experience_id = v_experience.id
  ) then
    raise exception 'This individual experience has already been completed.';
  end if;
  if jsonb_object_length(p_answers) <> jsonb_array_length(v_experience.questions) then
    raise exception 'Answer every question before submitting.';
  end if;

  for v_question_id, v_answer in select key, value from jsonb_each(p_answers)
  loop
    if jsonb_typeof(v_answer) <> 'string' then
      raise exception 'An answer has an invalid format.';
    end if;
    v_option_id := v_answer #>> '{}';
    select question_item.value into v_question
    from jsonb_array_elements(v_experience.questions) as question_item(value)
    where question_item.value ->> 'id' = v_question_id;
    if v_question is null then
      raise exception 'An answer references a question that is not part of this experience.';
    end if;
    if jsonb_array_length(v_question -> 'options') <> 4 then
      raise exception 'This experience contains a question that does not have four answer options.';
    end if;
    if not exists (
      select 1 from jsonb_array_elements(v_question -> 'options') as option_item(value)
      where option_item.value ->> 'id' = v_option_id
    ) then
      raise exception 'An answer references an option that is not available for this question.';
    end if;
    v_question := null;
  end loop;

  insert into public.recipient_responses (experience_id, respondent_name, answers, final_response)
  values (v_experience.id, trim(p_respondent_name), p_answers, p_final_response)
  returning id into v_response_id;

  -- The respondent receives the comparison inputs only after a successful
  -- submission. No anonymous read access to response rows is introduced.
  return jsonb_build_object(
    'success', true,
    'responseId', v_response_id,
    'respondentName', trim(p_respondent_name),
    'answers', p_answers,
    'creatorAnswers', v_experience.creator_answers,
    'creatorName', v_experience.creator_name,
    'recipientName', v_experience.recipient_name,
    'experienceTitle', v_experience.title,
    'experienceMode', v_experience.experience_mode,
    'closingMessage', v_experience.closing_message,
    'questions', v_experience.questions
  );
end;
$$;

revoke all on function public.submit_recipient_response(text, jsonb, text) from public, anon, authenticated;
revoke all on function public.submit_experience_response(text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.submit_experience_response(text, text, jsonb, text) to anon, authenticated;

create or replace function public.get_customer_experience_results(p_experience_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_experience jsonb;
  v_responses jsonb;
begin
  if auth.uid() is null or not public.is_platform_email_verified() or public.is_platform_user_suspended() then
    raise exception 'Please verify your email and sign in with an active creator account.';
  end if;

  select jsonb_build_object(
    'id', experience.id,
    'title', experience.title,
    'creatorName', experience.creator_name,
    'recipientName', experience.recipient_name,
    'creatorImageUrl', experience.creator_image_url,
    'recipientImageUrl', experience.recipient_image_url,
    'coverImageUrl', experience.cover_image_url,
    'experienceMode', experience.experience_mode,
    'participationOpen', experience.participation_open,
    'questions', experience.questions,
    'creatorAnswers', experience.creator_answers,
    'status', experience.status,
    'publicToken', experience.public_token,
    'publishedAt', experience.published_at
  )
  into v_experience
  from public.experiences as experience
  where experience.id = p_experience_id
    and experience.owner_id = auth.uid();

  if v_experience is null then
    raise exception 'This experience does not exist or does not belong to your account.';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', response.id,
    'recipientName', response.respondent_name,
    'answers', response.answers,
    'submittedAt', response.submitted_at,
    'finalResponse', response.final_response
  ) order by response.submitted_at desc), '[]'::jsonb)
  into v_responses
  from public.recipient_responses as response
  where response.experience_id = p_experience_id;

  return jsonb_build_object('experience', v_experience, 'responses', v_responses);
end;
$$;

create or replace function public.set_experience_participation(
  p_experience_id uuid,
  p_is_open boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
begin
  if auth.uid() is null or not public.is_platform_email_verified() or public.is_platform_user_suspended() then
    raise exception 'Please verify your email and sign in with an active creator account.';
  end if;

  update public.experiences
  set participation_open = p_is_open
  where id = p_experience_id
    and owner_id = auth.uid()
    and status = 'published'
  returning status into v_status;

  if v_status is null then
    raise exception 'Only your launched experiences can be closed or reopened.';
  end if;

  return jsonb_build_object('success', true, 'participationOpen', p_is_open);
end;
$$;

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

  select payments_enabled into v_payments_enabled
  from public.platform_billing_settings where id = 1;

  return jsonb_build_object(
    'freeSlots', 3,
    'launchedCount', v_launched,
    'extraSlots', v_extra,
    'availableSlots', greatest(0, 3 + v_extra - v_launched),
    'paymentsEnabled', coalesce(v_payments_enabled, false)
  );
end;
$$;

create or replace function public.publish_customer_experience(p_experience_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_experience public.experiences%rowtype;
  v_question jsonb;
  v_question_id text;
  v_answer_id text;
  v_launched integer;
  v_extra_slots integer;
begin
  if auth.uid() is null or not public.is_platform_email_verified() or public.is_platform_user_suspended() then
    raise exception 'Please sign in with an active customer account.';
  end if;
  if exists (select 1 from public.platform_settings where id = 1 and maintenance_mode = true) then
    raise exception 'Publishing is temporarily paused while the platform is under maintenance.';
  end if;

  -- Serialise publication per account to prevent two simultaneous launches
  -- from consuming the same final free slot.
  perform 1 from auth.users where id = auth.uid() for update;

  select * into v_experience
  from public.experiences
  where id = p_experience_id and owner_id = auth.uid()
  for update;

  if v_experience.id is null then
    raise exception 'Experience not found or not owned by this account.';
  end if;
  if v_experience.status <> 'draft' then
    raise exception 'Only draft experiences can be published.';
  end if;
  if jsonb_array_length(v_experience.questions) = 0 then
    raise exception 'Choose at least one question before publishing.';
  end if;

  for v_question in select question_item.value from jsonb_array_elements(v_experience.questions) as question_item(value)
  loop
    if jsonb_array_length(v_question -> 'options') <> 4 then
      raise exception 'Every question must have exactly four answer options.';
    end if;
    v_question_id := v_question ->> 'id';
    v_answer_id := v_experience.creator_answers ->> v_question_id;
    if v_answer_id is null or not exists (
      select 1 from jsonb_array_elements(v_question -> 'options') as option_item(value)
      where option_item.value ->> 'id' = v_answer_id
    ) then
      raise exception 'Complete a valid answer for every selected question before publishing.';
    end if;
  end loop;

  select count(*) into v_launched
  from public.experiences
  where owner_id = auth.uid() and published_at is not null;

  select coalesce(sum(credits_granted), 0) into v_extra_slots
  from public.platform_slot_credit_grants
  where user_id = auth.uid();

  if v_launched >= 3 + v_extra_slots then
    raise exception 'You have used all your experience slots. More slots will be available when paid upgrades are enabled.';
  end if;

  update public.experiences
  set status = 'published', published_at = now(), participation_open = true
  where id = p_experience_id
  returning * into v_experience;

  return jsonb_build_object(
    'id', v_experience.id,
    'publicToken', v_experience.public_token,
    'status', v_experience.status,
    'experienceMode', v_experience.experience_mode,
    'participationOpen', v_experience.participation_open
  );
end;
$$;

revoke all on function public.get_creator_slot_status() from public, anon, authenticated;
revoke all on function public.set_experience_participation(uuid, boolean) from public, anon, authenticated;
revoke all on function public.publish_customer_experience(uuid) from public, anon, authenticated;
grant execute on function public.get_creator_slot_status() to authenticated;
grant execute on function public.set_experience_participation(uuid, boolean) to authenticated;
grant execute on function public.publish_customer_experience(uuid) to authenticated;

comment on table public.platform_slot_credit_grants is
  'Lifetime launch-slot credits. Payment fulfilment is intentionally disabled until the platform owner enables Paystack.';
comment on table public.platform_billing_settings is
  'Feature flags for future billing. payments_enabled must remain false during initial launch and testing.';


create or replace function public.get_platform_admin_experience_detail(p_experience_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_experience jsonb;
  v_responses jsonb;
begin
  if not public.is_platform_admin() then
    raise exception 'Platform administrator access is required.';
  end if;

  select jsonb_build_object(
    'id', experience.id,
    'title', experience.title,
    'ownerId', experience.owner_id,
    'ownerEmail', auth_user.email,
    'creatorName', experience.creator_name,
    'recipientName', experience.recipient_name,
    'creatorImageUrl', experience.creator_image_url,
    'recipientImageUrl', experience.recipient_image_url,
    'coverImageUrl', experience.cover_image_url,
    'experienceMode', experience.experience_mode,
    'status', experience.status,
    'participationOpen', experience.participation_open,
    'questions', experience.questions,
    'creatorAnswers', experience.creator_answers,
    'publishedAt', experience.published_at,
    'createdAt', experience.created_at
  )
  into v_experience
  from public.experiences as experience
  join auth.users as auth_user on auth_user.id = experience.owner_id
  where experience.id = p_experience_id;

  if v_experience is null then
    raise exception 'This experience could not be found.';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', response.id,
    'respondentName', response.respondent_name,
    'answers', response.answers,
    'submittedAt', response.submitted_at
  ) order by response.submitted_at desc), '[]'::jsonb)
  into v_responses
  from public.recipient_responses as response
  where response.experience_id = p_experience_id;

  return jsonb_build_object('experience', v_experience, 'responses', v_responses);
end;
$$;
revoke all on function public.get_platform_admin_experience_detail(uuid) from public, anon, authenticated;
grant execute on function public.get_platform_admin_experience_detail(uuid) to authenticated;



-- Make RPC exposure explicit. PostgreSQL grants EXECUTE to PUBLIC by default
-- when a function is created; private creator results must never inherit that.
revoke all on function public.get_public_experience(text) from public, anon, authenticated;
grant execute on function public.get_public_experience(text) to anon, authenticated;

revoke all on function public.get_customer_experience_results(uuid) from public, anon, authenticated;
grant execute on function public.get_customer_experience_results(uuid) to authenticated;


-- Storage objects follow {owner_id}/{experience_id}/{slot}.jpg. Once an
-- experience is launched, its images are part of the immutable published
-- snapshot and must not be replaceable or deletable by the creator.
drop policy if exists "Owners upload experience images" on storage.objects;
create policy "Owners upload draft experience images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'experience-images'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.is_platform_email_verified()
    and not public.is_platform_user_suspended()
    and exists (
      select 1 from public.experiences as experience
      where experience.id::text = (storage.foldername(name))[2]
        and experience.owner_id = auth.uid()
        and experience.status = 'draft'
    )
  );

drop policy if exists "Owners update experience images" on storage.objects;
create policy "Owners update draft experience images"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'experience-images'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.is_platform_email_verified()
    and not public.is_platform_user_suspended()
    and exists (
      select 1 from public.experiences as experience
      where experience.id::text = (storage.foldername(name))[2]
        and experience.owner_id = auth.uid()
        and experience.status = 'draft'
    )
  )
  with check (
    bucket_id = 'experience-images'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.is_platform_email_verified()
    and not public.is_platform_user_suspended()
    and exists (
      select 1 from public.experiences as experience
      where experience.id::text = (storage.foldername(name))[2]
        and experience.owner_id = auth.uid()
        and experience.status = 'draft'
    )
  );

drop policy if exists "Owners delete experience images" on storage.objects;
create policy "Owners delete draft experience images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'experience-images'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.is_platform_email_verified()
    and not public.is_platform_user_suspended()
    and exists (
      select 1 from public.experiences as experience
      where experience.id::text = (storage.foldername(name))[2]
        and experience.owner_id = auth.uid()
        and experience.status = 'draft'
    )
  );
