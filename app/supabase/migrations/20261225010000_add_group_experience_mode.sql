-- Group experiences: one published link can collect named responses from multiple people.
alter table public.experiences
  add column if not exists experience_mode text not null default 'individual';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'experiences_experience_mode_check'
      and conrelid = 'public.experiences'::regclass
  ) then
    alter table public.experiences
      add constraint experiences_experience_mode_check
      check (experience_mode in ('individual', 'group'));
  end if;
end $$;

alter table public.recipient_responses
  add column if not exists respondent_name text;

create or replace function public.get_public_experience(p_public_token text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $function$
declare v_result jsonb;
begin
  select jsonb_build_object(
    'id', experience.id, 'title', experience.title,
    'creatorName', experience.creator_name, 'recipientName', experience.recipient_name,
    'experienceMode', experience.experience_mode,
    'welcomeMessage', experience.welcome_message, 'closingMessage', experience.closing_message,
    'theme', experience.theme, 'coverImageUrl', experience.cover_image_url,
    'creatorImageUrl', experience.creator_image_url, 'recipientImageUrl', experience.recipient_image_url,
    'questions', experience.questions
  ) into v_result
  from public.experiences as experience
  where experience.public_token = p_public_token and experience.status = 'published';
  return v_result;
end;
$function$;

create or replace function public.get_customer_experience_results(p_experience_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $function$
declare v_experience jsonb; v_responses jsonb;
begin
  if auth.uid() is null or public.is_platform_user_suspended() then
    raise exception 'Please sign in with an active customer account.';
  end if;
  select jsonb_build_object(
    'id', experience.id, 'title', experience.title, 'creatorName', experience.creator_name,
    'recipientName', experience.recipient_name, 'experienceMode', experience.experience_mode,
    'questions', experience.questions, 'creatorAnswers', experience.creator_answers,
    'status', experience.status, 'publicToken', experience.public_token
  ) into v_experience
  from public.experiences as experience
  where experience.id = p_experience_id and experience.owner_id = auth.uid();
  if v_experience is null then
    raise exception 'This experience does not exist or does not belong to your account.';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', response.id,
    'recipientName', coalesce(response.respondent_name, v_experience ->> 'recipientName'),
    'answers', response.answers, 'submittedAt', response.submitted_at,
    'finalResponse', response.final_response
  ) order by response.submitted_at desc), '[]'::jsonb)
  into v_responses
  from public.recipient_responses as response
  where response.experience_id = p_experience_id;
  return jsonb_build_object('experience', v_experience, 'responses', v_responses);
end;
$function$;

create or replace function public.submit_group_recipient_response(
  p_public_token text, p_answers jsonb, p_final_response text default null, p_respondent_name text default null
)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare v_result jsonb; v_response_id uuid;
begin
  if p_respondent_name is null or length(trim(p_respondent_name)) < 2 or length(trim(p_respondent_name)) > 80 then
    raise exception 'Enter a name between 2 and 80 characters.';
  end if;
  perform set_config('app.connection_theory_group_submission', 'true', true);
  v_result := public.submit_recipient_response(p_public_token, p_answers, p_final_response);
  perform set_config('app.connection_theory_group_submission', 'false', true);
  v_response_id := nullif(v_result ->> 'responseId', '')::uuid;
  update public.recipient_responses as response
  set respondent_name = trim(p_respondent_name)
  from public.experiences as experience
  where response.id = v_response_id
    and response.experience_id = experience.id
    and experience.public_token = p_public_token
    and experience.experience_mode = 'group'
    and experience.status = 'published';
  if not found then raise exception 'This link is not configured as a group experience.'; end if;
  return v_result;
end;
$function$;


-- Prevent anonymous callers from bypassing the group name prompt by using
-- the individual-response RPC directly.
create or replace function public.enforce_group_response_submission_path()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_mode text;
begin
  select experience.experience_mode into v_mode
  from public.experiences as experience
  where experience.id = new.experience_id;

  if v_mode = 'group'
     and coalesce(current_setting('app.connection_theory_group_submission', true), '') <> 'true' then
    raise exception 'This is a group experience. Submit through the named participant flow.';
  end if;
  return new;
end;
$function$;

drop trigger if exists enforce_group_response_submission_path on public.recipient_responses;
create trigger enforce_group_response_submission_path
before insert on public.recipient_responses
for each row execute function public.enforce_group_response_submission_path();

revoke all on function public.enforce_group_response_submission_path() from public;

revoke all on function public.submit_group_recipient_response(text, jsonb, text, text) from public;
revoke all on function public.submit_group_recipient_response(text, jsonb, text, text) from authenticated;
grant execute on function public.submit_group_recipient_response(text, jsonb, text, text) to anon;
