import { Goal, Pause, Play, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useNow } from '@/lib/window-activity/use-now'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { formatTokens } from '@/components/stats/usage-formatters'
import { NativeChatComposerTabStrip } from '../../composer/controls/NativeChatComposerTabStrip'
import type { AgentSessionGoalDisplay } from '../../../../../../shared/agent-session/thread-goals/agent-session-goal-check-display'
import {
  agentSessionThreadGoalElapsedSeconds,
  agentSessionThreadGoalOfferedStatusChange
} from '../../../../../../shared/agent-session/thread-goals/agent-session-thread-goal'
import type { AgentSessionThreadGoalChange } from '../../../../../../shared/agent-session/thread-goals/agent-session-thread-goal-wire'
import { formatAgentSessionThreadGoalElapsed } from '../../../../../../shared/agent-session/view/agent-session-thread-goal-presentation'
import { NativeChatWidgetShell } from '../../widgets/NativeChatWidgetShell'
import type { NativeChatWidgetStatus } from '../../../../../../shared/native-chat/native-chat-widgets'
import { nativeChatThreadGoalStatusLabel } from './native-chat-thread-goal-presentation'

function GoalAction(props: {
  label: string
  disabled: boolean
  onClick: () => void
  children: React.ReactNode
  expanded?: boolean
}): React.JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={props.label}
          aria-expanded={props.expanded}
          disabled={props.disabled}
          onClick={props.onClick}
        >
          {props.children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={4}>
        {props.label}
      </TooltipContent>
    </Tooltip>
  )
}

export function NativeChatThreadGoalBanner(props: {
  goal: AgentSessionGoalDisplay
  objectiveContent?: React.ReactNode
  pending: boolean
  /** False where only the agent's own `/goal` changes the goal, which has no pause. */
  hostChanges: boolean
  /** The agent's own `/goal` resumes a paused goal. */
  agentResumes?: boolean
  /** The composer cannot admit another message or the session is working. */
  sendUnavailable: boolean
  /** The host may take no turn now: Resume, and a clear that enters a turn, are held. */
  startsHeld?: boolean
  isVisible: boolean
  /** The session's running turn, or null when idle; goal time accrues only while one runs. */
  runningTurn: { startedAt: number | null } | null
  onChange: (change: AgentSessionThreadGoalChange) => void
}): React.JSX.Element | null {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  const { goal, onChange } = props
  const { runningTurn } = props
  const now = useNow(1_000, props.isVisible && goal.status === 'active' && runningTurn !== null)
  const label = nativeChatThreadGoalStatusLabel(goal.status, runningTurn !== null, t)
  const widgetStatus: NativeChatWidgetStatus =
    goal.status === 'blocked'
      ? 'failed'
      : goal.status === 'usageLimited' || goal.status === 'budgetLimited'
        ? 'needs-you'
        : goal.status === 'complete'
          ? 'done'
          : goal.status === 'active' && runningTurn !== null
            ? 'running'
            : 'waiting'
  const statusChange = agentSessionThreadGoalOfferedStatusChange(goal.status, {
    hostChanges: props.hostChanges,
    agentResumes: props.agentResumes === true
  })
  // An agent-owned change is a message that must enter a fresh turn, like a composer send.
  const agentCommandUnavailable =
    !props.hostChanges && (props.sendUnavailable || props.startsHeld === true)
  const elapsed = formatAgentSessionThreadGoalElapsed(
    agentSessionThreadGoalElapsedSeconds(goal, now, runningTurn)
  )
  return (
    <NativeChatComposerTabStrip attached layout="stack" data-native-chat-thread-goal={goal.status}>
      <NativeChatWidgetShell
        id={`thread-goal:${goal.createdAt}`}
        title={
          <span className="inline-flex items-center gap-1.5">
            <Goal aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
            {t('chat.widgets.goal', 'Goal')}
          </span>
        }
        summary={goal.objective}
        ariaLabel={t('components.native-chat.goal.expand', 'Show full goal')}
        ariaCollapseLabel={t('components.native-chat.goal.collapse', 'Hide full goal')}
        status={widgetStatus}
        statusLabel={label ?? t('chat.widgets.done', 'Done')}
      >
        <p className="whitespace-pre-wrap break-words">
          {props.objectiveContent ?? goal.objective}
        </p>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <dl className="flex flex-wrap items-start gap-x-5 gap-y-2">
            <div>
              <dt>{t('components.native-chat.goal.active-time', 'Active time')}</dt>
              <dd className="font-semibold tabular-nums text-foreground">{elapsed}</dd>
            </div>
            <div>
              <dt>{t('components.native-chat.goal.reported-checks', 'Reported checks')}</dt>
              <dd className="font-semibold tabular-nums text-foreground">{goal.checks ?? 0}</dd>
            </div>
            {goal.tokensUsed > 0 || goal.tokenBudget !== null ? (
              <div>
                <dt>{t('components.native-chat.goal.tokens-used', 'Tokens used')}</dt>
                <dd className="font-semibold tabular-nums text-foreground">
                  {formatTokens(goal.tokensUsed, intlLocale)}
                  {goal.tokenBudget !== null
                    ? ` / ${formatTokens(goal.tokenBudget, intlLocale)}`
                    : null}
                </dd>
              </div>
            ) : null}
          </dl>
          <div className="ml-auto flex items-center">
            <GoalAction
              label={t('components.native-chat.goal.clear', 'Clear goal')}
              disabled={agentCommandUnavailable}
              onClick={() => onChange({ kind: 'clear' })}
            >
              <Trash2 className="size-3.5" />
            </GoalAction>
            {statusChange === 'paused' ? (
              <GoalAction
                label={t('components.native-chat.goal.pause', 'Pause goal')}
                disabled={false}
                onClick={() => onChange({ kind: 'status', status: 'paused' })}
              >
                <Pause className="size-3.5" />
              </GoalAction>
            ) : statusChange === 'active' ? (
              <GoalAction
                label={t('components.native-chat.goal.resume', 'Resume goal')}
                disabled={props.startsHeld === true || agentCommandUnavailable}
                onClick={() => onChange({ kind: 'status', status: 'active' })}
              >
                <Play className="size-3.5" />
              </GoalAction>
            ) : null}
          </div>
        </div>
        <div className="max-h-40 overflow-auto rounded-md bg-background/50 p-2 whitespace-pre-wrap break-words scrollbar-sleek">
          <p className="mb-1 text-xs font-semibold text-muted-foreground">
            {t('components.native-chat.goal.last-check', 'Last goal check')}
          </p>
          {goal.lastCheck ?? (
            <p className="text-muted-foreground">
              {t(
                'components.native-chat.goal.no-check',
                'The agent has not reported a goal check yet.'
              )}
            </p>
          )}
        </div>
      </NativeChatWidgetShell>
    </NativeChatComposerTabStrip>
  )
}
