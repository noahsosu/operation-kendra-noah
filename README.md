# Connection Theory
Some connections are worth investigating.\n\nConnection Theory is an interactive, playful compatibility experience.


## Private response dashboard

The app includes a private admin dashboard at `/admin`. Completed questionnaire answers and the final choice are stored in Supabase; only an authenticated admin account can read or delete them.

Follow [the Supabase setup guide](app/supabase/SETUP.md) before deploying the response-storage feature. Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel. Never expose a Supabase service-role key in frontend code.
