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
  items[1].body = { kind: 'turn', turnId: 'turn', state: 'completed', outcome: 'failure' }
  expect(reviewVerdict(items, assessment)).toBe('failed')
})
