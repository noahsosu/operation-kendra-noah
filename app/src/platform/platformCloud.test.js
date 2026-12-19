import { describe, expect, it } from 'vitest'
import { mapExperienceRow } from './platformCloud'

describe('cloud experience row mapping', () => {
  it('restores builder fields, selected questions, creator answers and uploaded images', () => {
    const row = {
      id: '0d6d2a1e-1d75-4ac0-8e2f-29b53a9cb001',
      title: 'A small story',
      status: 'published',
      public_token: 'abc123',
      recipient_responses: [{ count: 3 }],
      created_at: '2026-12-11T10:00:00Z',
      updated_at: '2026-12-11T11:00:00Z',
      creator_name: 'Alex',
      recipient_name: 'Sam',
      direction: 'We are creating this together',
      welcome_message: 'Hello',
      closing_message: 'Thanks',
      theme: 'sage',
      cover_image_url: 'https://example.com/cover.jpg',
      creator_image_url: null,
      recipient_image_url: 'https://example.com/recipient.jpg',
      draft_data: { selectedIds: ['q1'], customQuestions: [] },
      questions: [{ id: 'q1', prompt: 'Question', options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }] }],
      creator_answers: { q1: 'q1-a' },
    }
    const record = mapExperienceRow(row)
    expect(record.status).toBe('published')
    expect(record.publicToken).toBe('abc123')
    expect(record.responseCount).toBe(3)
    expect(record.data.creatorName).toBe('Alex')
    expect(record.data.otherName).toBe('Sam')
    expect(record.data.selectedIds).toEqual(['q1'])
    expect(record.data.questionSnapshots).toHaveLength(1)
    expect(record.data.creatorAnswers).toEqual({ q1: 'q1-a' })
    expect(record.data.images).toEqual({
      cover: 'https://example.com/cover.jpg',
      recipient: 'https://example.com/recipient.jpg',
    })
  })

  it('derives selected question IDs from stored question snapshots when draft metadata is absent', () => {
    const record = mapExperienceRow({
      id: 'cloud-id',
      title: 'Untitled',
      questions: [{ id: 'q8' }],
      draft_data: {},
    })
    expect(record.data.selectedIds).toEqual(['q8'])
    expect(record.responseCount).toBe(0)
  })
})
