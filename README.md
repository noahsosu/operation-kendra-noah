# Connection Theory

**Some connections are worth investigating.**

Connection Theory is a playful, customizable compatibility experience. Creators build question-based experiences, share private recipient links, and review responses. The original private experience has been converted into Connection Theory Demo 1, a reusable showcase experience with configurable participant identities.

## Main routes

- `/platform` — product landing page
- `/register` and `/login` — customer accounts
- `/dashboard` — customer workspace
- `/create` — experience builder
- `/experience/:token` — public recipient experience
- `/results/:experienceId` — private customer results
- `/platform-admin` — platform-owner administration
- `/` and `/admin` — Connection Theory Demo 1 and its private response dashboard

## Stack

- React and Vite
- Supabase Auth, PostgreSQL, Row Level Security, RPC functions and Storage
- Vercel deployment

## Setup and deployment

Read [the Supabase and launch setup guide](app/supabase/SETUP.md) before configuring the live platform.

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel for Preview and Production. Use only the public publishable/anon key in browser builds. Never expose a Supabase service-role key.

The existing Supabase project and original `submissions` / `final_responses` tables must be preserved. Do not rerun the original response-storage migration. The standalone platform migration is additive and must be applied only after reviewing the instructions and approving the change.

## Development

From the `app` directory:

```bash
npm install
npm run lint
npm test
npm run build
npm run dev
```

Compatibility comparisons are intended for playful reflection, not scientific assessment or relationship prediction.
