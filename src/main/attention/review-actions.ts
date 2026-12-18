import {
  needsAttention,
  policyFor,
  type Entry,
  type Snapshot,
  type Command
} from '../../shared/attention/model'
import {
  awaitingReviewResult,
  eligible,
  initialReviewAction,
  isInitialReview,
  reviewBlocker
} from '../../shared/attention/readiness'
import { retire } from './alerts'

export function applyAssessment(e: Entry, data: Snapshot, now: number) {
  const a = e.assessment
  if (
    !a ||
    e.resolved ||
    e.dismissed ||
    e.head !== a.head ||
    ![a.initial ? 'In progress' : 'Re-reviewing', 'Needs attention', 'Ready to approve'].includes(
      e.lane
    )
  ) {
    return false
  }
  if (!a.result && now - a.started >= 30 * 60000) {
    a.result = 'failed'
    a.completed = now
  }
  if (!a.result) {
    return false
  }
  const lane =
    a.result === 'approve' && !reviewBlocker(e, policyFor(data, e.project))
      ? 'Ready to approve'
      : 'Needs attention'
  if (lane === e.lane) {
    return false
  }
  if (needsAttention(e.lane)) {
    retire(e)
  }
  e.lane = lane
  e.changed = now
  return true
}

type ItemCommand = Extract<
  Command,
  { type: 'move' | 'claim' | 'finish' | 'assess' | 'assessed' | 'approve' }
>
export async function handleItem(
  data: Snapshot,
  cmd: ItemCommand,
  claims: Map<string, number>,
  alert: (e: Entry) => void,
  schedule: () => void
) {
  const e = data.entries.find((r) => r.id === cmd.id)
  if (!e) {
    throw new Error('Activity no longer available')
  }
  const now = Date.now()
  if (cmd.type === 'finish' && (!cmd.run || cmd.run === e.assessment?.id)) {
    claims.delete(e.id)
  }
  if (cmd.type !== 'move' && (e.revision !== cmd.revision || e.resolved || e.dismissed)) {
    throw new Error('Activity changed. Refresh and try again.')
  }
  if (cmd.type === 'assessed') {
    if (
      e.assessment?.id !== cmd.run ||
      !awaitingReviewResult(e, now) ||
      e.assessment.result === cmd.result
    ) {
      return
    }
    e.assessment.result = cmd.result
    e.assessment.completed = now
    if (applyAssessment(e, data, now) || needsAttention(e.lane)) {
      alert(e)
    }
    return
  }
  if (cmd.type === 'finish') {
    if (cmd.run && e.assessment?.id !== cmd.run) {
      return
    }
    if (cmd.session) {
      e.session = cmd.session
    }
    if (cmd.run) {
      if (!cmd.delivered && e.assessment) {
        e.assessment.result = 'failed'
        e.assessment.completed = now
        if (applyAssessment(e, data, now)) {
          alert(e)
        }
      }
      return
    }
    if (!cmd.delivered) {
      return
    }
  } else {
    if (
      (claims.get(e.id) ?? 0) > now ||
      e.lane === 'Re-reviewing' ||
      (e.lane === 'In progress' && e.assessment?.initial)
    ) {
      throw new Error('Review already in progress')
    }
    if (cmd.type === 'approve') {
      claims.set(e.id, now + 90000)
      try {
        const { approve } = await import('./approval')
        await approve(data, e, cmd.run)
        const current = data.entries.find((row) => row.id === e.id)
        if (current?.assessment?.id === cmd.run) {
          retire(current)
          current.assessment = undefined
          current.lane = 'Approved'
          current.changed = Date.now()
        }
      } finally {
        claims.delete(e.id)
        schedule()
      }
      return
    }
    if (cmd.type === 'claim' || cmd.type === 'assess') {
      if (cmd.type === 'assess') {
        if (
          !e.head ||
          (cmd.initial
            ? cmd.automatic
              ? !initialReviewAction(e, data)
              : !isInitialReview(e)
            : !e.followUp ||
              !e.review ||
              e.review.state === 'approved' ||
              e.review.draft ||
              (cmd.automatic && !eligible(e, data, now)))
        ) {
          throw new Error('Review no longer due')
        }
        if (needsAttention(e.lane)) {
          retire(e)
        }
        e.assessment = { id: cmd.run, started: now, head: e.head, initial: cmd.initial }
        if (cmd.initial) {
          e.initialReviewAttempted = true
        }
        e.changed = now
        e.lane = cmd.initial ? 'In progress' : 'Re-reviewing'
      }
      claims.set(e.id, now + 120000)
      return
    }
  }
  if (needsAttention(e.lane)) {
    retire(e)
  }
  e.assessment = undefined
  if (cmd.type === 'move') {
    e.dismissed = cmd.lane === 'Done' && !!cmd.dismiss
  }
  e.changed = now
  e.lane = cmd.type === 'move' ? cmd.lane : 'In progress'
  e.until = cmd.type === 'move' ? cmd.until : undefined
}
