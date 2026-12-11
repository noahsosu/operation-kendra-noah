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
