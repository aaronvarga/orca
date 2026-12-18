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
    r.state === 'approved' ||
    (e.assessment?.initial ? !isInitialReview(e) : !e.followUp || r.state === 'requested')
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

export function isInitialReview(e: Entry) {
  return e.review?.state === 'requested' && e.review.requested && !e.review.draft && !!e.head
}

export function awaitingReviewResult(e: Entry, now: number) {
  const a = e.assessment
  return !!(
    a &&
    e.session?.head === a.head &&
    e.head === a.head &&
    !e.resolved &&
    !e.dismissed &&
    (!a.result
      ? e.lane === (a.initial ? 'In progress' : 'Re-reviewing')
      : a.result === 'failed' &&
        e.lane === 'Needs attention' &&
        now - (a.completed ?? a.started) < 86400000)
  )
}
export function recommendsApproval(e: Entry) {
  return !!(
    !e.resolved &&
    !e.dismissed &&
    e.lane !== 'Approved' &&
    e.lane !== 'Done' &&
    e.review?.state !== 'approved' &&
    (e.assessment?.result === 'approve' || e.assessment?.result === 'approve-with-comments') &&
    e.assessment.head === e.head &&
    e.session?.head === e.head
  )
}

export function canRequestReviewApproval(e: Entry, data: Snapshot) {
  return (
    recommendsApproval(e) &&
    !!e.sourceId &&
    !!data.health[e.sourceId]?.last &&
    !data.health[e.sourceId]?.error &&
    !reviewBlocker(e, policyFor(data, e.project))
  )
}

export function canApprove(e: Entry, data: Snapshot) {
  return (
    e.lane === 'Ready to approve' &&
    e.assessment?.result === 'approve' &&
    canRequestReviewApproval(e, data)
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
    e.review.state !== 'approved' &&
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

export function initialReviewAction(e: Entry, data: Snapshot) {
  const policy = data.policies?.find((p) => p.project === e.project)?.policy
  const review = e.review
  if (
    data.busy ||
    !policy?.autoInitial ||
    e.lane !== 'Needs attention' ||
    e.initialReviewAttempted ||
    e.assessment ||
    e.session ||
    e.resolved ||
    e.dismissed ||
    !e.head ||
    review?.state !== 'requested' ||
    !review.requested ||
    !review.identity ||
    review.draft ||
    review.conflict ||
    (policy.waitForCi && review.ci !== 'SUCCESS' && review.ci !== 'NONE') ||
    !e.sourceId ||
    !data.health[e.sourceId]?.last ||
    data.health[e.sourceId]?.error ||
    !data.sources.some((s) => s.id === e.sourceId && s.enabled && s.prs)
  ) {
    return undefined
  }
  return data.recipes.find(
    ({ project, action }) =>
      project === e.project &&
      action.id === 'review' &&
      !action.disabled &&
      !!action.prompt.trim() &&
      (action.operation ?? 'Start session') === 'Start session' &&
      (action.reason === 'All' || e.reasons.includes(action.reason))
  )?.action
}
