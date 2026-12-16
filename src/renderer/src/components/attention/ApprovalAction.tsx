import { useState } from 'react'
import { CheckCircle2, LoaderCircle } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { policyFor, type Entry, type Snapshot } from '../../../../shared/attention/model'
import { canApprove, reviewBlocker } from '../../../../shared/attention/readiness'
import { failed, send } from './state'
import { Button } from '../ui/button'

type Props = { entry: Entry; data: Snapshot }
export function AssessmentNote({ entry: e, data, now }: Props & { now: number }) {
  const t = useTranslate()
  const policy = policyFor(data, e.project)
  if (e.lane === 'Re-reviewing') {
    return (
      <div className="flex items-center gap-1 text-xs">
        <LoaderCircle className="size-3 animate-spin" />
        {t('providerActivity.checkingAgain', 'Re-review in progress')}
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
  if (!a?.completed || e.resolved || e.dismissed) {
    return null
  }
  const blocker = reviewBlocker(e, policy)
  const age = Math.max(0, Math.floor((now - a.completed) / 60000))
  return (
    <div className="space-y-1 text-xs">
      <div className="flex items-center gap-1">
        {a.result === 'approve' ? (
          <>
            <CheckCircle2 className="size-3.5 shrink-0 text-status-success" />
            {t('providerActivity.recommended', 'AI recommends approval')}
          </>
        ) : a.result === 'issues' ? (
          t('providerActivity.reviewIssues', 'AI flagged issues for review')
        ) : (
          t('providerActivity.reviewUnknown', 'Review inconclusive. Check the session.')
        )}
      </div>
      <div className="text-muted-foreground">
        {a.head.slice(0, 8)} · {age}m{a.result === 'approve' && blocker ? ` · ${blocker}` : ''}
      </div>
      {e.lane === 'Ready to approve' && (
        <div className="break-words">
          {t('providerActivity.approveAs', 'Approve as {{account}}', {
            account: e.review?.account
          })}
        </div>
      )}
    </div>
  )
}
export function ApprovalAction({ entry: e, data, running }: Props & { running: boolean }) {
  const [busy, setBusy] = useState(false)
  const t = useTranslate()
  const a = e.assessment
  if (e.lane !== 'Ready to approve' || !a) {
    return null
  }
  return (
    <Button
      size="toolbar"
      disabled={busy || running || !canApprove(e, data)}
      onClick={() => {
        setBusy(true)
        void send({ type: 'approve', id: e.id, revision: e.revision, run: a.id })
          .catch(failed)
          .finally(() => setBusy(false))
      }}
    >
      {busy ? <LoaderCircle className="animate-spin" /> : <CheckCircle2 />}
      {t('providerActivity.approveReview', 'Approve')}
    </Button>
  )
}
