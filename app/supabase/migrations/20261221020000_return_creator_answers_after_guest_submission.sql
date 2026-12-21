create or replace function public.submit_recipient_response(
  p_public_token text,
  p_answers jsonb,
  p_final_response text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_experience_id uuid;
  v_questions jsonb;
  v_creator_answers jsonb;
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

  select experience.id, experience.questions, experience.creator_answers
  into v_experience_id, v_questions, v_creator_answers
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

  -- Creator answers are released only after the guest has submitted all answers.
  return jsonb_build_object(
    'success', true,
    'responseId', v_response_id,
    'creatorAnswers', coalesce(v_creator_answers, '{}'::jsonb)
  );
end;
$$;

create or replace function public.update_recipient_final_response(
  p_public_token text,
  p_response_id uuid,
  p_final_response text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_experience_id uuid;
begin
  if p_final_response is null or p_final_response not in ('talk', 'not_ready', 'no') then
    raise exception 'The optional final response is invalid.';
  end if;

  select experience.id into v_experience_id
  from public.experiences as experience
  where experience.public_token = p_public_token
    and experience.status = 'published';

  if v_experience_id is null then
    raise exception 'This experience link is invalid or no longer available.';
  end if;

  update public.recipient_responses
  set final_response = p_final_response
  where id = p_response_id
    and experience_id = v_experience_id;

  if not found then
    raise exception 'The response could not be found for this experience.';
  end if;

  return jsonb_build_object('success', true);
end;
$$;

revoke execute on function public.submit_recipient_response(text, jsonb, text) from public;
grant execute on function public.submit_recipient_response(text, jsonb, text) to anon, authenticated;
revoke execute on function public.update_recipient_final_response(text, uuid, text) from public;
grant execute on function public.update_recipient_final_response(text, uuid, text) to anon, authenticated;
