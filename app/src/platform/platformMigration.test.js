import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const migrationUrl = new URL('../../supabase/migrations/20261211010000_create_standalone_platform.sql', import.meta.url)
const migration = readFileSync(migrationUrl, 'utf8')

describe('standalone platform database migration', () => {
  it('uses balanced PL/pgSQL dollar-quoted function bodies', () => {
    const delimiterCount = migration.match(/\$\$/g)?.length || 0
    expect(delimiterCount).toBeGreaterThan(0)
    expect(delimiterCount % 2).toBe(0)
    expect(migration).not.toMatch(/^as \$$/m)
    expect(migration).not.toMatch(/^\$;$/m)
  })

  it('defines the RPC functions used by customer, recipient and admin flows', () => {
    for (const functionName of [
      'get_public_experience',
      'submit_recipient_response',
      'get_customer_experience_results',
      'publish_customer_experience',
      'get_platform_admin_overview',
      'seed_platform_question_library',
    ]) {
      expect(migration).toContain(`function public.${functionName}(`)
    }
  })

  it('tracks whether the shared question library was initialized', () => {
    expect(migration).toContain("'questionLibraryInitialized', exists (select 1 from public.platform_questions)")
  })

  it('generates immutable recipient tokens on the database side', () => {
    expect(migration).toContain('function public.protect_experience_public_token()')
    expect(migration).toMatch(/before insert or update of public_token on public\.experiences/)
    expect(migration).toContain("new.public_token := replace(gen_random_uuid()::text, '-', '')")
  })

  it('only allows draft experiences to be published through the owner RPC', () => {
    expect(migration).toMatch(/function public\.publish_customer_experience\([\s\S]*?if v_experience\.status <> 'draft' then/)
  })

  it('prevents direct customer updates to published experiences', () => {
    expect(migration).toMatch(/create policy "Customers can update their own experiences"[\s\S]*?using \(owner_id = auth\.uid\(\) and status = 'draft'/)
    expect(migration).toMatch(/with check \(owner_id = auth\.uid\(\) and status = 'draft'/)
  })

  it('keeps anonymous access away from private experience and response tables', () => {
    expect(migration).toMatch(/create policy "Customers can read their own experiences"[\s\S]*?for select to authenticated/)
    expect(migration).toMatch(/create policy "Customers can read responses to their own experiences"[\s\S]*?for select to authenticated/)
    expect(migration).toContain('grant select, insert, update, delete on public.experiences to authenticated')
    expect(migration).not.toMatch(/grant .* on public\.experiences to anon/)
  })
})


const expansionUrl = new URL('../../supabase/migrations/20261219000000_expand_experience_modes_slots_and_results.sql', import.meta.url)
const expansion = readFileSync(expansionUrl, 'utf8')

describe('Connection Theory experience expansion migration', () => {
  it('uses valid balanced PostgreSQL dollar-quoted function bodies', () => {
    expect(expansion).not.toMatch(/^as \$(?:\r?\n)/m)
    expect(expansion).not.toMatch(/^\$;$/m)
    const delimiterCount = expansion.match(/\$\$/g)?.length || 0
    expect(delimiterCount).toBeGreaterThan(0)
    expect(delimiterCount % 2).toBe(0)
  })
  it('adds individual and group modes and respondent names', () => {
    expect(expansion).toContain("experience_mode text not null default 'individual'")
    expect(expansion).toContain("respondent_name text not null default 'Participant'")
    expect(expansion).toContain("'experienceMode', experience.experience_mode")
  })

  it('requires verified email for creator data access', () => {
    expect(expansion).toContain('function public.is_platform_email_verified()')
    expect(expansion).toContain('email_confirmed_at is not null')
    expect(expansion).toContain('public.is_platform_email_verified()')
  })

  it('limits individual experiences to one completed respondent while allowing group submissions', () => {
    expect(expansion).toContain("v_experience.experience_mode = 'individual' and exists")
    expect(expansion).toContain('public.submit_experience_response(')
    expect(expansion).toContain('respondent_name, answers, final_response')
  })

  it('includes saved profile and group images in private result payloads', () => {
    expect(expansion).toContain("'creatorImageUrl', experience.creator_image_url")
    expect(expansion).toContain("'recipientImageUrl', experience.recipient_image_url")
    expect(expansion).toContain("'coverImageUrl', experience.cover_image_url")
  })

  it('returns the creator closing message after a successful submission', () => {
    expect(expansion).toContain("'closingMessage', v_experience.closing_message")
    expect(expansion).toContain("'closingMessage', experience.closing_message")
  })

  it('returns creator answers only after a successful respondent submission', () => {
    expect(expansion).toContain("'creatorAnswers', v_experience.creator_answers")
    expect(expansion).toContain("'respondentName', trim(p_respondent_name)")
  })

  it('enforces permanent three-launch free allowance in the database', () => {
    expect(expansion).toContain('v_launched >= 3 + v_extra_slots')
    expect(expansion).toContain('where owner_id = auth.uid() and published_at is not null')
    expect(expansion).toContain('Customers can delete their own draft experiences')
  })

  it('requires verified email before creators can publish or inspect slot availability', () => {
    expect(expansion).toMatch(/function public\.get_creator_slot_status\([\s\S]*?not public\.is_platform_email_verified\(\)/)
    expect(expansion).toMatch(/function public\.publish_customer_experience\([\s\S]*?not public\.is_platform_email_verified\(\)/)
  })

  it('keeps payment processing disabled by default', () => {
    expect(expansion).toContain('payments_enabled boolean not null default false')
    expect(expansion).toContain("values (1, false, 'paystack')")
  })

  it('allows creators to pause and reopen participation without deleting results', () => {
    expect(expansion).toContain('function public.set_experience_participation(')
    expect(expansion).toContain('participation_open = p_is_open')
  })
  it('keeps private creator result RPCs authenticated-only', () => {
    expect(expansion).toContain('revoke all on function public.get_customer_experience_results(uuid) from public, anon, authenticated')
    expect(expansion).toContain('grant execute on function public.get_customer_experience_results(uuid) to authenticated')
  })

  it('prevents replacing or deleting images after an experience is launched', () => {
    expect(expansion).toContain('create policy "Owners upload draft experience images"')
    expect(expansion).toContain('create policy "Owners update draft experience images"')
    expect(expansion).toContain('create policy "Owners delete draft experience images"')
    expect(expansion.match(/experience\.status = 'draft'/g)?.length).toBeGreaterThanOrEqual(4)
  })

  it('validates every respondent answer against the published question snapshot', () => {
    expect(expansion).toContain("jsonb_object_length(p_answers) <> jsonb_array_length(v_experience.questions)")
    expect(expansion).toContain("question_item.value ->> 'id' = v_question_id")
    expect(expansion).toContain("option_item.value ->> 'id' = v_option_id")
    expect(expansion).toContain("jsonb_array_length(v_question -> 'options') <> 4")
  })

  it('validates creator baseline answers before consuming a launch slot', () => {
    expect(expansion).toContain('Complete a valid answer for every selected question before publishing.')
    expect(expansion).toContain('for update;')
    expect(expansion).toContain('perform 1 from auth.users where id = auth.uid() for update')
  })

  it('returns private experience results only to the verified owner', () => {
    expect(expansion).toContain('experience.owner_id = auth.uid()')
    expect(expansion).toContain('This experience does not exist or does not belong to your account.')
  })

})


const paymentMigrationUrl = new URL('../../supabase/migrations/20261219010000_add_paystack_slot_purchases.sql', import.meta.url)
const paymentMigration = readFileSync(paymentMigrationUrl, 'utf8')

describe('Paystack slot purchase infrastructure', () => {
  it('uses valid balanced PostgreSQL function delimiters', () => {
    expect(paymentMigration).not.toMatch(/^as \$(?:\r?\n)/m)
    expect(paymentMigration).not.toMatch(/^\$;$/m)
    const delimiterCount = paymentMigration.match(/\$\$/g)?.length || 0
    expect(delimiterCount).toBeGreaterThan(0)
    expect(delimiterCount % 2).toBe(0)
  })
  it('keeps checkout disabled and unpriced by default', () => {
    expect(paymentMigration).toContain('slot_price_kobo bigint not null default 0')
    expect(paymentMigration).toContain('payments_enabled')
  })

  it('stores payment transactions outside the browser Data API', () => {
    expect(paymentMigration).toContain('create table if not exists public.platform_payment_transactions')
    expect(paymentMigration).toContain('alter table public.platform_payment_transactions enable row level security')
    expect(paymentMigration).toContain('revoke all on public.platform_payment_transactions from public, anon, authenticated')
  })

  it('requires valid symmetric scoring snapshots before an experience can launch', () => {
    expect(paymentMigration).toContain('function public.is_valid_compatibility_matrix(p_matrix jsonb)')
    expect(paymentMigration).toContain('function public.enforce_experience_scoring_snapshot()')
    expect(paymentMigration).toContain('experiences_scoring_snapshot_guard')
    expect(paymentMigration).toContain('Every launched question must contain a valid, symmetric scoring matrix snapshot.')
  })

  it('provides owner-only billing settings and rejects zero-priced activation', () => {
    expect(paymentMigration).toContain('function public.get_platform_billing_settings()')
    expect(paymentMigration).toContain('function public.update_platform_billing_settings(')
    expect(paymentMigration).toContain('if p_payments_enabled and p_slot_price_kobo <= 0')
    expect(paymentMigration).toContain('grant execute on function public.update_platform_billing_settings(boolean, bigint) to authenticated')
  })

  it('only allows the service role to fulfil slot purchases', () => {
    expect(paymentMigration).toContain("auth.jwt() ->> 'role', '') <> 'service_role'")
    expect(paymentMigration).toContain('grant execute on function public.fulfill_platform_slot_purchase(text) to service_role')
    expect(paymentMigration).toContain("'paystack', v_payment.payment_reference")
  })
})

const checkoutFunctionUrl = new URL('../../supabase/functions/paystack-slot-checkout/index.ts', import.meta.url)
const webhookFunctionUrl = new URL('../../supabase/functions/paystack-webhook/index.ts', import.meta.url)
const checkoutFunction = readFileSync(checkoutFunctionUrl, 'utf8')
const webhookFunction = readFileSync(webhookFunctionUrl, 'utf8')

describe('Paystack Edge Functions', () => {
  it('requires an authenticated, email-confirmed creator and server-side payment settings', () => {
    expect(checkoutFunction).toContain('user.email_confirmed_at')
    expect(checkoutFunction).toContain('controls?.suspended')
    expect(checkoutFunction).toContain('Use your available free launch slots')
    expect(checkoutFunction).toContain('settings?.payments_enabled')
    expect(checkoutFunction).toContain('settings.slot_price_kobo')
    expect(checkoutFunction).toContain('SUPABASE_SERVICE_ROLE_KEY')
    expect(checkoutFunction).toContain('PAYSTACK_SECRET_KEY')
  })

  it('verifies webhook signatures and transaction details before fulfilment', () => {
    expect(webhookFunction).toContain('x-paystack-signature')
    expect(webhookFunction).toContain('SHA-512')
    expect(webhookFunction).toContain('/transaction/verify/')
    expect(webhookFunction).toContain('fulfill_platform_slot_purchase')
    expect(webhookFunction).toContain('Number(verification.data.amount)')
  })
})

const platformAuthUrl = new URL('../lib/platformAuth.js', import.meta.url)
const platformAuthSource = readFileSync(platformAuthUrl, 'utf8')

describe('creator password recovery', () => {
  it('uses a per-request PKCE verifier and challenge', () => {
    expect(platformAuthSource).toContain('RECOVERY_VERIFIER_KEY')
    expect(platformAuthSource).toContain("code_challenge_method: 's256'")
    expect(platformAuthSource).toContain("token?grant_type=pkce")
    expect(platformAuthSource).toContain('auth_code: code, code_verifier: verifier')
  })

  it('does not accept password recovery codes without the browser verifier', () => {
    expect(platformAuthSource).toContain('This password reset link was opened in a different browser or device.')
    expect(platformAuthSource).toContain('localStorage.removeItem(RECOVERY_VERIFIER_KEY)')
  })
})

const platformAdminUiUrl = new URL('./PlatformAdmin.jsx', import.meta.url)
const platformAdminUi = readFileSync(platformAdminUiUrl, 'utf8')

describe('platform owner billing controls', () => {
  it('keeps payment activation behind an explicit owner confirmation', () => {
    expect(platformAdminUi).toContain("['billing', 'Billing']")
    expect(platformAdminUi).toContain('Enable Paystack purchases')
    expect(platformAdminUi).toContain('window.confirm(')
    expect(platformAdminUi).toContain('savePlatformBillingSettings')
  })
})
