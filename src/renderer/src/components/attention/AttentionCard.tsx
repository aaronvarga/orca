import { ApprovalAction, AssessmentNote, AssessmentOutcome } from './ApprovalAction'
import { structuredAgentSessionTargetForHost } from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import { getStructuredAgentSessionStatusFeed } from '@/runtime/native-chat/status/structured-agent-session-status-feed'
import { projectStructuredSessionSummaryFields } from '../native-chat/session/status/structured-agent-session-status-projection'
import { useAgentStatus } from '@/runtime/agent-status/use-agent-status'
import { chatPaneKey } from '../../../../shared/agent-session/view/structured-agent-session-projection'
import { openSystemHttpLink } from '@/lib/browser/navigation/http-link-routing'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { useEffect, useId, useState, useRef, useSyncExternalStore, useCallback } from 'react'
import { ChevronRight, ExternalLink } from 'lucide-react'
import { cn } from '@/lib/class-names'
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
import { AttentionPicker } from './Picker'
import { ReviewSummary } from './ReviewSummary'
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

export function Card({
  entry: e,
  data,
  board,
  now,
  boundary
}: {
  now: number
  entry: Entry
  data: Snapshot
  board: boolean
  boundary: HTMLElement | null
}) {
  const t = useTranslate()
  const locale = useIntlLocale()
  const [pick, setPick] = useState<Recipe>()
  const busy = useAttention((s) => s.starting.includes(e.id))
  const pendingPrompt = useAttention((s) => s.reviewPromptRequests.get(e.id))
  const assessing =
    e.lane === 'Re-reviewing' || (e.lane === 'In progress' && !!e.assessment?.initial)
  const running = useSessionRunning(e.session) || busy || assessing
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
        failed(
          new Error(
            t('providerActivity.reviewWorkspaceUnavailable', 'Linked review workspace unavailable.')
          )
        )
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
  const pullRequest = /^(#\d+)\s+(.+)$/.exec(e.title)
  const number = pullRequest?.[1]
  const title = pullRequest?.[2] ?? e.title
  const age = Math.max(0, Math.floor((now - new Date(e.updated).getTime()) / 60000))
  const ci = e.review?.ci
  const ciStatus =
    ci === undefined
      ? undefined
      : ci === 'NONE'
        ? [t('providerActivity.noChecks', 'No CI checks'), 'text-muted-foreground']
        : ci === 'SUCCESS'
          ? [t('providerActivity.ciPassed', 'CI passed'), 'text-status-success']
          : ci === 'ERROR' || ci === 'FAILURE'
            ? [t('providerActivity.ciFailed', 'CI failed'), 'text-destructive']
            : [t('providerActivity.ciPending', 'CI pending'), 'text-agent-question-text']
  const providerLink =
    e.provider === 'GitHub'
      ? t('providerActivity.openOnGitHub', 'Open on GitHub')
      : t('providerActivity.openOnAzureDevOps', 'Open on Azure DevOps')
  return (
    <article
      ref={card}
      className={cn('first:rounded-t-lg last:rounded-b-lg', focus && 'ring-1 ring-ring ring-inset')}
    >
      <button
        type="button"
        className="flex w-full cursor-pointer items-start gap-2 rounded-[inherit] px-2.5 py-2 text-left hover:bg-foreground/4 focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset focus-visible:outline-none"
        aria-controls={detailsId}
        aria-expanded={!collapsed}
        title={collapseLabel}
        onClick={() => toggleAttentionCard(e.id)}
      >
        <ChevronRight
          aria-hidden
          className={cn(
            'mt-0.5 size-3.5 shrink-0 text-muted-foreground',
            !collapsed && 'rotate-90'
          )}
        />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-sm leading-4">
              {number && <span className="text-muted-foreground">{number} </span>}
              {title}
            </span>
            <span className="shrink-0 text-attention-label leading-4 text-muted-foreground tabular-nums">
              {age < 60
                ? `${age}m`
                : age < 1440
                  ? `${Math.floor(age / 60)}h`
                  : `${Math.floor(age / 1440)}d`}
            </span>
          </span>
          <span className="flex min-w-0 items-center gap-2.5 overflow-hidden text-attention-meta leading-4 text-muted-foreground whitespace-nowrap">
            {collapsed && !e.resolved && !e.dismissed && e.assessment?.result && (
              <AssessmentOutcome result={e.assessment.result} />
            )}
            {pendingPrompt && (
              <span className="shrink-0 font-medium text-status-warning-foreground">
                {pendingPrompt === 'permission'
                  ? t('providerActivity.waitingForPermission', 'Waiting for permission')
                  : t('providerActivity.waitingForInput', 'Waiting for input')}
              </span>
            )}
            {ciStatus && (
              <span className={cn('inline-flex shrink-0 items-center gap-1', ciStatus[1])}>
                <span aria-hidden className="size-1.5 rounded-full bg-current" />
                {ciStatus[0]}
              </span>
            )}
            {!!e.review?.open && (
              <span
                className="shrink-0"
                title={t('providerActivity.openThreads', 'Unresolved threads ({{total}})', {
                  total: e.review.open
                })}
              >
                {t('providerActivity.threadCount', '{{count}} thread', {
                  count: e.review.open,
                  defaultValue_other: '{{count}} threads'
                })}
              </span>
            )}
            {e.author && <span className="max-w-[45%] shrink-0 truncate">{e.author}</span>}
            <span className="min-w-0 truncate">
              {e.review && !e.resolved ? (
                <ReviewSummary entry={e} review={e.review} />
              ) : e.resolved && e.reasons.includes('Review requested') ? (
                t('providerActivity.requestCleared', 'Review request cleared')
              ) : (
                e.reasons.join(' · ')
              )}
              {!e.review && e.session && e.session.head !== e.head
                ? ` ${t('providerActivity.revisionChanged', '· Revision changed')}`
                : ''}
              {e.until ? ` · ${new Date(e.until).toLocaleString(locale)}` : ''}
              {board && project ? ` · ${project}` : ''}
            </span>
          </span>
        </span>
      </button>
      <div id={detailsId} hidden={collapsed} className="space-y-2 pr-2.5 pb-2.5 pl-8">
        <p className="text-attention-label leading-4 break-words text-muted-foreground">{title}</p>
        <AssessmentNote entry={e} data={data} now={now} />
        <div className="flex flex-wrap items-center gap-1.5">
          <ApprovalAction entry={e} data={data} running={running} />
          {e.session && (
            <Button variant="outline" size="toolbar" onClick={() => start()}>
              {pendingPrompt === 'permission'
                ? t('providerActivity.respondToPermission', 'Respond to permission prompt')
                : e.assessment?.result === 'approve-with-comments' ||
                    e.assessment?.result === 'issues'
                  ? t('providerActivity.viewDraftComments', 'View draft comments')
                  : e.assessment?.completed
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
                  variant="outline"
                  size="toolbar"
                  onClick={() => start(a)}
                >
                  {isReReview(e, a) ? t('providerActivity.reReview', 'Re-review') : a.label}
                </Button>
              ))}
          {!e.resolved && !assessing && (
            <AttentionPicker
              kind="status"
              boundary={boundary}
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
          <Button
            type="button"
            variant="outline"
            size="icon-toolbar"
            className="ml-auto"
            aria-label={providerLink}
            title={providerLink}
            onClick={() => void openSystemHttpLink(e.url)}
          >
            <ExternalLink className="size-3.5" />
          </Button>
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
