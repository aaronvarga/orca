import { NativeChatBackgroundCommandDetails } from './NativeChatBackgroundCommandDetails'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { recomputeOn } from '@/lib/recompute-on'
import type { NativeChatBackgroundTaskBlock } from '#shared/native-chat/native-chat-types'
import { nativeChatBackgroundTaskRun } from '#shared/native-chat/transcript/turns/native-chat-background-task-run'
import { NativeChatWidgetShell } from '../../widgets/NativeChatWidgetShell'
import { useContext, useState } from 'react'
import { useNow } from '@/lib/window-activity/use-now'
import { formatNativeChatDuration } from '#shared/native-chat/transcript/turns/native-chat-turn-status'
import { useNativeChatFileOpen } from '../../links/actions/native-chat-link-click-context'
import { ReportDraftContext } from '../../report-view'
import { Button } from '@/components/ui/button'
import type { NativeChatWidgetStatus } from '#shared/native-chat/native-chat-widgets'
import { sayBackgroundTaskTranslated } from '../../../../lib/agent-status/presentation/background-task-words-text'

/** Mounted only while open, so collapsed rows never lay out captured output. */
function CommandOutputPanel({
  command,
  output,
  outputFile,
  failed
}: {
  /** Null when the command is already in view (the details dialog). */
  command: string | null
  output: string | null
  /** Where the full log lives, kept here rather than on the collapsed row. */
  outputFile: string | null
  failed: boolean
}): React.JSX.Element {
  return (
    <div
      data-native-chat-code-content
      className="mb-1 mt-0.5 max-h-72 overflow-auto rounded-lg scrollbar-sleek border border-chat-code-border bg-chat-code-surface font-mono text-chat-code"
    >
      {command === null ? null : (
        <div className="whitespace-pre-wrap border-b border-chat-code-border px-2 py-1.5 text-chat-foreground [overflow-wrap:anywhere]">
          <span aria-hidden className="select-none text-chat-foreground-faint">
            ${' '}
          </span>
          {command}
        </div>
      )}
      {output === null ? null : (
        <pre
          className={cn(
            'whitespace-pre-wrap px-2 py-1.5 font-mono [overflow-wrap:anywhere]',
            failed ? 'text-destructive' : 'text-chat-foreground-faint'
          )}
        >
          {output}
        </pre>
      )}
      {outputFile === null ? null : (
        <div className="px-2 py-1.5 text-chat-foreground-faint [overflow-wrap:anywhere]">
          {outputFile}
        </div>
      )}
    </div>
  )
}

function TaskElapsed({ startedAt, settledAt }: { startedAt?: number; settledAt?: number }) {
  const t = useTranslate()
  const now = useNow(1_000, startedAt !== undefined && settledAt === undefined)
  if (startedAt === undefined) {
    return null
  }
  return (
    <span className="tabular-nums">
      {t('chat.widgets.taskElapsed', 'Elapsed')}{' '}
      {formatNativeChatDuration(Math.max(0, ((settledAt ?? now) - startedAt) / 1000), t)}
    </span>
  )
}

export function NativeChatBackgroundTaskRun({
  block,
  showsCommand = true
}: {
  block: NativeChatBackgroundTaskBlock
  /** False where the command is already shown above the row: output then reads open, without a disclosure. */
  showsCommand?: boolean
}): React.JSX.Element {
  const t = useTranslate()
  // The sayer reads translate(); key the row on `t` so its words follow the UI language.
  const row = recomputeOn([t], () =>
    nativeChatBackgroundTaskRun(block, sayBackgroundTaskTranslated, t)
  )
  const draft = useContext(ReportDraftContext)
  const fileOpen = useNativeChatFileOpen()
  const [showOutput, setShowOutput] = useState(false)
  const [actionMessage, setActionMessage] = useState('')
  const failed = row.dotState === 'failed'
  const status: NativeChatWidgetStatus = failed
    ? 'failed'
    : row.dotState === 'done'
      ? 'done'
      : row.dotState === 'working' || row.dotState === 'monitoring'
        ? 'running'
        : 'waiting'
  return (
    <NativeChatWidgetShell
      id={`background-task:${block.taskId}`}
      title={row.label}
      summary={row.commandOutputLastLine || row.sentence || row.duration}
      status={status}
    >
      <p className="whitespace-pre-wrap break-words">{row.label}</p>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {row.status ? <span>{row.status}</span> : null}
        {block.settledAt === undefined ? <TaskElapsed startedAt={block.startedAt} /> : null}
        <span className="break-all font-mono">{block.taskId}</span>
      </div>
      {row.sentence ? <p className="whitespace-pre-wrap">{row.sentence}</p> : null}
      {block.error && block.error !== row.sentence && block.error !== row.commandOutput ? (
        <p className="text-destructive">{block.error}</p>
      ) : null}
      {row.commandOutput !== null || block.outputFile ? (
        <>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setShowOutput(!showOutput)}>
              {showOutput
                ? t('chat.widgets.hideOutput', 'Hide output')
                : t('chat.widgets.showOutput', 'Show output')}
            </Button>
            {block.outputFile && fileOpen ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => fileOpen.open(block.outputFile!, { destination: 'editor' })}
              >
                {t('chat.widgets.openTaskLog', 'Open log file')}
              </Button>
            ) : null}
          </div>
          {showOutput ? (
            showsCommand && row.kind === 'command' ? (
              <NativeChatBackgroundCommandDetails
                block={block}
                label={row.label}
                output={row.commandOutput}
                sentence={null}
                outputFile={block.outputFile ?? null}
                failed={failed}
              />
            ) : (
              <CommandOutputPanel
                command={showsCommand && row.kind === 'command' ? row.label : null}
                output={row.commandOutput}
                outputFile={block.outputFile ?? null}
                failed={failed}
              />
            )
          ) : null}
        </>
      ) : !row.sentence && !block.error ? (
        <p className="text-muted-foreground">
          {t(
            'chat.widgets.taskNoOutput',
            'The provider has not reported output for this task yet.'
          )}
        </p>
      ) : null}
      {status === 'failed' || status === 'running' ? (
        <Button
          size="sm"
          variant={failed ? 'default' : 'outline'}
          className="self-start"
          onClick={() => {
            const accepted = draft?.current?.(
              failed
                ? t(
                    'chat.widgets.inspectFailedTask',
                    'Inspect the background task {{task}} and recover the failed or blocked work.',
                    { task: `${row.label} (${block.taskId})` }
                  )
                : t(
                    'chat.widgets.inspectRunningTask',
                    'Check the latest status and output of background task {{task}}.',
                    { task: `${row.label} (${block.taskId})` }
                  )
            )
            setActionMessage(
              accepted
                ? t('chat.widgets.draftReady', 'Added to composer. Review and send when ready.')
                : t(
                    'chat.widgets.draftUnavailable',
                    'Could not add the action to the composer. Open the source session and check its current draft.'
                  )
            )
          }}
        >
          {failed
            ? t('chat.widgets.rerunFailed', 'Rerun the failed work')
            : t('chat.widgets.checkOnTask', 'Check on it')}
        </Button>
      ) : null}
      {actionMessage ? (
        <p role="status" className="text-xs text-muted-foreground">
          {actionMessage}
        </p>
      ) : null}
    </NativeChatWidgetShell>
  )
}
