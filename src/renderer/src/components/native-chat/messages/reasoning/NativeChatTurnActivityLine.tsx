import {
  NativeChatLiveClock,
  NativeChatThinkingLabel
} from '../../conversation/turns/NativeChatLiveClock'
import {
  NativeChatHeldTextSessionContext,
  NativeChatReplyRevealsContext,
  NativeChatSaveFallbackContext,
  useNativeChatHeldReveals
} from '../../markdown/native-chat-reply-reveals'
import type { NativeChatTranscriptRowContext } from '../rows/NativeChatTranscriptRow'
import { useNativeChatElapsedSeconds } from '../../conversation/turns/use-native-chat-elapsed-seconds'
import { ReportLabel } from '../../motion/ReportLabel'
import { ReportView } from '../../report-view'
import { useContext, useId } from 'react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { translate } from '@/i18n/i18n'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import type {
  AgentSessionTurnRetryActivity,
  AgentSessionTurnRetryReason
} from '#shared/agent-session/agent-session-wire'
import type { NativeChatLiveLine } from '#shared/native-chat/transcript/row-content/native-chat-live-line'
import { nativeChatReasoningDisclosureKey } from '#shared/native-chat/transcript/row-content/native-chat-reasoning-row'
import { NativeChatCompactionRow } from '../notices/NativeChatCompactionRow'
import { describeNativeChatRetryStatus } from '#shared/native-chat/transcript/turns/native-chat-retry-status'
import {
  describeNativeChatActiveTurnLabel,
  formatNativeChatDuration,
  type NativeChatActiveTurnLabel
} from '#shared/native-chat/transcript/turns/native-chat-turn-status'
import { NativeChatReasoningBody } from './NativeChatReasoningDisclosure'
import { NativeChatTimelineRightSlot } from '../events/native-chat-timeline-row'
import { useNativeChatDisclosure } from '../disclosure/native-chat-disclosure-store'
import { useRetryCountdownSeconds } from './use-retry-countdown-seconds'
import { LoadingState } from '../../beautiful-ui/LoadingState'

// Literal keys with literal fallbacks: a dynamic key registers no catalog reference.
function statusLabel(
  key: Extract<NativeChatActiveTurnLabel, { source: 'status' }>['key'],
  t: Translate = translate
): string {
  switch (key) {
    case 'thinking':
      return t('components.native-chat.status.thinking', 'Thinking')
    case 'stopping':
      return t('components.native-chat.status.stopping', 'Stopping…')
    case 'working':
      return t('components.native-chat.status.working', 'Working…')
  }
}

function retryReasonLabel(
  reason: AgentSessionTurnRetryReason,
  t: Translate = translate
): string | undefined {
  switch (reason) {
    case 'stream_idle_timeout':
      return t('components.native-chat.status.retryReasonStreamIdleTimeout', 'Stream idle timeout')
    case 'request_timed_out':
      return t('components.native-chat.status.retryReasonRequestTimedOut', 'Request timed out')
    case 'connection_refused':
      return t('components.native-chat.status.retryReasonConnectionRefused', 'Connection refused')
    case 'connection_closed':
      return t('components.native-chat.status.retryReasonConnectionClosed', 'Connection closed')
    case 'network_error':
      return t('components.native-chat.status.retryReasonNetworkError', 'Network error')
  }
}

function retryStatusLabel(
  retry: AgentSessionTurnRetryActivity,
  remainingSeconds: number,
  t: Translate = translate
): string {
  const label = localizedRetryStatus(retry, remainingSeconds, t)
  return typeof retry.attempt === 'number' && retry.attempt > 0 && retry.maxAttempts === undefined
    ? t('components.native-chat.status.retryWithAttemptNumber', '{{label}} (#{{attempt}})', {
        label,
        attempt: retry.attempt
      })
    : label
}

function localizedRetryStatus(
  retry: AgentSessionTurnRetryActivity,
  remainingSeconds: number,
  t: Translate
): string {
  const { key, params } = describeNativeChatRetryStatus(retry, remainingSeconds, (seconds) =>
    formatNativeChatDuration(seconds, t)
  )
  switch (key) {
    case 'rateLimitedRetryingInAttempts':
      return t(
        'components.native-chat.status.rateLimitedRetryingInAttempts',
        'Rate limited · retrying in {{duration}} ({{attempt}}/{{maxAttempts}})',
        params
      )
    case 'rateLimitedRetryingIn':
      return t(
        'components.native-chat.status.rateLimitedRetryingIn',
        'Rate limited · retrying in {{duration}}',
        params
      )
    case 'rateLimitedRetryingAttempts':
      return t(
        'components.native-chat.status.rateLimitedRetryingAttempts',
        'Rate limited · retrying ({{attempt}}/{{maxAttempts}})',
        params
      )
    case 'rateLimitedRetrying':
      return t('components.native-chat.status.rateLimitedRetrying', 'Rate limited · retrying')
    case 'serverBusyRetryingInAttempts':
      return t(
        'components.native-chat.status.serverBusyRetryingInAttempts',
        'Server busy · retrying in {{duration}} ({{attempt}}/{{maxAttempts}})',
        params
      )
    case 'serverBusyRetryingIn':
      return t(
        'components.native-chat.status.serverBusyRetryingIn',
        'Server busy · retrying in {{duration}}',
        params
      )
    case 'serverBusyRetryingAttempts':
      return t(
        'components.native-chat.status.serverBusyRetryingAttempts',
        'Server busy · retrying ({{attempt}}/{{maxAttempts}})',
        params
      )
    case 'serverBusyRetrying':
      return t('components.native-chat.status.serverBusyRetrying', 'Server busy · retrying')
    case 'connectionProblemRetryingInAttempts':
      return t(
        'components.native-chat.status.connectionProblemRetryingInAttempts',
        'Connection problem · retrying in {{duration}} ({{attempt}}/{{maxAttempts}})',
        params
      )
    case 'connectionProblemRetryingIn':
      return t(
        'components.native-chat.status.connectionProblemRetryingIn',
        'Connection problem · retrying in {{duration}}',
        params
      )
    case 'connectionProblemRetryingAttempts':
      return t(
        'components.native-chat.status.connectionProblemRetryingAttempts',
        'Connection problem · retrying ({{attempt}}/{{maxAttempts}})',
        params
      )
    case 'connectionProblemRetrying':
      return t(
        'components.native-chat.status.connectionProblemRetrying',
        'Connection problem · retrying'
      )
    case 'temporaryErrorRetryingInAttempts':
      return t(
        'components.native-chat.status.temporaryErrorRetryingInAttempts',
        'Temporary error · retrying in {{duration}} ({{attempt}}/{{maxAttempts}})',
        params
      )
    case 'temporaryErrorRetryingIn':
      return t(
        'components.native-chat.status.temporaryErrorRetryingIn',
        'Temporary error · retrying in {{duration}}',
        params
      )
    case 'temporaryErrorRetryingAttempts':
      return t(
        'components.native-chat.status.temporaryErrorRetryingAttempts',
        'Temporary error · retrying ({{attempt}}/{{maxAttempts}})',
        params
      )
    case 'temporaryErrorRetrying':
      return t('components.native-chat.status.temporaryErrorRetrying', 'Temporary error · retrying')
    case 'temporaryErrorWithHttpStatusRetryingInAttempts':
      return t(
        'components.native-chat.status.temporaryErrorWithHttpStatusRetryingInAttempts',
        'Temporary error · retrying in {{duration}} ({{attempt}}/{{maxAttempts}}) (HTTP {{httpStatus}})',
        params
      )
    case 'temporaryErrorWithHttpStatusRetryingIn':
      return t(
        'components.native-chat.status.temporaryErrorWithHttpStatusRetryingIn',
        'Temporary error · retrying in {{duration}} (HTTP {{httpStatus}})',
        params
      )
    case 'temporaryErrorWithHttpStatusRetryingAttempts':
      return t(
        'components.native-chat.status.temporaryErrorWithHttpStatusRetryingAttempts',
        'Temporary error · retrying ({{attempt}}/{{maxAttempts}}) (HTTP {{httpStatus}})',
        params
      )
    case 'temporaryErrorWithHttpStatusRetrying':
      return t(
        'components.native-chat.status.temporaryErrorWithHttpStatusRetrying',
        'Temporary error · retrying (HTTP {{httpStatus}})',
        params
      )
  }
}

/** Keep the clock in the turn bar; this tail shows activity or discloses open reasoning. */
export function NativeChatTurnActivityLine({
  line,
  context,
  startedAt = null
}: {
  line: NativeChatLiveLine
  /** The transcript's, so reasoning held while the window was hidden is drawn at once too. */
  context?: Pick<NativeChatTranscriptRowContext, 'heldTextSession' | 'savesAsRepliesGrow'>
  startedAt?: number | null
}): React.JSX.Element {
  const t = useTranslate()
  const report = useContext(ReportView)
  const elapsed = useNativeChatElapsedSeconds(startedAt, report)
  const resolved = describeNativeChatActiveTurnLabel(line)
  const retryAt = resolved.source === 'retry' ? resolved.retry.retryAt : undefined
  const remainingSeconds = useRetryCountdownSeconds(retryAt)
  const retryTooltip =
    resolved.source === 'retry'
      ? ((resolved.retry.reason ? retryReasonLabel(resolved.retry.reason, t) : undefined) ??
        resolved.retry.rawMessage)
      : undefined
  const label =
    resolved.source === 'retry'
      ? retryStatusLabel(resolved.retry, remainingSeconds, t)
      : resolved.source === 'activity'
        ? resolved.text
        : resolved.source === 'waiting'
          ? resolved.delivering
            ? t('components.native-chat.status.sendingTo', 'Sending to {{agent}}…', {
                agent: resolved.agentName
              })
            : t('components.native-chat.status.waitingFor', 'Waiting for {{agent}}…', {
                agent: resolved.agentName
              })
          : resolved.source === 'compacting'
            ? t('components.native-chat.status.compacting', 'Compacting context…')
            : statusLabel(resolved.key, t)
  const { reasoning } = line
  const preview =
    report && reasoning
      ? reasoning.markdown
          .trim()
          .split(/(?<=[.!?])\s+|\n+/)
          .at(-1)
      : undefined
  // The finished row reads this key too, so a block opened here lands open once it ends.
  const disclosureKey = reasoning
    ? nativeChatReasoningDisclosureKey(reasoning.message.id)
    : undefined
  const disclosure = useNativeChatDisclosure(disclosureKey, false)
  const open = reasoning !== null && disclosure.open
  const labelId = useId()
  // The body unmounts when collapsed; this line outlives it, so its reveal resumes on reopening.
  const heldReveals = useNativeChatHeldReveals(disclosureKey)

  if (resolved.source === 'compacting') {
    return (
      <div aria-live="polite" aria-atomic="true" data-native-chat-turn-activity="true">
        <NativeChatCompactionRow state="running" label={label} />
      </div>
    )
  }
  const labelClassName =
    resolved.source === 'retry'
      ? 'min-w-0 truncate tabular-nums text-chat-foreground'
      : 'min-w-0 truncate text-chat-foreground'
  return (
    <Collapsible open={open} onOpenChange={disclosure.setOpen}>
      {/* Keep one live region so label changes announce; overlay its trigger and place reasoning outside it. */}
      <div
        className="group/reasoning relative flex min-h-7 w-fit max-w-full items-center gap-2 rounded-md px-1.5 py-1 text-sm font-medium leading-relaxed text-chat-foreground-faint"
        data-native-chat-turn-activity="true"
        data-state={open ? 'open' : 'closed'}
      >
        {retryTooltip ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                tabIndex={0}
                className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <LoadingState />
                <span id={labelId} className={labelClassName}>
                  {label}
                </span>
              </span>
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={8} className="max-w-sm break-words">
              {retryTooltip}
            </TooltipContent>
          </Tooltip>
        ) : (
          <>
            <LoadingState />
            <span id={labelId} className={labelClassName}>
              {report ? (
                <ReportLabel text={label} />
              ) : line.thinking ? (
                <NativeChatThinkingLabel
                  startedAt={line.startedAt ?? null}
                  endedAt={line.endedAt}
                  thoughtId={line.reasoning?.rowIds?.at(-1)}
                  headed={false}
                />
              ) : (
                label
              )}
            </span>
            {preview && !open && (
              <span className="min-w-0 truncate text-xs font-normal">
                <ReportLabel text={preview} ticker />
              </span>
            )}
          </>
        )}
        {!report && !line.thinking && <NativeChatLiveClock />}
        {report && (
          <span className="shrink-0 tabular-nums">{formatNativeChatDuration(elapsed)}</span>
        )}
        {reasoning ? (
          <>
            <NativeChatTimelineRightSlot kind="chevron" open={open} className="ms-0 size-3.5" />
            <CollapsibleTrigger asChild>
              <button
                type="button"
                aria-labelledby={labelId}
                className="absolute inset-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              />
            </CollapsibleTrigger>
          </>
        ) : null}
      </div>
      {reasoning ? (
        <CollapsibleContent
          animation={report ? 'height' : 'none'}
          data-report-disclosure={report || undefined}
        >
          <NativeChatReplyRevealsContext.Provider value={heldReveals}>
            <NativeChatHeldTextSessionContext.Provider value={context?.heldTextSession}>
              <NativeChatSaveFallbackContext.Provider value={context?.savesAsRepliesGrow ?? false}>
                <NativeChatReasoningBody
                  rowKey={disclosureKey}
                  markdown={
                    open && reasoning.earlier?.length
                      ? [...reasoning.earlier, reasoning.markdown].join('\n\n')
                      : reasoning.markdown
                  }
                  streaming
                  savedRevision={reasoning.message.journalRevision}
                />
              </NativeChatSaveFallbackContext.Provider>
            </NativeChatHeldTextSessionContext.Provider>
          </NativeChatReplyRevealsContext.Provider>
        </CollapsibleContent>
      ) : null}
    </Collapsible>
  )
}
