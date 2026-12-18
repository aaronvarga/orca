import { useState } from 'react'
import { CheckCircle2, LoaderCircle } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { sendStructuredAgentSessionMessage } from '@/components/native-chat/session/structured/delivery/structured-agent-session-message-sender'
import {
  resolveStructuredAgentSessionOwner,
  structuredAgentSessionTargetForHost
} from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import {
  policyFor,
  type Assessment,
  type Entry,
  type Snapshot
} from '../../../../shared/attention/model'
import {
  canRequestReviewApproval,
  recommendsApproval,
  reviewBlocker
} from '../../../../shared/attention/readiness'
import { failed, useAttention } from './state'
import { Button } from '../ui/button'

type Props = { entry: Entry; data: Snapshot }
export function AssessmentOutcome({ result }: { result: NonNullable<Assessment['result']> }) {
  const t = useTranslate()
  if (result === 'approve') {
    return (
      <span className="font-medium text-status-success">
        {t('providerActivity.recommended', 'AI recommends approval')}
      </span>
    )
  }
  return (
    <span className="font-medium text-status-warning-foreground">
      {result === 'approve-with-comments'
        ? t('providerActivity.approveWithComments', 'Approve with comments')
        : result === 'issues'
          ? t('providerActivity.reviewIssues', 'Leave comments before approving')
          : t('providerActivity.reviewUnknown', 'Review inconclusive. Check the session.')}
    </span>
  )
}

export function AssessmentNote({ entry: e, data, now }: Props & { now: number }) {
  const t = useTranslate()
  const policy = policyFor(data, e.project)
  if (e.lane === 'Re-reviewing' || (e.lane === 'In progress' && e.assessment?.initial)) {
    return (
      <div className="flex items-center gap-1 text-xs">
        <LoaderCircle className="size-3 animate-spin" />
        {e.assessment?.initial
          ? t('providerActivity.initialReviewRunning', 'Review in progress')
          : t('providerActivity.checkingAgain', 'Re-review in progress')}
      </div>
    )
  }
  if (e.lane === 'Ready for re-review' && policy.automatic && e.followUp) {
    const minutes = Math.ceil((e.changed + policy.delay * 60000 - now) / 60000)
    return (
      <div className="text-xs text-muted-foreground">
        {policy.waitForCi && e.review?.ci !== 'NONE' && e.review?.ci !== 'SUCCESS'
          ? t('providerActivity.waitingCi', 'Waiting for passing CI')
          : minutes > 0
            ? t('providerActivity.autoDelay', 'Automatic re-review in {{minutes}} min', { minutes })
            : t('providerActivity.autoQueued', 'Waiting for an available review session')}
      </div>
    )
  }
  const a = e.assessment
  if (!a?.completed || !a.result || e.resolved || e.dismissed) {
    return null
  }
  const blocker = reviewBlocker(e, policy)
  const age = Math.max(0, Math.floor((now - a.completed) / 60000))
  return (
    <div className="space-y-1 text-xs">
      <AssessmentOutcome result={a.result} />
      <div className="text-muted-foreground">
        {a.head.slice(0, 8)} · {age}m
        {a.result.startsWith('approve') && blocker ? ` · ${blocker}` : ''}
      </div>
    </div>
  )
}
export function ApprovalAction({ entry: e, data, running }: Props & { running: boolean }) {
  const [busy, setBusy] = useState(false)
  const [submission, setSubmission] = useState<{ run: string; confirmed: boolean }>()
  const t = useTranslate()
  const runId = e.assessment?.id
  if (!runId || !recommendsApproval(e)) {
    return null
  }

  async function requestApproval() {
    const latest = useAttention.getState().data
    const current = latest.entries.find((entry) => entry.id === e.id)
    const session = current?.session
    if (
      !current ||
      !session ||
      !current.assessment ||
      current.revision !== e.revision ||
      current.assessment.id !== runId ||
      !canRequestReviewApproval(current, latest)
    ) {
      throw new Error(
        t(
          'providerActivity.approvalReviewChanged',
          'The PR or review changed. Check the card before approving.'
        )
      )
    }
    const target = structuredAgentSessionTargetForHost(
      session.host ?? resolveStructuredAgentSessionOwner(useAppStore.getState(), session.workspace)
    )
    if (!target) {
      throw new Error(
        t('providerActivity.reviewWorkspaceUnavailable', 'Linked review workspace unavailable.')
      )
    }
    const message = sendStructuredAgentSessionMessage({
      sessionId: session.id,
      target,
      text: 'Approve',
      callerKeepsText: true
    })
    const outcome = await message?.outcome
    if (outcome === 'recorded' || outcome === 'unconfirmed') {
      setSubmission({ run: current.assessment.id, confirmed: outcome === 'recorded' })
    }
    if (outcome !== 'recorded') {
      throw new Error(
        t(
          'providerActivity.approvalDeliveryUnconfirmed',
          'Check the linked session before retrying. Approval message delivery was not confirmed.'
        )
      )
    }
  }

  const submitted = submission?.run === runId
  return (
    <Button
      size="toolbar"
      disabled={busy || submitted || running || !canRequestReviewApproval(e, data)}
      onClick={() => {
        setBusy(true)
        void requestApproval()
          .catch(failed)
          .finally(() => setBusy(false))
      }}
    >
      {busy ? <LoaderCircle className="animate-spin" /> : <CheckCircle2 />}
      {submitted && submission?.confirmed
        ? t('providerActivity.approvalSent', 'Sent to review session')
        : e.assessment?.result === 'approve-with-comments'
          ? t('providerActivity.approveWithComments', 'Approve with comments')
          : t('providerActivity.approveReview', 'Approve')}
    </Button>
  )
}
