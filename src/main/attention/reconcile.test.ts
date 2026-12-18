import { expect, it, vi } from 'vitest'
import { reconcile, type Feed } from './reconcile'
import { defaultPolicy, empty, type Snapshot } from '../../shared/attention/model'
import {
  canApprove,
  canRequestReviewApproval,
  initialReviewAction,
  recommendsApproval
} from '../../shared/attention/readiness'
import { savedSchema } from './commands'
import { applyAssessment, handleItem } from './review-actions'

vi.mock('./alerts', () => ({ retire: () => {} }))
function reviewFeed(): Feed {
  return {
    kind: 'prs',
    since: 1,
    source: {
      id: 'a',
      account: 'alice',
      project: 'one',
      provider: 'GitHub',
      label: 'One',
      scope: 'org/repo',
      enabled: true,
      prs: true,
      approvals: false,
      pipeline: '',
      stage: '',
      result: 'any'
    },
    facts: [
      {
        title: 'Review',
        repo: 'org/repo',
        url: 'https://github.com/org/repo/pull/5',
        reasons: ['Review requested'],
        revision: 'v1',
        updated: '2026-12-15'
      }
    ]
  }
}
it('preserves handled reviews across reloads and only resurfaces new revisions once across overlapping feeds', () => {
  const feed = reviewFeed()
  const first = reconcile([], [feed], new Set(), 1)
  expect(first.alerts).toEqual([])
  first.entries[0].lane = 'Done'
  const same = reconcile(JSON.parse(JSON.stringify(first.entries)), [feed], new Set(['aprs']), 2)
  expect(same.entries[0].lane).toBe('Done')
  expect(same.alerts).toEqual([])
  feed.facts[0].revision = 'v2'
  const next = reconcile(
    same.entries,
    [feed, { ...feed, source: { ...feed.source, id: 'b' } }],
    new Set(['aprs', 'bprs']),
    3
  )
  expect(next.entries.map((e) => e.lane)).toEqual(['Needs attention'])
  expect(next.alerts).toHaveLength(1)
  next.entries[0].lane = 'Snoozed'
  next.entries[0].until = 6
  expect(reconcile(next.entries, [feed], new Set(), 5).alerts).toEqual([])
  expect(reconcile(next.entries, [feed], new Set(), 6).alerts).toHaveLength(1)
})

it('tracks my review through replies, changed heads, approval and closure independently of other votes', () => {
  const feed = reviewFeed()
  const fact = feed.facts[0]
  fact.head = 'one'
  fact.approved = true
  fact.review = {
    state: 'feedback',
    submitted: '2026-12-12T10:00:00Z',
    requested: false,
    open: 1,
    resolved: 0,
    draft: false,
    head: 'one'
  }
  const fresh = new Set(['aprs'])
  let result = reconcile([], [feed], fresh, 1)
  expect(result.entries[0].lane).toBe('Waiting on author')
  result.entries[0].session = { workspace: 'workspace', id: 'chat', head: 'one' }
  fact.review = { ...fact.review, reply: '2026-12-12T11:00:00Z' }
  result = reconcile(result.entries, [feed], fresh, 2)
  expect(result.alerts.map((e) => e.followUp)).toEqual(['Author replied'])
  expect(reconcile(JSON.parse(JSON.stringify(result.entries)), [feed], fresh, 3).alerts).toEqual([])
  fact.review = { ...fact.review, state: 'approved', submitted: '2026-12-12T12:00:00Z' }
  result = reconcile(result.entries, [feed], fresh, 4)
  expect(result.entries[0].lane).toBe('Approved')
  fact.head = 'two'
  result = reconcile(result.entries, [feed], fresh, 5)
  expect(result.alerts).toEqual([])
  expect(result.entries[0]).toMatchObject({ lane: 'Approved', session: { id: 'chat' } })
  expect(result.entries[0].followUp).toBeUndefined()
  result.entries[0].lane = 'Ready for re-review'
  result.entries[0].followUp = 'New commits'
  result = reconcile(result.entries, [feed], fresh, 6)
  expect(result.entries[0].lane).toBe('Approved')
  expect(result.alerts).toEqual([])
  fact.review = { ...fact.review, state: 'invalidated' }
  result = reconcile(result.entries, [feed], fresh, 7)
  expect(result.alerts.map((e) => [e.lane, e.review?.head, e.session?.id])).toEqual([
    ['Ready for re-review', 'one', 'chat']
  ])
  result.entries[0].dismissed = true
  fact.head = 'three'
  result = reconcile(result.entries, [feed], fresh, 8)
  expect(result.alerts).toEqual([])
  expect(result.entries[0].lane).toBe('Done')
  feed.facts = []
  expect(reconcile(result.entries, [feed], fresh, 9).entries[0].resolved).toBe(true)
})

it('surfaces feedback resolution only when the last watched thread closes', () => {
  const feed = reviewFeed()
  const fact = feed.facts[0]
  fact.head = 'one'
  fact.review = {
    state: 'feedback',
    submitted: '2026-12-12T10:00:00Z',
    requested: false,
    open: 2,
    resolved: 0,
    draft: false
  }

  const fresh = new Set(['aprs'])
  const first = reconcile([], [feed], fresh, 1)
  fact.review = { ...fact.review, open: 1, resolved: 1 }
  const partial = reconcile(first.entries, [feed], fresh, 2)
  expect(partial.entries[0].lane).toBe('Waiting on author')
  fact.review = { ...fact.review, open: 0, resolved: 2 }
  const complete = reconcile(partial.entries, [feed], fresh, 3)
  expect(complete.alerts.map((row) => [row.lane, row.followUp])).toEqual([
    ['Ready for re-review', 'Feedback resolved']
  ])
  expect(reconcile(complete.entries, [feed], fresh, 4).alerts).toEqual([])
})

it('claims a project’s configured review once across duplicate launches and persisted head changes', async () => {
  const feed = reviewFeed()
  feed.source.id = '39ac8a23-2fc3-43df-9916-ef747e5b44b2'
  const fact = feed.facts[0]
  fact.head = 'one'
  fact.review = {
    state: 'requested',
    account: 'alice',
    identity: 'alice',
    outstanding: 0,
    requested: true,
    open: 0,
    resolved: 0,
    draft: false,
    ci: 'PENDING'
  }
  const data: Snapshot = {
    ...empty,
    sources: [feed.source],
    policies: [{ project: 'one', policy: { ...defaultPolicy, autoInitial: true } }],
    recipes: [
      {
        project: 'one',
        action: {
          id: 'review',
          label: 'Review',
          reason: 'Review requested',
          agent: 'claude',
          prompt: '/review-pr',
          disabled: false
        }
      }
    ],
    health: { [feed.source.id]: { last: 1 } },
    entries: reconcile([], [feed], new Set(), 1).entries
  }
  expect(initialReviewAction(data.entries[0], data)).toBeUndefined()
  fact.review.ci = 'SUCCESS'
  data.entries = reconcile(data.entries, [feed], new Set(), 2).entries
  const entry = data.entries[0]
  expect(initialReviewAction(entry, data)?.prompt).toBe('/review-pr')

  const claim = {
    type: 'assess' as const,
    id: entry.id,
    revision: entry.revision,
    run: '23ba848c-cc9c-437e-86d6-29d41dba520b',
    initial: true,
    automatic: true
  }
  const claims = new Map()
  const noop = () => {}
  await handleItem(data, claim, claims, noop, noop)
  await expect(handleItem(data, claim, claims, noop, noop)).rejects.toThrow(
    'Review already in progress'
  )
  fact.review.open = 1
  data.entries = reconcile(data.entries, [feed], new Set(), 3).entries
  expect(data.entries[0].assessment?.id).toBe(claim.run)

  await handleItem(
    data,
    {
      ...claim,
      type: 'finish',
      delivered: true,
      session: { workspace: 'work', id: 'chat', head: 'one' }
    },
    claims,
    noop,
    noop
  )
  await handleItem(data, { ...claim, type: 'assessed', result: 'approve' }, claims, noop, noop)
  expect(data.entries[0].lane).toBe('Ready to approve')
  expect(canApprove(data.entries[0], data)).toBe(true)
  expect(data.entries[0].session?.id).toBe('chat')

  const completed = data.entries[0]
  completed.review = { ...completed.review!, ci: 'PENDING' }
  applyAssessment(completed, data, completed.assessment!.completed!)
  expect(completed.lane).toBe('Needs attention')
  expect(canApprove(completed, data)).toBe(false)

  const restored = savedSchema.parse(JSON.parse(JSON.stringify({ data, feeds: [feed] })))
  fact.head = 'two'
  const current = reconcile(restored.data.entries, [feed], new Set(), 4).entries[0]
  expect(current.lane).toBe('Needs attention')
  expect(initialReviewAction(current, data)).toBeUndefined()
})

it('keeps a manual first review with draft comments out of the plain approval path', async () => {
  const feed = reviewFeed()
  const fact = feed.facts[0]
  fact.head = 'one'
  fact.review = {
    state: 'requested',
    account: 'alice',
    identity: 'alice',
    requested: true,
    open: 0,
    resolved: 0,
    draft: false,
    outstanding: 0,
    ci: 'SUCCESS'
  }
  const [entry] = reconcile([], [feed], new Set(), 1).entries
  const data = { ...empty, sources: [feed.source], entries: [entry], health: { a: { last: 1 } } }
  const command = {
    id: entry.id,
    revision: entry.revision,
    run: '23ba848c-cc9c-437e-86d6-29d41dba520b'
  }
  const claims = new Map()
  const noop = () => {}
  await handleItem(
    data,
    { ...command, type: 'assess', initial: true, automatic: false },
    claims,
    noop,
    noop
  )
  await handleItem(
    data,
    {
      ...command,
      type: 'finish',
      delivered: true,
      session: { workspace: 'work', id: 'chat', head: 'one' }
    },
    claims,
    noop,
    noop
  )
  const started = entry.assessment!.started
  entry.assessment!.started = started - 30 * 60000
  applyAssessment(entry, data, started)
  expect(entry.assessment?.result).toBe('failed')
  await handleItem(
    data,
    { ...command, type: 'assessed', result: 'approve-with-comments' },
    claims,
    noop,
    noop
  )
  expect(entry.assessment?.result).toBe('approve-with-comments')
  expect(entry.lane).toBe('Needs attention')
  expect(canApprove(entry, data)).toBe(false)
  expect(canRequestReviewApproval(entry, data)).toBe(true)
  entry.review!.ci = 'PENDING'
  expect(recommendsApproval(entry)).toBe(true)
  expect(canRequestReviewApproval(entry, data)).toBe(false)
  entry.review!.ci = 'SUCCESS'
  entry.head = 'two'
  expect(recommendsApproval(entry)).toBe(false)
})
