import {
  needsAttention,
  type Entry,
  type Fact,
  type Source,
  type Review
} from '../../shared/attention/model'
export type Feed = {
  source: Source
  kind: 'prs' | 'approvals' | 'pipeline'
  facts: Fact[]
  baseline?: number
  since: number
}
function reviewProgress(fact: Fact, review: Review, prev?: Entry) {
  const prior = prev?.review
  const submitted = review.submitted !== prior?.submitted || review.state !== prior?.state
  const stamp = review.state === 'feedback' && review.submitted && Date.parse(review.submitted)
  const replied =
    review.reply &&
    (stamp ? Date.parse(review.reply) > stamp : prior && !submitted && review.reply !== prior.reply)
  const head = review.head ?? (!submitted ? prior?.head : undefined) ?? fact.head
  let followUp: Entry['followUp']
  if (review.state === 'approved') {
    followUp = undefined
  } else if (
    review.state === 'invalidated' ||
    (prior?.state === 'approved' && review.state === 'requested')
  ) {
    followUp = 'Approval invalidated'
  } else if (review.state !== 'requested' && head && fact.head && head !== fact.head) {
    followUp = 'New commits'
  } else if (
    review.state === 'feedback' &&
    review.open === 0 &&
    review.resolved > 0 &&
    (submitted ||
      prior?.open ||
      (prev?.followUp === 'Feedback resolved' && review.reply === prior?.reply))
  ) {
    followUp = 'Feedback resolved'
  } else if (replied && review.state !== 'requested') {
    followUp = 'Author replied'
  } else if (review.requested && prior && !prior.requested && !submitted) {
    followUp = 'Review requested again'
  } else if (!submitted && prev?.followUp) {
    followUp = prev.followUp
  }
  const lane: Entry['lane'] = review.draft
    ? 'Waiting on author'
    : followUp
      ? 'Ready for re-review'
      : review.state === 'approved'
        ? 'Approved'
        : review.state === 'feedback'
          ? 'Waiting on author'
          : 'Needs attention'
  const revision = JSON.stringify([
    fact.head,
    review.state,
    review.submitted,
    review.reply,
    review.resolved,
    review.requested,
    review.draft,
    review.identity,
    review.outstanding,
    review.open
  ])
  return { review: { ...review, head }, followUp, revision, lane }
}

export function reconcile(old: Entry[], feeds: Feed[], fresh: Set<string>, now: number) {
  const rows = new Map(old.map((e) => [e.id, e]))
  const active = new Set<string>()
  const alerts: Entry[] = []
  for (const { source: s, kind, facts } of feeds) {
    for (const fact of facts) {
      const owner = JSON.stringify([s.provider, s.account, s.project])
      const id = JSON.stringify([owner, fact.url, kind === 'pipeline' ? fact.revision : ''])
      if (active.has(id)) {
        continue
      }
      active.add(id)
      const prev = rows.get(id)
      const progress = fact.review ? reviewProgress(fact, fact.review, prev) : undefined
      const sameInitialReview =
        prev?.assessment?.initial &&
        prev.head === fact.head &&
        fact.review?.state === 'requested' &&
        fact.review.requested &&
        !fact.review.draft &&
        fact.review.identity === prev.review?.identity
      const revision = sameInitialReview ? prev.revision : (progress?.revision ?? fact.revision)
      const migratingRequest =
        !prev?.review &&
        prev?.head === fact.head &&
        !prev?.resolved &&
        fact.review?.state === 'requested'
      // Clear follow-ups queued by older builds for approvals the provider still recognizes.
      const staleApprovedFollowUp =
        fact.review?.state === 'approved' &&
        prev?.followUp &&
        (['Ready for re-review', 'Re-reviewing', 'Ready to approve'].includes(prev.lane) ||
          (prev.assessment && !prev.assessment.initial))
      const changed =
        !prev ||
        prev.resolved ||
        staleApprovedFollowUp ||
        (!migratingRequest && revision !== prev.revision)
      const suggested =
        progress?.lane ??
        (fact.reasons.every((r) => r === 'Waiting') ? 'Waiting' : 'Needs attention')
      const asleep = prev?.lane === 'Snoozed' && (prev.until ? prev.until > now : !changed)
      const wake = prev?.lane === 'Snoozed' && !asleep
      const dismissed =
        prev?.dismissed ||
        (prev?.lane === 'Done' && !prev.resolved && !prev.review && !!fact.review)
      const lane = dismissed ? 'Done' : asleep ? 'Snoozed' : changed || wake ? suggested : prev.lane
      const entry: Entry = {
        ...fact,
        ...progress,
        revision,
        sourceId: s.id,
        initialReviewAttempted: prev?.initialReviewAttempted,
        assessment: changed ? undefined : prev.assessment,
        dismissed,
        id,
        owner,
        provider: s.provider,
        project: s.project,
        lane,
        changed: changed || wake ? now : prev.changed,
        session: prev?.session,
        until: asleep ? prev?.until : undefined
      }
      if (needsAttention(lane) && (wake || (changed && fresh.has(s.id + kind)))) {
        alerts.push(entry)
      }
      rows.set(id, entry)
    }
  }
  for (const [id, e] of rows) {
    if (!active.has(id) && !e.resolved) {
      rows.set(id, { ...e, assessment: undefined, resolved: true, lane: 'Done', changed: now })
    }
    if (e.lane === 'Done' && now - e.changed > 30 * 86400000 && !active.has(id)) {
      rows.delete(id)
    }
  }
  return { entries: [...rows.values()], alerts }
}
