import { expect, it } from 'vitest'
import { reconcile, type Feed } from './reconcile'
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
  expect(result.alerts.map((e) => [e.lane, e.review?.head, e.session?.id])).toEqual([
    ['Ready for re-review', 'one', 'chat']
  ])
  result.entries[0].dismissed = true
  fact.head = 'three'
  result = reconcile(result.entries, [feed], fresh, 6)
  expect(result.alerts).toEqual([])
  expect(result.entries[0].lane).toBe('Done')
  feed.facts = []
  expect(reconcile(result.entries, [feed], fresh, 7).entries[0].resolved).toBe(true)
})
