# Private response dashboard setup

The app is wired to Supabase for persistent submissions. Complete this one-time setup before testing submissions across devices.

## 1. Create the database

1. Create a free project at https://supabase.com/dashboard.
2. Open **SQL Editor** in that project.
3. Paste and run the contents of `supabase/migrations/20261211000000_create_response_storage.sql`.

The migration creates two tables. Public visitors can insert answers and a final choice, but cannot read submissions. Reads and deletes are restricted by Row Level Security to authenticated users whose Supabase Auth app metadata contains `role: admin`.

## 2. Create your admin account

1. In Supabase, open **Authentication → Users** and add your email/password as a user.
2. Open **SQL Editor** and run this statement, replacing the email with the exact admin email you created:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
  || jsonb_build_object('role', 'admin')
where email = 'YOUR_ADMIN_EMAIL';
```

3. Sign out and back in if you already had an active session. The dashboard checks this role and the database independently enforces it.

## 3. Configure Vercel

In the Vercel project, open **Settings → Environment Variables** and add these for Production and Preview:

- `VITE_SUPABASE_URL`: the Project URL from Supabase → Project Settings → API.
- `VITE_SUPABASE_ANON_KEY`: the publishable/anon key from Supabase → Project Settings → API.

Use only the publishable/anon key in the frontend. **Never use the service-role key** in Vercel frontend variables or commit it to GitHub.

Redeploy after adding the variables. The same values can be placed in `app/.env.local` for local development (that file is gitignored by the existing `*.local` rule).

## 4. Open the dashboard

Visit `https://YOUR-VERCEL-DOMAIN/admin` and sign in with the admin email/password. The dashboard lists each completed submission, all 12 answers, the compatibility report, and the final choice. It also includes a delete action.

## Data behaviour

- Answers are saved when the questionnaire is completed and the results screen is reached.
- Kendra's final choice is saved separately when she selects one of the final response buttons.
- The dashboard can only read data after admin sign-in.
- If the database is not configured or a save fails, the experience continues, but a visible save-status note appears. Do not treat a failed save as a recorded submission.
- A visitor who leaves before completing the questionnaire will not create a completed submission.
