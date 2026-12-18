-- Connection Theory Demo 1 response storage
-- Public visitors can submit answers, but only authenticated admin users can read them.
-- Never put the Supabase service-role key in the frontend.

create table if not exists public.submissions (
  id uuid primary key,
  answers jsonb not null check (jsonb_typeof(answers) = 'object'),
  result jsonb not null check (jsonb_typeof(result) = 'object'),
  answered_count integer not null check (answered_count between 0 and 12),
  created_at timestamptz not null default now()
);

create table if not exists public.final_responses (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null unique references public.submissions(id) on delete cascade,
  choice text not null check (choice in ('talk', 'kevin', 'later')),
  created_at timestamptz not null default now()
);

alter table public.submissions enable row level security;
alter table public.final_responses enable row level security;

drop policy if exists "Visitors can submit questionnaire answers" on public.submissions;
create policy "Visitors can submit questionnaire answers"
  on public.submissions for insert to anon
  with check (
    jsonb_typeof(answers) = 'object'
    and jsonb_typeof(result) = 'object'
    and answered_count between 0 and 12
  );

drop policy if exists "Admins can read questionnaire submissions" on public.submissions;
create policy "Admins can read questionnaire submissions"
  on public.submissions for select to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can delete questionnaire submissions" on public.submissions;
create policy "Admins can delete questionnaire submissions"
  on public.submissions for delete to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Visitors can submit a final response" on public.final_responses;
create policy "Visitors can submit a final response"
  on public.final_responses for insert to anon
  with check (choice in ('talk', 'kevin', 'later'));

drop policy if exists "Admins can read final responses" on public.final_responses;
create policy "Admins can read final responses"
  on public.final_responses for select to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

grant usage on schema public to anon, authenticated;
grant insert on public.submissions to anon;
grant select, delete on public.submissions to authenticated;
grant insert on public.final_responses to anon;
grant select on public.final_responses to authenticated;
