-- Standalone Connection platform: customer data, recipient access and platform administration.
-- This migration is additive. It does not modify the existing submissions/final_responses tables.
-- Apply only to the Supabase project used by this Vercel application.
-- No service-role key is required in browser code.

create table if not exists public.platform_questions (
  id text primary key,
  category text not null check (category in ('communication', 'values', 'personality', 'lifestyle', 'interests')),
  prompt text not null check (length(trim(prompt)) between 1 and 500),
  measures text not null default '',
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 4),
  kevin_intro text,
  is_active boolean not null default true,
  sort_order integer not null default 1000,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.experiences (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  public_token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  title text not null check (length(trim(title)) between 1 and 120),
  creator_name text not null default '',
  recipient_name text not null default '',
  direction text not null default 'I am asking someone',
  welcome_message text not null default '',
  closing_message text not null default '',
  theme text not null default 'rose' check (theme in ('rose', 'sage', 'midnight')),
  cover_image_url text,
  creator_image_url text,
  recipient_image_url text,
  draft_data jsonb not null default '{}'::jsonb check (jsonb_typeof(draft_data) = 'object'),
  questions jsonb not null default '[]'::jsonb check (jsonb_typeof(questions) = 'array'),
  creator_answers jsonb not null default '{}'::jsonb check (jsonb_typeof(creator_answers) = 'object'),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);

create index if not exists experiences_owner_updated_idx
  on public.experiences(owner_id, updated_at desc);
create index if not exists experiences_public_token_idx
  on public.experiences(public_token) where status = 'published';

create or replace function public.protect_experience_public_token()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    -- Never allow a customer-supplied predictable recipient token.
    new.public_token := replace(gen_random_uuid()::text, '-', '');
  elsif new.public_token is distinct from old.public_token then
    raise exception 'Recipient links cannot be changed directly.';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_experience_public_token on public.experiences;
create trigger protect_experience_public_token
before insert or update of public_token on public.experiences
for each row execute function public.protect_experience_public_token();

create table if not exists public.recipient_responses (
  id uuid primary key default gen_random_uuid(),
  experience_id uuid not null references public.experiences(id) on delete cascade,
  answers jsonb not null check (jsonb_typeof(answers) = 'object'),
  final_response text check (final_response is null or final_response in ('talk', 'not_ready', 'no')),
  submitted_at timestamptz not null default now()
);
create index if not exists recipient_responses_experience_date_idx
  on public.recipient_responses(experience_id, submitted_at desc);

create table if not exists public.platform_question_suggestions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  prompt text not null check (length(trim(prompt)) between 1 and 500),
  category text not null check (category in ('communication', 'values', 'personality', 'lifestyle', 'interests')),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 4),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null
);

create table if not exists public.platform_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  experience_id uuid references public.experiences(id) on delete set null,
  reason text not null check (length(trim(reason)) between 1 and 120),
  details text not null default '' check (length(details) <= 2000),
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null
);

create table if not exists public.platform_settings (
  id smallint primary key default 1 check (id = 1),
  allow_registrations boolean not null default true,
  maintenance_mode boolean not null default false,
  platform_notice text not null default '' check (length(platform_notice) <= 300),
  updated_at timestamptz not null default now()
);
insert into public.platform_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.platform_user_controls (
  user_id uuid primary key references auth.users(id) on delete cascade,
  suspended boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

create or replace function public.platform_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists platform_questions_updated_at on public.platform_questions;
create trigger platform_questions_updated_at before update on public.platform_questions
for each row execute function public.platform_set_updated_at();
drop trigger if exists experiences_updated_at on public.experiences;
create trigger experiences_updated_at before update on public.experiences
for each row execute function public.platform_set_updated_at();
drop trigger if exists platform_settings_updated_at on public.platform_settings;
create trigger platform_settings_updated_at before update on public.platform_settings
for each row execute function public.platform_set_updated_at();

create or replace function public.enforce_platform_registration_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_allow_registrations boolean;
  v_maintenance_mode boolean;
begin
  -- Existing platform administrators can still be provisioned while closed.
  if coalesce(new.raw_app_meta_data ->> 'role', '') = 'admin' then
    return new;
  end if;

  select allow_registrations, maintenance_mode
  into v_allow_registrations, v_maintenance_mode
  from public.platform_settings
  where id = 1;

  if coalesce(v_allow_registrations, true) = false or coalesce(v_maintenance_mode, false) = true then
    raise exception 'New account registration is temporarily unavailable.';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_platform_registration_settings on auth.users;
create trigger enforce_platform_registration_settings
before insert on auth.users
for each row execute function public.enforce_platform_registration_settings();

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

create or replace function public.is_platform_user_suspended()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select controls.suspended
    from public.platform_user_controls as controls
    where controls.user_id = auth.uid()
  ), false);
$$;

alter table public.platform_questions enable row level security;
alter table public.experiences enable row level security;
alter table public.recipient_responses enable row level security;
alter table public.platform_question_suggestions enable row level security;
alter table public.platform_reports enable row level security;
alter table public.platform_settings enable row level security;
alter table public.platform_user_controls enable row level security;

drop policy if exists "Anyone can read active shared questions" on public.platform_questions;
create policy "Anyone can read active shared questions"
  on public.platform_questions for select to anon, authenticated
  using (is_active = true);

drop policy if exists "Customers can read their own experiences" on public.experiences;
create policy "Customers can read their own experiences"
  on public.experiences for select to authenticated
  using (owner_id = auth.uid() and not public.is_platform_user_suspended());

drop policy if exists "Customers can create their own experiences" on public.experiences;
create policy "Customers can create their own experiences"
  on public.experiences for insert to authenticated
  with check (owner_id = auth.uid() and status = 'draft' and not public.is_platform_user_suspended());

drop policy if exists "Customers can update their own experiences" on public.experiences;
create policy "Customers can update their own experiences"
  on public.experiences for update to authenticated
  using (owner_id = auth.uid() and status = 'draft' and not public.is_platform_user_suspended())
  with check (owner_id = auth.uid() and status = 'draft' and not public.is_platform_user_suspended());

drop policy if exists "Customers can delete their own experiences" on public.experiences;
create policy "Customers can delete their own experiences"
  on public.experiences for delete to authenticated
  using (owner_id = auth.uid() and not public.is_platform_user_suspended());

drop policy if exists "Customers can read responses to their own experiences" on public.recipient_responses;
create policy "Customers can read responses to their own experiences"
  on public.recipient_responses for select to authenticated
  using (
    exists (
      select 1 from public.experiences as experience
      where experience.id = recipient_responses.experience_id
        and experience.owner_id = auth.uid()
    )
    and not public.is_platform_user_suspended()
  );

drop policy if exists "Customers can read their own question suggestions" on public.platform_question_suggestions;
create policy "Customers can read their own question suggestions"
  on public.platform_question_suggestions for select to authenticated
  using (owner_id = auth.uid() or public.is_platform_admin());

drop policy if exists "Customers can submit their own question suggestions" on public.platform_question_suggestions;
create policy "Customers can submit their own question suggestions"
  on public.platform_question_suggestions for insert to authenticated
  with check (owner_id = auth.uid() and not public.is_platform_user_suspended());

drop policy if exists "Customers can read their own reports" on public.platform_reports;
create policy "Customers can read their own reports"
  on public.platform_reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_platform_admin());

drop policy if exists "Customers can submit reports" on public.platform_reports;
create policy "Customers can submit reports"
  on public.platform_reports for insert to authenticated
  with check (reporter_id = auth.uid() and not public.is_platform_user_suspended());

drop policy if exists "Platform admins can read settings" on public.platform_settings;
create policy "Platform admins can read settings"
  on public.platform_settings for select to authenticated
  using (public.is_platform_admin());

drop policy if exists "Platform admins can read account controls" on public.platform_user_controls;
create policy "Platform admins can read account controls"
  on public.platform_user_controls for select to authenticated
  using (public.is_platform_admin());

grant usage on schema public to anon, authenticated;

-- Remove any broad default table grants inherited from the existing project.
-- The role-specific grants below define the complete direct Data API surface.
revoke all on table
  public.platform_questions,
  public.experiences,
  public.recipient_responses,
  public.platform_question_suggestions,
  public.platform_reports,
  public.platform_settings,
  public.platform_user_controls
from anon, authenticated;

grant select on public.platform_questions to anon, authenticated;
grant select, insert, update, delete on public.experiences to authenticated;
grant select on public.recipient_responses to authenticated;
grant select, insert on public.platform_question_suggestions to authenticated;
grant select, insert on public.platform_reports to authenticated;
grant select on public.platform_settings, public.platform_user_controls to authenticated;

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

drop function if exists public.submit_recipient_response(text, jsonb);

create or replace function public.submit_recipient_response(p_public_token text, p_answers jsonb, p_final_response text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_experience_id uuid;
  v_questions jsonb;
  v_question_id text;
  v_answer jsonb;
  v_option_id text;
  v_question jsonb;
  v_response_id uuid;
begin
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or p_answers = '{}'::jsonb then
    raise exception 'Answer at least one question before submitting.';
  end if;
  if p_final_response is not null and p_final_response not in ('talk', 'not_ready', 'no') then
    raise exception 'The optional final response is invalid.';
  end if;

  select experience.id, experience.questions
  into v_experience_id, v_questions
  from public.experiences as experience
  where experience.public_token = p_public_token
    and experience.status = 'published'
  for share;

  if v_experience_id is null then
    raise exception 'This experience link is invalid or no longer available.';
  end if;

  for v_question_id, v_answer in select key, value from jsonb_each(p_answers)
  loop
    if jsonb_typeof(v_answer) <> 'string' then
      raise exception 'An answer has an invalid format.';
    end if;
    v_option_id := v_answer #>> '{}';
    select question_item.value into v_question
    from jsonb_array_elements(v_questions) as question_item(value)
    where question_item.value ->> 'id' = v_question_id;
    if v_question is null then
      raise exception 'An answer references a question that is not part of this experience.';
    end if;
    if not exists (
      select 1 from jsonb_array_elements(v_question -> 'options') as option_item(value)
      where option_item.value ->> 'id' = v_option_id
    ) then
      raise exception 'An answer references an option that is not available for this question.';
    end if;
    v_question := null;
  end loop;

  insert into public.recipient_responses (experience_id, answers, final_response)
  values (v_experience_id, p_answers, p_final_response)
  returning id into v_response_id;

  return jsonb_build_object('success', true, 'responseId', v_response_id);
end;
$$;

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
  if auth.uid() is null or public.is_platform_user_suspended() then
    raise exception 'Please sign in with an active customer account.';
  end if;

  select jsonb_build_object(
    'id', experience.id,
    'title', experience.title,
    'creatorName', experience.creator_name,
    'recipientName', experience.recipient_name,
    'questions', experience.questions,
    'creatorAnswers', experience.creator_answers,
    'status', experience.status,
    'publicToken', experience.public_token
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
    'recipientName', v_experience ->> 'recipientName',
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

create or replace function public.get_platform_public_settings()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'allowRegistrations', settings.allow_registrations,
    'maintenanceMode', settings.maintenance_mode,
    'platformNotice', settings.platform_notice
  )
  from public.platform_settings as settings
  where settings.id = 1;
$$;

create or replace function public.get_platform_admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if not public.is_platform_admin() then
    raise exception 'Platform administrator access is required.';
  end if;

  select jsonb_build_object(
    'stats', jsonb_build_object(
      'users', (select count(*) from auth.users where coalesce(raw_app_meta_data ->> 'role', '') <> 'admin'),
      'experiences', (select count(*) from public.experiences),
      'responses', (select count(*) from public.recipient_responses),
      'pendingQuestions', (select count(*) from public.platform_question_suggestions where status = 'pending'),
      'openReports', (select count(*) from public.platform_reports where status = 'open')
    ),
    'users', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', auth_user.id,
        'email', auth_user.email,
        'fullName', auth_user.raw_user_meta_data ->> 'full_name',
        'createdAt', auth_user.created_at,
        'experienceCount', (select count(*) from public.experiences as e where e.owner_id = auth_user.id),
        'suspended', coalesce(control.suspended, false)
      ) order by auth_user.created_at desc)
      from auth.users as auth_user
      left join public.platform_user_controls as control on control.user_id = auth_user.id
      where coalesce(auth_user.raw_app_meta_data ->> 'role', '') <> 'admin'
    ), '[]'::jsonb),
    'experiences', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', experience.id,
        'title', experience.title,
        'ownerEmail', auth_user.email,
        'createdAt', experience.created_at,
        'status', experience.status,
        'responseCount', (select count(*) from public.recipient_responses as response where response.experience_id = experience.id)
      ) order by experience.created_at desc)
      from public.experiences as experience
      join auth.users as auth_user on auth_user.id = experience.owner_id
    ), '[]'::jsonb),
    'questionSuggestions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', suggestion.id,
        'prompt', suggestion.prompt,
        'category', suggestion.category,
        'options', suggestion.options,
        'status', suggestion.status,
        'ownerEmail', auth_user.email,
        'createdAt', suggestion.created_at
      ) order by suggestion.created_at desc)
      from public.platform_question_suggestions as suggestion
      join auth.users as auth_user on auth_user.id = suggestion.owner_id
    ), '[]'::jsonb),
    'reports', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', report.id,
        'reason', report.reason,
        'details', report.details,
        'status', report.status,
        'reporterEmail', auth_user.email,
        'createdAt', report.created_at
      ) order by report.created_at desc)
      from public.platform_reports as report
      join auth.users as auth_user on auth_user.id = report.reporter_id
    ), '[]'::jsonb),
    'questionLibrary', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', question.id,
        'prompt', question.prompt,
        'category', question.category,
        'measures', question.measures,
        'options', question.options,
        'kevinIntro', question.kevin_intro,
        'sortOrder', question.sort_order
      ) order by question.sort_order, question.id)
      from public.platform_questions as question
      where question.is_active = true
    ), '[]'::jsonb),
    'questionLibraryInitialized', exists (select 1 from public.platform_questions),
    'settings', coalesce((
      select jsonb_build_object(
        'allowRegistrations', settings.allow_registrations,
        'maintenanceMode', settings.maintenance_mode,
        'platformNotice', settings.platform_notice
      )
      from public.platform_settings as settings
      where settings.id = 1
    ), '{}'::jsonb)
  )
  into v_result;

  return v_result;
end;
$$;

create or replace function public.seed_platform_question_library(p_questions jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_question jsonb;
  v_count integer := 0;
begin
  if not public.is_platform_admin() then
    raise exception 'Platform administrator access is required.';
  end if;
  if p_questions is null or jsonb_typeof(p_questions) <> 'array' then
    raise exception 'The question library payload must be an array.';
  end if;

  for v_question in select value from jsonb_array_elements(p_questions)
  loop
    insert into public.platform_questions (id, category, prompt, measures, options, kevin_intro, sort_order, created_by)
    values (
      v_question ->> 'id',
      v_question ->> 'category',
      v_question ->> 'prompt',
      coalesce(v_question ->> 'measures', ''),
      v_question -> 'options',
      v_question ->> 'kevinIntro',
      coalesce((v_question ->> 'sortOrder')::integer, v_count + 1),
      auth.uid()
    )
    on conflict (id) do nothing;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

create or replace function public.review_platform_question_suggestion(p_suggestion_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_suggestion public.platform_question_suggestions%rowtype;
  v_question_id text;
  v_option jsonb;
  v_option_id text;
  v_option_ids text[] := array[]::text[];
begin
  if not public.is_platform_admin() then
    raise exception 'Platform administrator access is required.';
  end if;
  if p_status not in ('approved', 'rejected') then
    raise exception 'Invalid review status.';
  end if;

  -- Suggestions are untrusted customer input. Only review a pending item once.
  update public.platform_question_suggestions
  set status = p_status, reviewed_at = now(), reviewed_by = auth.uid()
  where id = p_suggestion_id and status = 'pending'
  returning * into v_suggestion;

  if v_suggestion.id is null then
    raise exception 'Pending question suggestion not found.';
  end if;

  if p_status = 'approved' then
    if length(trim(v_suggestion.prompt)) not between 1 and 500
      or jsonb_typeof(v_suggestion.options) <> 'array'
      or jsonb_array_length(v_suggestion.options) not between 2 and 4 then
      raise exception 'The suggestion does not contain a valid question and two to four answer options.';
    end if;

    for v_option in select value from jsonb_array_elements(v_suggestion.options)
    loop
      if jsonb_typeof(v_option) <> 'object'
        or jsonb_typeof(v_option -> 'id') <> 'string'
        or jsonb_typeof(v_option -> 'text') <> 'string' then
        raise exception 'Every suggested answer option must contain a text ID and label.';
      end if;

      v_option_id := trim(v_option ->> 'id');
      if length(v_option_id) not between 1 and 80
        or length(trim(v_option ->> 'text')) not between 1 and 300
        or v_option_id = any(v_option_ids) then
        raise exception 'Suggested answer options must have unique IDs and non-empty labels.';
      end if;
      v_option_ids := array_append(v_option_ids, v_option_id);
    end loop;

    v_question_id := 'suggestion-' || replace(v_suggestion.id::text, '-', '');
    insert into public.platform_questions (id, category, prompt, measures, options, sort_order, created_by)
    values (v_question_id, v_suggestion.category, v_suggestion.prompt, 'Customer suggestion approved by the platform owner.', v_suggestion.options, 9000, auth.uid())
    on conflict (id) do nothing;
  end if;
end;
$$;

create or replace function public.upsert_platform_question(p_question jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id text := p_question ->> 'id';
begin
  if not public.is_platform_admin() then
    raise exception 'Platform administrator access is required.';
  end if;
  if v_id is null or length(trim(v_id)) = 0
    or length(trim(coalesce(p_question ->> 'prompt', ''))) = 0
    or jsonb_typeof(p_question -> 'options') <> 'array'
    or jsonb_array_length(p_question -> 'options') <> 4 then
    raise exception 'A shared question requires an ID, prompt and four answer options.';
  end if;

  insert into public.platform_questions (id, category, prompt, measures, options, kevin_intro, sort_order, created_by)
  values (
    v_id,
    p_question ->> 'category',
    trim(p_question ->> 'prompt'),
    coalesce(p_question ->> 'measures', ''),
    p_question -> 'options',
    p_question ->> 'kevinIntro',
    coalesce((p_question ->> 'sortOrder')::integer, 9000),
    auth.uid()
  )
  on conflict (id) do update set
    category = excluded.category,
    prompt = excluded.prompt,
    measures = excluded.measures,
    options = excluded.options,
    kevin_intro = excluded.kevin_intro,
    is_active = true;
end;
$$;

create or replace function public.delete_platform_question(p_question_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Platform administrator access is required.';
  end if;
  update public.platform_questions set is_active = false where id = p_question_id;
end;
$$;

create or replace function public.archive_platform_experience(p_experience_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Platform administrator access is required.';
  end if;
  update public.experiences
  set status = 'archived'
  where id = p_experience_id;
  if not found then raise exception 'Experience not found.'; end if;
end;
$$;

create or replace function public.review_platform_report(p_report_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Platform administrator access is required.';
  end if;
  if p_status not in ('open', 'resolved') then
    raise exception 'Invalid report status.';
  end if;
  update public.platform_reports
  set status = p_status, reviewed_at = case when p_status = 'resolved' then now() else null end, reviewed_by = auth.uid()
  where id = p_report_id;
  if not found then raise exception 'Report not found.'; end if;
end;
$$;

create or replace function public.set_customer_account_status(p_user_id uuid, p_suspended boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Platform administrator access is required.';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'You cannot suspend your own platform-owner account.';
  end if;
  if exists (
    select 1 from auth.users
    where id = p_user_id and coalesce(raw_app_meta_data ->> 'role', '') = 'admin'
  ) then
    raise exception 'Platform administrator accounts cannot be suspended from customer controls.';
  end if;
  if not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'Customer account not found.';
  end if;
  insert into public.platform_user_controls (user_id, suspended, updated_by)
  values (p_user_id, p_suspended, auth.uid())
  on conflict (user_id) do update set suspended = excluded.suspended, updated_by = excluded.updated_by, updated_at = now();
end;
$$;

create or replace function public.update_platform_settings(p_settings jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Platform administrator access is required.';
  end if;
  insert into public.platform_settings (id, allow_registrations, maintenance_mode, platform_notice)
  values (
    1,
    coalesce((p_settings ->> 'allowRegistrations')::boolean, true),
    coalesce((p_settings ->> 'maintenanceMode')::boolean, false),
    left(coalesce(p_settings ->> 'platformNotice', ''), 300)
  )
  on conflict (id) do update set
    allow_registrations = excluded.allow_registrations,
    maintenance_mode = excluded.maintenance_mode,
    platform_notice = excluded.platform_notice;
end;
$$;

-- Public bucket: anyone can read published experience images, but only the
-- authenticated owner can upload, replace or delete files in their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('experience-images', 'experience-images', true, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Owners read experience images" on storage.objects;
create policy "Owners read experience images"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'experience-images'
    and (storage.foldername(name))[1] = auth.uid()::text
    and not public.is_platform_user_suspended()
  );

drop policy if exists "Owners upload experience images" on storage.objects;
create policy "Owners upload experience images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'experience-images'
    and (storage.foldername(name))[1] = auth.uid()::text
    and not public.is_platform_user_suspended()
  );

drop policy if exists "Owners update experience images" on storage.objects;
create policy "Owners update experience images"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'experience-images'
    and (storage.foldername(name))[1] = auth.uid()::text
    and not public.is_platform_user_suspended()
  )
  with check (
    bucket_id = 'experience-images'
    and (storage.foldername(name))[1] = auth.uid()::text
    and not public.is_platform_user_suspended()
  );

drop policy if exists "Owners delete experience images" on storage.objects;
create policy "Owners delete experience images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'experience-images'
    and (storage.foldername(name))[1] = auth.uid()::text
    and not public.is_platform_user_suspended()
  );

-- Remove PostgreSQL's default EXECUTE privilege from PUBLIC (which includes anon
-- and authenticated). Re-grant only the functions required by each app role.
revoke all on function public.protect_experience_public_token() from public, anon, authenticated;
revoke all on function public.platform_set_updated_at() from public, anon, authenticated;
revoke all on function public.enforce_platform_registration_settings() from public, anon, authenticated;
revoke all on function public.is_platform_user_suspended() from public, anon, authenticated;
revoke all on function public.get_public_experience(text) from public, anon, authenticated;
revoke all on function public.submit_recipient_response(text, jsonb, text) from public, anon, authenticated;
revoke all on function public.get_customer_experience_results(uuid) from public, anon, authenticated;
revoke all on function public.get_platform_public_settings() from public, anon, authenticated;
revoke all on function public.get_platform_admin_overview() from public, anon, authenticated;
revoke all on function public.seed_platform_question_library(jsonb) from public, anon, authenticated;
revoke all on function public.review_platform_question_suggestion(uuid, text) from public, anon, authenticated;
revoke all on function public.upsert_platform_question(jsonb) from public, anon, authenticated;
revoke all on function public.delete_platform_question(text) from public, anon, authenticated;
revoke all on function public.archive_platform_experience(uuid) from public, anon, authenticated;
revoke all on function public.review_platform_report(uuid, text) from public, anon, authenticated;
revoke all on function public.set_customer_account_status(uuid, boolean) from public, anon, authenticated;
revoke all on function public.update_platform_settings(jsonb) from public, anon, authenticated;

revoke all on function public.is_platform_admin() from public, anon, authenticated;
grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.is_platform_user_suspended() to authenticated;
grant execute on function public.get_public_experience(text) to anon, authenticated;
grant execute on function public.submit_recipient_response(text, jsonb, text) to anon, authenticated;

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
begin
  if auth.uid() is null or public.is_platform_user_suspended() then
    raise exception 'Please sign in with an active customer account.';
  end if;
  if exists (select 1 from public.platform_settings where id = 1 and maintenance_mode = true) then
    raise exception 'Publishing is temporarily paused while the platform is under maintenance.';
  end if;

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
    v_question_id := v_question ->> 'id';
    v_answer_id := v_experience.creator_answers ->> v_question_id;
    if v_answer_id is null or not exists (
      select 1 from jsonb_array_elements(v_question -> 'options') as option_item(value)
      where option_item.value ->> 'id' = v_answer_id
    ) then
      raise exception 'Complete a valid answer for every selected question before publishing.';
    end if;
  end loop;

  update public.experiences
  set status = 'published', published_at = now()
  where id = p_experience_id
  returning * into v_experience;

  return jsonb_build_object(
    'id', v_experience.id,
    'publicToken', v_experience.public_token,
    'status', v_experience.status
  );
end;
$$;

revoke all on function public.publish_customer_experience(uuid) from public, anon, authenticated;
grant execute on function public.get_customer_experience_results(uuid) to authenticated;
grant execute on function public.publish_customer_experience(uuid) to authenticated;
grant execute on function public.get_platform_public_settings() to anon, authenticated;
grant execute on function public.get_platform_admin_overview() to authenticated;
grant execute on function public.seed_platform_question_library(jsonb) to authenticated;
grant execute on function public.review_platform_question_suggestion(uuid, text) to authenticated;
grant execute on function public.upsert_platform_question(jsonb) to authenticated;
grant execute on function public.delete_platform_question(text) to authenticated;
grant execute on function public.review_platform_report(uuid, text) to authenticated;
grant execute on function public.archive_platform_experience(uuid) to authenticated;
grant execute on function public.set_customer_account_status(uuid, boolean) to authenticated;
grant execute on function public.update_platform_settings(jsonb) to authenticated;
