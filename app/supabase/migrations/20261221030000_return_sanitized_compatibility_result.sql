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
  v_question jsonb;
  v_question_id text;
  v_guest_answer text;
  v_creator_answer text;
  v_guest_index integer;
  v_creator_index integer;
  v_guest_text text;
  v_creator_text text;
  v_question_matrix jsonb;
  v_matrix_value text;
  v_compatibility integer;
  v_comparisons jsonb := '[]'::jsonb;
  v_shared jsonb := '[]'::jsonb;
  v_differences jsonb := '[]'::jsonb;
  v_unanswered jsonb := '[]'::jsonb;
  v_category_scores jsonb := '{}'::jsonb;
  v_raw_score integer;
  v_answered_count integer := 0;
  v_response_id uuid;
  v_total_count integer;
  v_weight_sum numeric;
  v_matrix_catalog jsonb := '{
    "q1":[[1,0.8,0.3,0.5],[0.8,1,0.4,0.7],[0.3,0.4,1,0.6],[0.5,0.7,0.6,1]],
    "q2":[[1,0.4,0.6,0.3],[0.4,1,0.6,0.7],[0.6,0.6,1,0.5],[0.3,0.7,0.5,1]],
    "q3":[[1,0.6,0.3,0.5],[0.6,1,0.6,0.5],[0.3,0.6,1,0.6],[0.5,0.5,0.6,1]],
    "q4":[[1,0.7,0.4,0.6],[0.7,1,0.4,0.5],[0.4,0.4,1,0.4],[0.6,0.5,0.4,1]],
    "q5":[[1,0.3,0.6,0.5],[0.3,1,0.5,0.6],[0.6,0.5,1,0.4],[0.5,0.6,0.4,1]],
    "q6":[[1,0.5,0.6,0.5],[0.5,1,0.5,0.6],[0.6,0.5,1,0.5],[0.5,0.6,0.5,1]],
    "q7":[[1,0.67,0.33,0],[0.67,1,0.67,0.33],[0.33,0.67,1,0.67],[0,0.33,0.67,1]],
    "q8":[[1,0.7,0.3,0.5],[0.7,1,0.4,0.6],[0.3,0.4,1,0.4],[0.5,0.6,0.4,1]],
    "q9":[[1,0.4,0.3,0.3],[0.4,1,0.4,0.3],[0.3,0.4,1,0.6],[0.3,0.3,0.6,1]],
    "q10":[[1,0.1,0.5,0.5],[0.1,1,0.5,0.6],[0.5,0.5,1,0.5],[0.5,0.6,0.5,1]],
    "q11":[[1,0.3,0.6,0.5],[0.3,1,0.4,0.6],[0.6,0.4,1,0.5],[0.5,0.6,0.5,1]],
    "q12":[[1,0.3,0.5,0.3],[0.3,1,0.4,0.5],[0.5,0.4,1,0.4],[0.3,0.5,0.4,1]]
  }'::jsonb;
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

  for v_question in select item.value from jsonb_array_elements(v_questions) as item(value)
  loop
    v_question_id := v_question ->> 'id';
    v_guest_answer := p_answers ->> v_question_id;
    v_creator_answer := v_creator_answers ->> v_question_id;
    v_guest_index := null;
    v_creator_index := null;
    v_guest_text := null;
    v_creator_text := null;
    v_compatibility := null;

    select option_item.ordinality::integer, option_item.value ->> 'text'
      into v_guest_index, v_guest_text
    from jsonb_array_elements(v_question -> 'options') with ordinality as option_item(value, ordinality)
    where option_item.value ->> 'id' = v_guest_answer;

    select option_item.ordinality::integer, option_item.value ->> 'text'
      into v_creator_index, v_creator_text
    from jsonb_array_elements(v_question -> 'options') with ordinality as option_item(value, ordinality)
    where option_item.value ->> 'id' = v_creator_answer;

    if v_guest_index is not null and v_creator_index is not null then
      v_question_matrix := v_question -> 'compatibilityMatrix';
      if jsonb_typeof(v_question_matrix) <> 'array' then
        v_question_matrix := v_matrix_catalog -> v_question_id;
      end if;

      if jsonb_typeof(v_question_matrix) = 'array' then
        v_matrix_value := v_question_matrix -> (v_guest_index - 1) ->> (v_creator_index - 1);
      else
        v_matrix_value := null;
      end if;

      if v_matrix_value is not null then
        v_compatibility := round(v_matrix_value::numeric * 100)::integer;
      elsif v_guest_index = v_creator_index then
        v_compatibility := 100;
      elsif coalesce((v_question ->> 'isCustom')::boolean, false) or v_question ->> 'category' = 'custom' then
        v_compatibility := 25;
      else
        v_compatibility := coalesce((v_question ->> 'differentAnswerScore')::integer, 35);
      end if;

      v_answered_count := v_answered_count + 1;
      v_comparisons := v_comparisons || jsonb_build_array(jsonb_build_object(
        'questionId', v_question_id,
        'category', coalesce(v_question ->> 'category', 'custom'),
        'answered', true,
        'optionA', v_guest_answer,
        'optionB', v_creator_answer,
        'textA', v_guest_text,
        'textB', v_creator_text,
        'compatibility', v_compatibility
      ));
    else
      v_unanswered := v_unanswered || jsonb_build_array(v_question_id);
      v_comparisons := v_comparisons || jsonb_build_array(jsonb_build_object(
        'questionId', v_question_id,
        'category', coalesce(v_question ->> 'category', 'custom'),
        'answered', false,
        'optionA', null,
        'optionB', null,
        'textA', null,
        'textB', null,
        'compatibility', null
      ));
    end if;
  end loop;

  select coalesce(jsonb_agg(item.value order by (item.value ->> 'compatibility')::integer), '[]'::jsonb)
    into v_differences
  from jsonb_array_elements(v_comparisons) as item(value)
  where item.value ->> 'answered' = 'true'
    and item.value ->> 'optionA' <> item.value ->> 'optionB';

  select coalesce(jsonb_agg(item.value), '[]'::jsonb)
    into v_shared
  from jsonb_array_elements(v_comparisons) as item(value)
  where item.value ->> 'answered' = 'true'
    and item.value ->> 'optionA' = item.value ->> 'optionB';

  select coalesce(jsonb_object_agg(category_id, jsonb_build_object(
    'label', case category_id
      when 'communication' then 'Communication'
      when 'values' then 'Values & expectations'
      when 'personality' then 'Personality'
      when 'lifestyle' then 'Lifestyle'
      when 'interests' then 'Interests & humour'
      else 'Your questions'
    end,
    'weight', weight,
    'score', score,
    'answeredCount', answered_count,
    'totalCount', total_count
  )), '{}'::jsonb)
  into v_category_scores
  from (
    select
      question_item.value ->> 'category' as category_id,
      case question_item.value ->> 'category'
        when 'communication' then 0.25::numeric
        when 'values' then 0.25::numeric
        when 'personality' then 0.20::numeric
        when 'lifestyle' then 0.15::numeric
        when 'interests' then 0.15::numeric
        else 0.10::numeric
      end as weight,
      case when count(*) filter (where (comparison.value ->> 'answered')::boolean) > 0
        then round(avg((comparison.value ->> 'compatibility')::numeric) filter (where (comparison.value ->> 'answered')::boolean))::integer
        else null
      end as score,
      count(*) filter (where (comparison.value ->> 'answered')::boolean)::integer as answered_count,
      count(*)::integer as total_count
    from jsonb_array_elements(v_questions) as question_item(value)
    join jsonb_array_elements(v_comparisons) as comparison(value)
      on comparison.value ->> 'questionId' = question_item.value ->> 'id'
    group by question_item.value ->> 'category'
  ) as category_rows;

  select
    round(sum((category.value ->> 'score')::numeric * (category.value ->> 'weight')::numeric)
      / nullif(sum((category.value ->> 'weight')::numeric), 0))::integer
  into v_raw_score
  from jsonb_each(v_category_scores) as category(key, value)
  where category.value ->> 'score' is not null;

  v_total_count := jsonb_array_length(v_questions);

  insert into public.recipient_responses (experience_id, answers, final_response)
  values (v_experience_id, p_answers, p_final_response)
  returning id into v_response_id;

  return jsonb_build_object(
    'success', true,
    'responseId', v_response_id,
    'result', jsonb_build_object(
      'rawScore', v_raw_score,
      'totalQuestionCount', v_total_count,
      'answeredCount', v_answered_count,
      'categoryScores', v_category_scores,
      'comparisons', v_comparisons,
      'sharedAnswers', v_shared,
      'differences', v_differences,
      'unanswered', v_unanswered
    )
  );
end;
$$;

revoke execute on function public.submit_recipient_response(text, jsonb, text) from public;
grant execute on function public.submit_recipient_response(text, jsonb, text) to anon, authenticated;
