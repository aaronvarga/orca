import { useNativeChatDisclosure } from '../../messages/disclosure/native-chat-disclosure-store'
import { KIND_ICONS } from './background-task-kind-icons'
import { cn } from '@/lib/class-names'
import { Check, CircleX } from 'lucide-react'
import { TaskRow } from '../../beautiful-ui/TaskRows'
import { useTranslate } from '@/i18n/use-translate'
import { recomputeOn } from '@/lib/recompute-on'
import { AgentStateDot } from '@/components/agent/status/AgentStateDot'
import type { NativeChatBackgroundTaskBlock } from '../../../../../../shared/native-chat/native-chat-types'
import { nativeChatBackgroundTaskRun } from '../../../../../../shared/native-chat/transcript/turns/native-chat-background-task-run'
import { sayBackgroundTaskTranslated } from './background-task-words-text'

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
  const disclosureKey = `background-task:${block.taskId}`
  const disclosure = useNativeChatDisclosure(disclosureKey, false)
  const failed = row.dotState === 'failed'
  const Icon = KIND_ICONS[row.kind]
  const details = row.sentence || row.output || block.error || (showsCommand && row.commandOutput)
  return (
    <>
      <TaskRow
        active={row.dotState === 'working' || row.dotState === 'monitoring'}
        tone={row.dotState === 'done' ? 'success' : row.dotState === 'failed' ? 'error' : 'neutral'}
        status={row.status}
        disclosureKey={disclosureKey}
        icon={
          row.dotState === 'done' ? (
            <Check aria-hidden className="size-5 text-status-success" />
          ) : row.dotState === 'failed' ? (
            <CircleX aria-hidden className="size-5 text-destructive" />
          ) : (
            <span className="relative flex size-6 items-center justify-center">
              <Icon aria-hidden className="size-4" />
              <span className="absolute -bottom-0.5 -right-0.5">
                {row.dotState === 'working' ? (
                  <span aria-hidden className="inline-flex size-2.5 items-center justify-center">
                    <span className="block size-1.5 rounded-full bg-agent-working" />
                  </span>
                ) : (
                  <AgentStateDot state={row.dotState} size="sm" title={null} />
                )}
              </span>
            </span>
          )
        }
        details={
          details ? (
            <div className="space-y-1 whitespace-pre-wrap break-words">
              {showsCommand && row.commandOutput !== null ? (
                <CommandOutputPanel
                  command={row.label}
                  output={row.commandOutput} outputFile={null}
                  failed={failed}
                />
              ) : null}
              {row.sentence ? <p>{row.sentence}</p> : null}
              {block.error && block.error !== row.sentence ? (
                <p className="text-destructive">{block.error}</p>
              ) : null}
              {row.output ? <p className="break-all font-mono">{row.output}</p> : null}
            </div>
          ) : undefined
        }
      >
        {row.label}
      </TaskRow>
      {showsCommand && failed && !disclosure.open && row.commandOutputLastLine ? (
        <p className="truncate font-mono text-chat-code text-destructive">
          {row.commandOutputLastLine}
        </p>
      ) : null}
      {!showsCommand && row.commandOutput !== null ? (
        <CommandOutputPanel command={null} output={row.commandOutput} outputFile={null} failed={failed} />
      ) : null}
    </>
  )
}
