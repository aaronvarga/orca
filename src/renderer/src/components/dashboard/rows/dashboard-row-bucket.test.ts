import { expect, it } from 'vitest'
import type { AgentStatusEntry } from '#shared/agent-status/contracts/agent-status-types'
import { dashboardRowBucketProjection } from '../../../store/slices/agent-status/projection/dashboard-row-bucket'

it('keeps a completed turn in Done after acknowledgment while a never-run session remains idle', () => {
  const entry: AgentStatusEntry = {
    paneKey: 'completed:leaf',
    state: 'done',
    prompt: 'Review changes',
    updatedAt: 100,
    stateStartedAt: 100,
    stateHistory: []
  }
  const row = { paneKey: entry.paneKey, entry, state: 'done' as const, startedAt: 50 }
  const liveTurns = new Map([[entry.paneKey, entry]])
  const unread = dashboardRowBucketProjection(row, { liveTurns, acknowledgedTurnStartedAt: {} })
  const read = dashboardRowBucketProjection(row, {
    liveTurns,
    acknowledgedTurnStartedAt: { [entry.paneKey]: 100 }
  })
  expect([unread.bucket, unread.unseen, read.bucket, read.unseen]).toEqual([
    'done',
    true,
    'done',
    false
  ])
  const empty = dashboardRowBucketProjection(
    { ...row, entry: { ...entry, sessionBoundary: true } },
    {
      liveTurns,
      acknowledgedTurnStartedAt: { [entry.paneKey]: 100 }
    }
  )
  expect(empty.bucket).toBe('idle')
})
