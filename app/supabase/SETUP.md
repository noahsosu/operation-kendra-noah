# Connection Theory setup

The app is wired to Supabase for persistent submissions. Complete this one-time setup before testing submissions across devices.

## 1. Use the existing database

This repository is connected to the existing Supabase project. Its current dashboard name is `connection-theory-demo-1`; rename that project to **Connection Theory** in Supabase Project Settings when convenient. Keep the same project and project ID; do not create a replacement project.

The original `submissions` and `final_responses` tables and their Row Level Security policies already exist in the live project. The migration history may not list the original setup migration, so do not use migration history alone to decide whether the original schema is missing.

**Do not rerun** `supabase/migrations/20261211000000_create_response_storage.sql` against the existing project. It is the original backend setup, not the standalone platform migration. Verify that the two original tables and their policies remain present before proceeding.

The original backend allows public visitors to insert answers and a final choice, but restricts reads and deletes to authenticated users whose Supabase Auth app metadata contains `role: admin`.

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
- The recipient's final choice is saved separately when she selects one of the final response buttons.
- The dashboard can only read data after admin sign-in.
- If the database is not configured or a save fails, the experience continues, but a visible save-status note appears. Do not treat a failed save as a recorded submission.
- A visitor who leaves before completing the questionnaire will not create a completed submission.

---

# Standalone multi-user platform setup

The standalone platform uses additional tables, storage and protected RPC functions. This setup is additive; it does not replace the original `submissions` and `final_responses` tables or the existing `/admin` dashboard.

## Apply the platform migration

1. Open the existing Supabase project (project ID `zanaobwoqanixvxpjskp`). Its dashboard name can be changed to **Connection Theory** without changing its project ID or database.
2. Open **SQL Editor**.
3. Do not run `migrations/20261211000000_create_response_storage.sql`; the original tables and policies are already present in this project.
4. After the standalone migration has completed its final review and you have approved applying it, run the complete contents of `migrations/20261211010000_create_standalone_platform.sql`.
5. Then run `migrations/20261219000000_expand_experience_modes_slots_and_results.sql` in the same SQL Editor. This second additive migration adds individual/group modes, named responses, verified-email enforcement, permanent launch slots and participation controls.
6. Run `migrations/20261219010000_add_paystack_slot_purchases.sql`. This adds the server-only Paystack transaction ledger and checkout price setting. Payments remain disabled and the price remains zero.
7. Run `tests/standalone_platform_smoke.sql` in SQL Editor to verify all migrations, tables, RLS flags, RPC functions and the image bucket.
8. Confirm the new tables exist:
   - `experiences`
   - `recipient_responses`
   - `platform_questions`
   - `platform_question_suggestions`
   - `platform_reports`
   - `platform_settings`
   - `platform_user_controls`
   - `platform_slot_credit_grants`
   - `platform_billing_settings`

The migrations create the public `experience-images` storage bucket, ownership policies, Row Level Security policies and RPC functions used by the customer, recipient and administrator interfaces.


## Paystack infrastructure (built, intentionally inactive)

The checkout and signed webhook Edge Functions are included in `supabase/functions/`:

- `paystack-slot-checkout` validates the signed-in, email-confirmed creator, reads the server-side price, creates a pending transaction and initializes Paystack.
- `paystack-webhook` verifies the Paystack HMAC signature, independently verifies the transaction with Paystack, checks the amount/currency/reference against the pending transaction, and grants slots exactly once.

When you later authorize payment activation, deploy the functions from the `app` directory:

```bash
supabase functions deploy paystack-slot-checkout
supabase functions deploy paystack-webhook --no-verify-jwt
```

Set these Edge Function secrets only when you are ready to configure payments:

- `PAYSTACK_SECRET_KEY` (server-side only; never a Vercel frontend variable)
- `SITE_URL` (the public Connection Theory URL)

Configure the Paystack webhook URL as `https://<project-ref>.supabase.co/functions/v1/paystack-webhook`.

Keep `platform_billing_settings.payments_enabled = false` and `slot_price_kobo = 0` during initial testing. No checkout is offered until both are explicitly configured. After the Edge Functions and webhook are deployed and tested, the platform owner can set the price and explicitly enable purchases from `/platform-admin` → **Billing**. The screen requires a confirmation before activation.

## Platform owner account

Use the existing administrator account if it is the account you want to own the platform. Confirm its Supabase Auth **app metadata** contains:

```json
{ "role": "admin" }
```

If it does not, use the SQL role update in the earlier setup section, sign out, and sign in again. Do not put the role in editable user metadata.

After the migration, visit `/platform-admin` and sign in. The first successful administrator overview request seeds the shared 30-question library into `platform_questions`. The administrator can then manage the library, review suggestions, manage reports and change platform settings.

## Customer and recipient workflow

1. Register a normal customer account at `/register`.
2. Create an experience and choose questions.
3. Add images if wanted. Images are compressed in the browser and uploaded to the `experience-images` bucket when the draft is saved.
4. Complete your own answers to every selected question.
5. Save the draft. It is stored in `experiences` and scoped to its owner by RLS.
6. Publish. The database function verifies ownership and validates every creator answer before generating an active public link.
7. Open the recipient link in a private/incognito browser window. The recipient does not need an account.
8. Submit recipient answers. The public RPC validates the token and every question/option ID before inserting a response.
9. Return to the customer dashboard and open the results page.

## Security boundaries

- The browser uses only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- Never add a service-role key to Vercel frontend variables or commit one to GitHub.
- Customer experience rows are owner-scoped by RLS.
- Recipient answers are submitted through a database function; there is no anonymous table-read policy.
- The public experience function returns only fields required by the recipient page. It does not return creator answers, owner email or private account data.
- Customer results are returned only after the database function verifies `auth.uid() = owner_id`.
- Administrator RPCs independently verify `app_metadata.role = 'admin'`. The browser role check is only a UI guard.
- Suspended accounts are blocked from customer data operations by RLS and storage policies.
- The image bucket is public so recipients can load images without an account. This means uploaded draft images are also retrievable by anyone who obtains the direct image URL, even before publication. Upload only photos you are comfortable sharing. Upload, replacement and deletion are restricted to the signed-in owner folder.
- Registration and maintenance settings are checked by the registration interface and by a database trigger on `auth.users`, so direct Auth API sign-ups are also blocked when registration is closed. Existing platform administrators can still be provisioned.

## Manual verification checklist

- [ ] Verify the original tables and policies are present; do not rerun the original base migration.
- [ ] After explicit approval, run only the standalone platform migration.
- [ ] Confirm the `experience-images` bucket exists and is public.
- [ ] Sign in to `/platform-admin` with the platform-owner account.
- [ ] Confirm the shared question library contains 30 questions.
- [ ] Register a separate normal customer account.
- [ ] Confirm the normal customer cannot open `/platform-admin`.
- [ ] Save an experience and verify it appears in `experiences`.
- [ ] Confirm a second customer cannot read or edit the first customer's experience.
- [ ] Publish an experience and copy its recipient link.
- [ ] Open the recipient link in a private browser without signing in.
- [ ] Submit recipient answers and verify a row appears in `recipient_responses`.
- [ ] Sign in as the owner and verify the results page shows only that owner's responses.
- [ ] Verify the original `/` experience and `/admin` dashboard still work.

## Authentication and Vercel settings before private testing

1. In Supabase, open **Authentication → URL Configuration**.
2. Set the Site URL to the Vercel application domain.
3. Add the production domain and the exact Vercel Preview domain used for testing to Redirect URLs.
4. Decide whether email confirmation is enabled. If enabled, test the confirmation email and redirect before testing registration.
5. In the existing Vercel project, confirm the Root Directory is still `app`.
6. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to both Preview and Production environments. Use only the public anon/publishable key.
7. Redeploy Preview after changing environment variables. Do not switch Production or merge the PR during private testing.

## Expanded private-test checklist

Use two separate customer accounts and a separate private/incognito recipient session.

- [ ] Customer A and Customer B can each register, sign in, refresh and sign out.
- [ ] Customer B cannot read Customer A's experiences or results, even by entering a copied URL.
- [ ] A customer can create, save, reopen, duplicate and delete a draft.
- [ ] Images persist after reload. Duplicating a draft copies its stored images so deleting the original does not break the duplicate.
- [ ] A published experience is not editable as a draft. Use Duplicate to create an editable copy.
- [ ] An administrator-archived experience cannot be republished by its owner.
- [ ] Recipient tokens are generated by the database and cannot be supplied or changed by a customer.
- [ ] A recipient can open a published link and submit answers without registering.
- [ ] Invalid question IDs and invalid option IDs are rejected by the database.
- [ ] Customer A sees recipient submissions and the playful answer comparison, including the score disclaimer.
- [ ] Customer B cannot access Customer A's result data.
- [ ] The platform owner can review question suggestions and reports, manage the shared library, change registration/maintenance settings, suspend a customer and archive an experience.
- [ ] Suspended customers cannot use protected data or image operations.
- [ ] The original experience at `/` and original administrator dashboard at `/admin` still work.

## Final launch gate

Before production launch, all GitHub Actions checks must pass and the Vercel Preview must be Ready. Resolve any SQL Editor or private-test failure before merging. Review the final pull-request diff and obtain explicit approval before merging to `main`.


## Owner's final manual setup checklist

Complete these steps with guidance before opening the platform to users:

1. Rename the existing Supabase project to **Connection Theory** in Project Settings → General. Keep project ID `zanaobwoqanixvxpjskp`; do not create a new project.
2. Before any database change, create a Supabase database backup/export or confirm the available restore point.
3. Review and apply these migrations in order in the existing project's SQL Editor: `20261211010000_create_standalone_platform.sql`, `20261219000000_expand_experience_modes_slots_and_results.sql`, then `20261219010000_add_paystack_slot_purchases.sql`.
4. Run `tests/standalone_platform_smoke.sql` after all three migrations and resolve every failure.
5. Confirm the existing platform-owner Auth account still has `app_metadata.role = 'admin'`.
6. In Supabase Authentication → URL Configuration, set the Site URL and allowed Redirect URLs to the Vercel production domain and the preview domain used for testing.
7. In Vercel → Settings → Environment Variables, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for Preview and Production. Never add the service-role key to frontend variables.
8. Keep Vercel's project root directory set to `app`. The Vercel project has already been renamed to `connection-theory`; its existing production domain is preserved.
9. Deploy the `paystack-slot-checkout` and `paystack-webhook` Edge Functions only when the payment configuration stage is approved. Keep payments disabled and the slot price at zero for initial launch testing.
10. After the build-rate limit clears, create a Preview deployment and complete the expanded private-test checklist above using two customer accounts and one recipient session.
11. Review the pull request diff and approve the merge to `main` only after all tests pass. Then approve the production deployment.

### GitHub rename

The repository itself still has its old name. Rename it manually in GitHub → repository Settings → General → Repository name to `connection-theory`. GitHub normally redirects the old repository URL, but update any external references or integrations if GitHub/Vercel prompts you to do so.
