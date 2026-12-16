import { ApprovalAction, AssessmentNote } from './ApprovalAction'
import { structuredAgentSessionTargetForHost } from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import { getStructuredAgentSessionStatusFeed } from '@/runtime/native-chat/status/structured-agent-session-status-feed'
import { projectStructuredSessionSummaryFields } from '../native-chat/session/status/structured-agent-session-status-projection'
import { useAgentStatus } from '@/runtime/agent-status/use-agent-status'
import { chatPaneKey } from '../../../../shared/agent-session/view/structured-agent-session-projection'
import { getIntlLocale } from '@/i18n/i18n'
import { openSystemHttpLink } from '@/lib/browser/navigation/http-link-routing'
import { useTranslate } from '@/i18n/use-translate'
import { useEffect, useId, useState, useRef, useSyncExternalStore, useCallback } from 'react'
import { ChevronRight, ExternalLink } from 'lucide-react'
import { GitHubIcon } from '@/components/icons/GitHubIcon'
import { AzureDevOpsIcon } from '@/components/icons/AzureDevOpsIcon'
import { useAppStore } from '@/store/index'
import { Button } from '../ui/button'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../ui/dialog'
import {
  manualLanes,
  actions,
  type Entry,
  type Snapshot,
  type Recipe
} from '../../../../shared/attention/model'
import {
  change,
  current,
  failed,
  toggleAttentionCard,
  useAttention,
  workspaces,
  workspaceProject
} from './state'
import { Picker } from './Picker'
import { isReReview, run } from './launch'

function useSessionRunning(session: Entry['session']) {
  const state = useAgentStatus(session && chatPaneKey(session.id))?.state
  // Older reviews and chats open in another window have no local pane.
  const target = session && !state && structuredAgentSessionTargetForHost(session.host)
  const feed = target ? getStructuredAgentSessionStatusFeed(target) : null
  const id = session?.id
  useEffect(() => feed?.activate(), [feed])
  const subscribe = useCallback(
    (listener: () => void) => (feed && id ? feed.subscribeSession(id, listener) : () => {}),
    [feed, id]
  )
  return useSyncExternalStore(
    subscribe,
    () => {
      if (state) {
        return state !== 'done'
      }
      const summary = id && feed?.getSnapshot().get(id)
      if (!feed || !summary || summary.workspaceId !== session?.workspace) {
        return false
      }
      return (
        summary.hostExecutionPhase === 'starting' ||
        projectStructuredSessionSummaryFields(
          summary,
          summary.agent,
          feed.getSessionObservation(summary.sessionId)
        ).state !== 'done'
      )
    },
    () => false
  )
}

function ReviewSummary({
  entry: e,
  review: v
}: {
  entry: Entry
  review: NonNullable<Entry['review']>
}) {
  const t = useTranslate()
  const details: string[] = []
  if (e.dismissed) {
    return t('providerActivity.dismissed', 'Dismissed')
  }
  if (v.draft) {
    details.push(t('providerActivity.draft', 'Draft'))
  }
  if (v.state === 'requested') {
    if (e.approved) {
      details.push(t('providerActivity.prApproved', 'PR approved'))
    }
    details.push(
      e.requestedAccount
        ? t('providerActivity.requestedFrom', 'Review requested from @{{account}}', {
            account: e.requestedAccount
          })
        : e.reasons[0]
    )
  } else if (v.state === 'approved') {
    details.push(t('providerActivity.youApproved', 'You approved'))
  } else if (v.state === 'feedback') {
    details.push(t('providerActivity.youReviewed', 'You left feedback'))
  }
  if (e.followUp && e.followUp !== 'New commits') {
    details.push(e.followUp)
  }
  if (v.head && e.head && v.head !== e.head) {
    details.push(
      v.newCommits
        ? t('providerActivity.newCommits', 'New commits ({{total}})', { total: v.newCommits })
        : t('providerActivity.updatedCode', 'Code updated')
    )
  }
  if (v.open) {
    details.push(
      t('providerActivity.openThreads', 'Unresolved threads ({{total}})', { total: v.open })
    )
  }
  if (v.resolved) {
    details.push(
      t('providerActivity.resolvedThreads', 'Resolved threads ({{total}})', { total: v.resolved })
    )
  }
  if (v.ci) {
    details.push(
      v.ci === 'NONE'
        ? t('providerActivity.noChecks', 'No CI checks')
        : v.ci === 'SUCCESS'
          ? t('providerActivity.ciPassed', 'CI passed')
          : ['ERROR', 'FAILURE'].includes(v.ci)
            ? t('providerActivity.ciFailed', 'CI failed')
            : t('providerActivity.ciPending', 'CI pending')
    )
  }
  return details.join(' · ')
}

export function Card({
  entry: e,
  data,
  board,
  now
}: {
  now: number
  entry: Entry
  data: Snapshot
  board: boolean
}) {
  const t = useTranslate()
  const [pick, setPick] = useState<Recipe>()
  const busy = useAttention((s) => s.starting.includes(e.id))
  const running = useSessionRunning(e.session) || busy || e.lane === 'Re-reviewing'
  const project = data.sources.find((s) => s.project === e.project)?.label
  const focus = useAttention((s) => s.focus === e.id)
  const collapsed = useAttention((s) => s.collapsedCards.has(e.id))
  const detailsId = useId()
  const collapseLabel = collapsed
    ? t('providerActivity.expandCard', 'Expand card')
    : t('providerActivity.collapseCard', 'Collapse card')
  const card = useRef<HTMLElement>(null)
  useEffect(() => {
    if (focus && board) {
      card.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }, [focus, board])
  const options = actions(data, e.project).filter(
    (a) => !a.disabled && (a.reason === 'All' || e.reasons.includes(a.reason))
  )
  function start(action?: Recipe, w = current(useAppStore.getState())) {
    if (e.session && (!action || isReReview(e, action))) {
      w =
        workspaces(e.project).find(
          (w) => w.id === e.session?.workspace && w.hostId === e.session.host
        ) ?? null
      if (!w) {
        failed(new Error('Linked review workspace unavailable.'))
        return
      }
    }
    if (action?.operation === 'Open in provider') {
      void openSystemHttpLink(e.url)
      return
    }
    if (action?.operation && action.operation !== 'Start session') {
      change({ type: 'move', id: e.id, lane: action.operation })
      return
    }
    if (action && running) {
      return
    }
    if (action && (!w || workspaceProject(useAppStore.getState(), w) !== e.project)) {
      setPick(action)
      return
    }
    if (!w) {
      failed(new Error('Workspace unavailable'))
      return
    }
    if (action) {
      useAttention.setState((s) => ({ starting: [...s.starting, e.id] }))
    }
    setPick(undefined)
    void run(e, action, w)
      .catch(failed)
      .finally(() => {
        if (action) {
          useAttention.setState((s) => ({ starting: s.starting.filter((id) => id !== e.id) }))
        }
      })
  }
  const feedbackId = e.review?.feedbackId
  const feedbackUrl = feedbackId
    ? e.provider === 'GitHub'
      ? `${e.url}#pullrequestreview-${feedbackId}`
      : `${e.url}?discussionId=${feedbackId}`
    : e.url
  const ProviderIcon = e.provider === 'GitHub' ? GitHubIcon : AzureDevOpsIcon
  const age = Math.max(0, Math.floor((now - Date.parse(e.updated)) / 60000))
  return (
    <article
      ref={card}
      className={`space-y-1.5 rounded-lg border bg-card p-2 text-card-foreground ${
        focus ? 'border-ring' : 'border-border'
      }`}
    >
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className="shrink-0" role="img" aria-label={e.provider} title={e.provider}>
          <ProviderIcon className="size-3.5" />
        </span>
        <span className="truncate">{e.repo}</span>
        <span className="ml-auto shrink-0">
          {age < 60
            ? `${age}m`
            : age < 1440
              ? `${Math.floor(age / 60)}h`
              : `${Math.floor(age / 1440)}d`}
        </span>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={collapseLabel}
          aria-controls={detailsId}
          aria-expanded={!collapsed}
          title={collapseLabel}
          onClick={() => toggleAttentionCard(e.id)}
        >
          <ChevronRight className={collapsed ? 'size-3.5' : 'size-3.5 rotate-90'} />
        </Button>
      </div>
      {board && <div className="truncate text-xs font-medium text-muted-foreground">{project}</div>}
      <button
        className="flex w-full items-start justify-between gap-2 text-left text-sm font-medium hover:underline"
        onClick={() => void openSystemHttpLink(e.url)}
      >
        <span className="line-clamp-3 break-words">{e.title}</span>
        <ExternalLink className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
      </button>
      <div id={detailsId} hidden={collapsed} className="space-y-1.5">
        <div className="text-xs text-muted-foreground">
          {e.review && !e.resolved ? (
            <ReviewSummary entry={e} review={e.review} />
          ) : e.resolved && e.reasons.includes('Review requested') ? (
            t('providerActivity.requestCleared', 'Review request cleared')
          ) : (
            e.reasons.join(' · ')
          )}
          {e.author ? ` · ${e.author}` : ''}
          {!e.review && e.session && e.session.head !== e.head
            ? ` ${t('providerActivity.revisionChanged', '· Revision changed')}`
            : ''}
          {e.until ? ` · ${new Date(e.until).toLocaleString(getIntlLocale())}` : ''}
        </div>
        <AssessmentNote entry={e} data={data} now={now} />
        <div className="flex flex-wrap items-center gap-1">
          <ApprovalAction entry={e} data={data} running={running} />
          {e.session && (
            <Button variant="outline" size="toolbar" onClick={() => start()}>
              {e.assessment?.completed
                ? t('providerActivity.viewReview', 'View review')
                : t('providerActivity.openSession', 'Open session')}
            </Button>
          )}
          {e.review && e.review.state !== 'requested' && !e.resolved && (
            <Button
              size="toolbar"
              variant="outline"
              onClick={() => void openSystemHttpLink(feedbackUrl)}
            >
              {t('providerActivity.viewFeedback', 'View feedback')}
            </Button>
          )}
          {!e.resolved &&
            !e.dismissed &&
            options
              .filter(
                (a) =>
                  a.id !== 'review' ||
                  !e.review ||
                  e.review.state === 'requested' ||
                  e.lane === 'Ready for re-review' ||
                  e.lane === 'In progress' ||
                  e.lane === 'Needs attention'
              )
              .map((a) => (
                <Button
                  key={a.id}
                  disabled={running && (a.operation ?? 'Start session') === 'Start session'}
                  variant={e.session && !isReReview(e, a) ? 'outline' : 'default'}
                  size="toolbar"
                  onClick={() => start(a)}
                >
                  {isReReview(e, a) ? t('providerActivity.reReview', 'Re-review') : a.label}
                </Button>
              ))}
          {!e.resolved && e.lane !== 'Re-reviewing' && (
            <Picker
              compact
              label={t('providerActivity.orcaStatus', 'Change status in Orca only')}
              items={
                [
                  ...(e.lane === 'Ready to approve' ? ['Ready to approve' as const] : []),
                  ...manualLanes.filter(
                    (lane) =>
                      !!e.review ||
                      !['Approved', 'Waiting on author', 'Ready for re-review'].includes(lane)
                  ),
                  ...(e.review && !e.dismissed ? ['Dismiss' as const] : []),
                  'Snooze 1 hour',
                  'Snooze 1 day'
                ] as const
              }
              value={e.lane}
              onChange={(v) =>
                change({
                  type: 'move',
                  id: e.id,
                  dismiss: v === 'Dismiss',
                  lane:
                    v === 'Dismiss'
                      ? 'Done'
                      : v === 'Snooze 1 hour' || v === 'Snooze 1 day'
                        ? 'Snoozed'
                        : v,
                  until:
                    v === 'Snooze 1 hour'
                      ? Date.now() + 3600000
                      : v === 'Snooze 1 day'
                        ? Date.now() + 86400000
                        : undefined
                })
              }
            />
          )}
        </div>
      </div>
      {pick && (
        <Dialog open onOpenChange={() => setPick(undefined)}>
          <DialogContent size="list" showCloseButton>
            <DialogTitle>
              {t('providerActivity.chooseWorkspace', 'Choose workspace ·')} {project}
            </DialogTitle>
            <DialogDescription>
              {t('providerActivity.start', 'Start')} {pick.label}{' '}
              {t(
                'providerActivity.inAnExistingWorkspaceTheCheckoutStays',
                'in an existing workspace. The checkout stays in place.'
              )}
            </DialogDescription>
            {workspaces(e.project).length === 0 && (
              <p>
                {t(
                  'providerActivity.openAWorkspaceInThisProjectFirst',
                  'Open a workspace in this project first.'
                )}
              </p>
            )}
            {workspaces(e.project).map((w) => (
              <Button
                disabled={running}
                variant="outline"
                key={w.id + w.hostId}
                onClick={() => start(pick, w)}
              >
                {w.displayName} · {w.hostId}
              </Button>
            ))}
          </DialogContent>
        </Dialog>
      )}
    </article>
  )
}
