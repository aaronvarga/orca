import { actions, policyFor, type Entry, type Snapshot, type ReviewPolicy } from './model'

export function reviewBlocker(e: Entry, policy: ReviewPolicy): string | undefined {
  const r = e.review
  if (
    !r ||
    !r.account ||
    !r.identity ||
    !e.head ||
    e.resolved ||
    e.dismissed ||
    r.draft ||
    !e.followUp ||
    r.state === 'requested'
  ) {
    return 'Review unavailable'
  }
  if (r.conflict) {
    return 'Merge conflict'
  }
  if (r.ci !== 'SUCCESS' && r.ci !== 'NONE') {
    return r.ci ? 'Waiting for passing CI' : 'CI status unknown'
  }
  if (policy.resolved && r.outstanding !== 0) {
    return 'Unresolved discussions'
  }
  return undefined
}
export function canApprove(e: Entry, data: Snapshot) {
  return (
    e.lane === 'Ready to approve' &&
    e.assessment?.result === 'approve' &&
    e.assessment.head === e.head &&
    e.session?.head === e.head &&
    !!e.sourceId &&
    !!data.health[e.sourceId]?.last &&
    !data.health[e.sourceId]?.error &&
    !reviewBlocker(e, policyFor(data, e.project))
  )
}
export function eligible(e: Entry, data: Snapshot, now: number) {
  const p = policyFor(data, e.project)
  const a = actions(data, e.project).find((a) => a.id === 'review')
  return !!(
    p.automatic &&
    a &&
    !a.disabled &&
    (a.reason === 'All' || e.reasons.includes(a.reason)) &&
    (a.operation ?? 'Start session') === 'Start session' &&
    e.lane === 'Ready for re-review' &&
    !e.assessment &&
    e.review &&
    e.review.state !== 'requested' &&
    !e.review.draft &&
    e.head &&
    e.followUp &&
    !e.resolved &&
    !e.dismissed &&
    e.sourceId &&
    data.health[e.sourceId]?.last &&
    !data.health[e.sourceId]?.error &&
    now - e.changed >= p.delay * 60000 &&
    (!p.waitForCi || e.review.ci === 'SUCCESS' || e.review.ci === 'NONE')
  )
}
