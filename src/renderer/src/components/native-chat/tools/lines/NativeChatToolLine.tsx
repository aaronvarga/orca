import { ReportCommand } from './ReportCommand'
import { ReportView } from '../../report-view'
import { nativeChatToolInputText } from '../../../../../../shared/native-chat/tools/native-chat-tool-input-text'
import { ReportLabel } from '../../motion/ReportLabel'
import { useContext, useMemo } from 'react'
import { ChevronRight, Plus, Minus } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import {
  isToolCallBlock,
  isToolResultBlock,
  type NativeChatBlock,
  type NativeChatToolResultBlock
} from '../../../../../../shared/native-chat/native-chat-types'
import {
  NativeChatCommandMetadata,
  NativeChatSearchResults,
  NativeChatToolName
} from './NativeChatToolAnnotations'
import { NativeChatToolIcon } from './NativeChatToolIcon'
import { NativeChatToolFileTarget } from './NativeChatToolFileTarget'
import { NativeChatDiffView } from '../diffs/NativeChatDiffView'
import { NativeChatHighlightedCode } from '../../markdown/code/NativeChatHighlightedCode'
import { truncateToolDetail } from '../../../../../../shared/native-chat/tools/native-chat-tool-summary'
import { useNativeChatCommandFind } from '../../viewport/find/use-native-chat-command-find'
import { nativeChatToolRowVerb } from './native-chat-tool-line-label'
import { NATIVE_CHAT_TOOL_ACTIVITY_COPY } from '../../../../../../shared/native-chat/tools/native-chat-tool-activity'
import { nativeChatToolLineView } from '../../../../../../shared/native-chat/tools/native-chat-tool-line-view'
import type { NativeChatWebSearchResult } from '../../../../../../shared/native-chat/tools/native-chat-tool-identity'
import {
  diffForToolCallRow,
  diffFromText
} from '../../../../../../shared/native-chat/tools/native-chat-diff'
import { NativeChatExpandable } from '../../messages/disclosure/NativeChatExpandable'
import { useNativeChatDisclosure } from '../../messages/disclosure/native-chat-disclosure-store'
import { NativeChatToolOutput } from './NativeChatToolOutput'

const TARGET_CLASS =
  'min-w-0 flex-1 truncate rounded-md bg-chat-inline-code-surface px-1.5 py-0.5 font-mono text-xs text-chat-foreground transition-colors group-hover/tool-line:text-chat-foreground-strong motion-reduce:transition-none'

/** Mount detail separately so collapsed rows do no diff work. */
function ToolLineDetail({
  block,
  hasDiffRow,
  body,
  fullCommand,
  commandLanguage,
  results
}: {
  block: NativeChatBlock
  hasDiffRow: boolean
  body: NativeChatToolResultBlock | undefined
  fullCommand: string | null
  commandLanguage: string | null
  results: NativeChatWebSearchResult[]
}): React.JSX.Element {
  const report = useContext(ReportView)
  if (report && fullCommand) {
    const command = { command: fullCommand, language: commandLanguage ?? 'shellscript' }
    return body ? (
      <NativeChatToolOutput body={body} command={command} />
    ) : (
      <ReportCommand {...command} />
    )
  }
  const diff = isToolCallBlock(block)
    ? diffForToolCallRow(block, hasDiffRow)
    : isToolResultBlock(block)
      ? diffFromText(block.output)
      : null
  return (
    <div
      className={report ? 'space-y-1.5 py-1' : 'ml-3 space-y-1.5 border-l border-border py-1 pl-4'}
    >
      {results.length > 0 ? <NativeChatSearchResults results={results} /> : null}
      {diff ? <NativeChatDiffView lines={diff} /> : null}
      {!diff && fullCommand ? (
        <pre
          data-native-chat-code-content
          className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-chat-code-border bg-chat-code-surface p-2 font-mono text-chat-code text-chat-foreground scrollbar-sleek"
        >
          {commandLanguage ? (
            <NativeChatHighlightedCode code={fullCommand} language={commandLanguage} />
          ) : (
            fullCommand
          )}
        </pre>
      ) : null}
      {body ? <NativeChatToolOutput body={body} /> : null}
    </div>
  )
}

/** A tool sentence with its output behind its own remembered disclosure. */
export function NativeChatToolLine({
  block,
  result,
  hasDiffRow,
  disclosureKey,
  defaultOpen = false
}: {
  block: NativeChatBlock
  /** Pair output with its call instead of adding a separate Result row. */
  result?: NativeChatToolResultBlock
  /** The run also draws this call's change as a Diff row. */
  hasDiffRow: boolean
  /** Identity this line's open state is remembered under while it is unmounted. */
  disclosureKey?: string
  defaultOpen?: boolean
}): React.JSX.Element | null {
  const t = useTranslate()
  const { open: expanded, setOpen: setExpanded } = useNativeChatDisclosure(
    disclosureKey,
    defaultOpen
  )

  const view = useMemo(
    () =>
      isToolCallBlock(block) || isToolResultBlock(block)
        ? nativeChatToolLineView(block, result, hasDiffRow)
        : null,
    [block, result, hasDiffRow]
  )
  const command = view?.label?.fullCommand ?? null
  const words = view?.label?.target ?? null
  const found = useNativeChatCommandFind(
    words,
    expanded && view?.label?.commandDetail ? words : command
  )
  const report = useContext(ReportView)
  const isCall = isToolCallBlock(block)
  if (!view) {
    return null
  }
  const name = isCall
    ? block.name
    : t('components.native-chat.tool.result', NATIVE_CHAT_TOOL_ACTIVITY_COPY.result)
  const { label: sharedLabel, body, resultPreview, failed, results, hasDetail: detail } = view
  const label = sharedLabel && {
    ...sharedLabel,
    verb: sharedLabel.verb === null ? null : nativeChatToolRowVerb(sharedLabel.verb, t)
  }
  // A call opens to its output; its arguments are the row's own words, bar a shortened command.
  const fullCommand = (report ? label?.fullCommand : label?.commandDetail) ?? null
  const hasDetail = detail || Boolean(report && fullCommand)
  const title =
    report && fullCommand && isCall && sharedLabel?.verb !== 'running'
      ? nativeChatToolInputText(block.input, 'description')?.trim()
      : null
  const Mark = expanded ? Minus : Plus

  return (
    <div>
      <button
        type="button"
        onClick={() => hasDetail && setExpanded(!expanded)}
        className={cn(
          'group/tool-line flex min-h-7 w-full items-center gap-2 rounded-md px-1.5 py-0.5 text-left transition-colors hover:bg-accent/20 motion-reduce:transition-none font-sans text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
          hasDetail ? 'cursor-pointer' : 'cursor-default'
        )}
        aria-expanded={hasDetail ? expanded : undefined}
        // Hover text, which screen readers read after the row's words.
        title={command === null ? undefined : truncateToolDetail(command)}
      >
        <span className="relative flex size-4 shrink-0 items-center justify-center">
          <span
            className={cn(
              hasDetail && 'transition-opacity group-hover/tool-line:opacity-0',
              expanded && 'opacity-0'
            )}
          >
            {isCall ? (
              <NativeChatToolIcon
                mcpIdentity={block.mcpIdentity}
                rowWord={name}
                input={block.input}
                className={failed ? 'text-destructive/70' : 'text-chat-foreground-faint'}
              />
            ) : (
              /* Translated result labels identify no tool category; reserve an empty slot for alignment. */
              <span aria-hidden className="size-4 shrink-0" />
            )}
          </span>
          {hasDetail ? (
            report ? (
              <Mark
                aria-hidden
                className={cn(
                  'absolute size-3.5',
                  !expanded &&
                    'opacity-0 group-hover/tool-line:opacity-100 group-focus-visible/tool-line:opacity-100'
                )}
              />
            ) : (
              <ChevronRight
                aria-hidden
                className={cn(
                  'absolute size-3.5 text-chat-foreground-faint opacity-0 transition-[opacity,transform] group-hover/tool-line:opacity-100 motion-reduce:transition-none',
                  expanded && 'rotate-90 opacity-100'
                )}
              />
            )
          ) : null}
        </span>
        {label?.verb && label.verb !== name ? <span className="sr-only">{name} </span> : null}
        <span
          className={cn(
            'font-medium text-chat-foreground transition-colors group-hover/tool-line:text-chat-foreground-strong',
            title ? 'max-w-[55%] truncate' : label?.verb ? 'shrink-0' : 'min-w-0 truncate'
          )}
        >
          {report && (title || label?.verb) ? (
            <ReportLabel text={title || label?.verb || name} />
          ) : (
            (label?.verb ??
            (isCall ? <NativeChatToolName name={name} mcpIdentity={block.mcpIdentity} /> : name))
          )}
        </span>
        {label?.filePath ? (
          <NativeChatToolFileTarget
            path={label.filePath}
            label={label.target}
            className={TARGET_CLASS}
          />
        ) : (found ?? label?.target ?? resultPreview) ? (
          <span
            className={
              report && fullCommand
                ? 'min-w-0 truncate font-mono text-xs text-chat-foreground-faint'
                : TARGET_CLASS
            }
            data-report-detail={report || undefined}
            title={label?.title ?? resultPreview}
          >
            {found ?? label?.target ?? resultPreview}
          </span>
        ) : null}
        <span
          data-report-detail={report || undefined}
          className="ml-auto flex shrink-0 items-center gap-1.5 pl-2"
        >
          {isCall ? <NativeChatCommandMetadata block={block} /> : null}
        </span>
      </button>
      {hasDetail ? (
        <NativeChatExpandable open={expanded}>
          <ToolLineDetail
            block={block}
            hasDiffRow={hasDiffRow}
            body={body}
            fullCommand={fullCommand}
            commandLanguage={label?.commandLanguage ?? null}
            results={results}
          />
        </NativeChatExpandable>
      ) : null}
    </div>
  )
}
