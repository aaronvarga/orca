import { expect, it } from 'vitest'
import type { AgentJournalRenderItem } from '../agent-session/journal/agent-session-journal-types'
import { reviewVerdict } from './verdict'

it('only accepts the bound final verdict from a successful review turn', () => {
  const assessment = { id: 'run-1', head: 'abc123', started: 10 }
  const items: AgentJournalRenderItem[] = [
    {
      itemId: 'request',
      sequence: 1,
      revision: 1,
      observedAt: 11,
      body: {
        kind: 'message',
        role: 'user',
        blocks: [{ type: 'text', text: 'End with ORCA_REVIEW run-1 abc123 APPROVE or ISSUES' }]
      }
    },
    {
      itemId: 'turn',
      sequence: 2,
      revision: 1,
      observedAt: 12,
      body: {
        kind: 'turn',
        turnId: 'turn',
        userItemId: 'request',
        state: 'completed',
        outcome: 'success'
      }
    },
    {
      itemId: 'answer',
      sequence: 3,
      revision: 1,
      observedAt: 13,
      turnScope: { kind: 'turn', turnItemId: 'turn' },
      body: {
        kind: 'message',
        role: 'assistant',
        blocks: [{ type: 'text', text: 'No remaining findings.\nORCA_REVIEW run-1 abc123 APPROVE' }]
      }
    }
  ]
  expect(reviewVerdict(items, assessment)).toBe('approve')
  expect(reviewVerdict(items, { ...assessment, head: 'def456' })).not.toBe('approve')
  expect(reviewVerdict(items, { ...assessment, id: 'run-2' })).not.toBe('approve')
  expect(reviewVerdict(items.slice(0, 2), assessment)).not.toBe('approve')
  items[1].body = {
    kind: 'turn',
    turnId: 'turn',
    userItemId: 'request',
    state: 'completed',
    outcome: 'failure'
  }
  expect(reviewVerdict(items, assessment)).toBe('failed')
})

it('reads the original Claude review through its provider alias after a later user turn', () => {
  const assessment = { id: 'run-1', head: 'abc123', started: 10 }
  const row = (sequence: number, itemId: string, body: AgentJournalRenderItem['body']) => ({
    itemId,
    sequence,
    revision: 1,
    observedAt: 10 + sequence,
    body
  })
  const message = (role: 'user' | 'assistant', text: string) => ({
    kind: 'message' as const,
    role,
    blocks: [{ type: 'text' as const, text }]
  })
  const items: AgentJournalRenderItem[] = [
    row(
      1,
      'orca:review',
      message('user', 'End with ORCA_REVIEW run-1 abc123 APPROVE_WITH_COMMENTS')
    ),
    row(2, 'review-turn', {
      kind: 'turn',
      turnId: 'review-turn',
      userItemId: 'claude:echo',
      state: 'completed',
      outcome: 'success'
    }),
    {
      ...row(
        3,
        'draft',
        message(
          'assistant',
          'Approve with one nit.\nORCA_REVIEW run-1 abc123 APPROVE_WITH_COMMENTS'
        )
      ),
      turnScope: { kind: 'turn', turnItemId: 'review-turn' }
    },
    row(4, 'orca:follow-up', message('user', 'Does this need comments?')),
    row(5, 'unrelated-turn', {
      kind: 'turn',
      turnId: 'unrelated-turn',
      userItemId: 'orca:follow-up',
      state: 'completed',
      outcome: 'success'
    }),
    {
      ...row(6, 'follow-up', message('assistant', 'ORCA_REVIEW run-1 abc123 APPROVE')),
      turnScope: { kind: 'turn', turnItemId: 'unrelated-turn' }
    }
  ]
  const submissions = [
    { clientMessageId: 'review', providerItemId: 'claude:echo', dispatchState: 'accepted' as const }
  ]
  expect(reviewVerdict(items, assessment, submissions)).toBe('approve-with-comments')
  expect(
    reviewVerdict(items, assessment, [{ ...submissions[0], providerItemId: 'claude:wrong' }])
  ).toBeUndefined()
})
