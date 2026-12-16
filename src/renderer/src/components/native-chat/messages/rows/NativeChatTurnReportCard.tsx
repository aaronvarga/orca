import { useContext, useState, type ReactNode } from 'react'
import {
  ArrowUpRight,
  ChevronDown,
  CircleCheck,
  FileDiff,
  Timer,
  TriangleAlert,
  X
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import { getRelativePathInsideRoot } from '@/lib/path'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import type { ResponseReport } from '../../conversation/slots/report-summary'
import { nativeChatEditFileBaseName } from '../../../../../../shared/native-chat/tools/native-chat-edit-model'
import {
  nativeChatTurnDiffEditFile,
  type NativeChatTurnDiffFile
} from '../../../../../../shared/native-chat/tools/native-chat-turn-diffs'
import { useNativeChatChangedFileOpen } from '../../files/use-native-chat-changed-file-open'
import { useNativeChatFileOpen } from '../../links/actions/native-chat-link-click-context'
import { useNativeChatDisclosure } from '../disclosure/native-chat-disclosure-store'
import { ReportDraftContext } from '../../report-view'
import { NativeChatMessageTimestamp } from './NativeChatMessageTimestamp'

export function fileCount(count: number, t: Translate) {
  return t('chat.report.files', '{{count}} files', { count, defaultValue_one: '{{count}} file' })
}

function Counts({ added, removed }: { added: number; removed: number }) {
  return (
    <>
      {added > 0 && <span className="text-chat-diff-added tabular-nums">+{added}</span>}
      {removed > 0 && <span className="text-chat-diff-removed tabular-nums">−{removed}</span>}
    </>
  )
}

export function ReportFile({
  file,
  compact = false
}: {
  file: NativeChatTurnDiffFile
  compact?: boolean
}) {
  const t = useTranslate()
  const action = useNativeChatChangedFileOpen(file.path, !file.deleted)
  const root = useNativeChatFileOpen()?.worktreePath ?? null
  const first = file.edits[0]
  const created =
    first && !file.deleted && nativeChatTurnDiffEditFile(first)?.changeKind === 'added'
  return (
    <div className={cn('flex min-w-0 items-center gap-2 text-xs', compact && 'px-2 py-0.5')}>
      <button
        type="button"
        disabled={!action}
        title={file.path}
        onClick={action?.onOpen}
        className={cn(
          'min-w-0 text-left font-mono text-chat-foreground enabled:cursor-pointer enabled:hover:underline focus-visible:ring-2 focus-visible:ring-ring',
          compact ? 'mr-auto truncate' : 'underline decoration-dotted underline-offset-4',
          file.deleted && 'line-through'
        )}
      >
        {compact
          ? nativeChatEditFileBaseName(file.path)
          : (getRelativePathInsideRoot(file.path, root) ?? file.path)}
      </button>
      <Counts {...file} />
      {created && <span>{t('chat.report.new', 'new')}</span>}
      {file.truncated && (
        <span>{t('components.native-chat.turnDiff.partial', 'Partial diff')}</span>
      )}
    </div>
  )
}

export function NativeChatTurnReportCard({
  report,
  id,
  timestamp,
  children
}: {
  report?: ResponseReport
  id: string
  timestamp: number | null
  children: ReactNode
}) {
  if (!report) {
    return <>{children}</>
  }
  return (
    <Card report={report} id={id} timestamp={timestamp}>
      {children}
    </Card>
  )
}

function Card({
  report,
  id,
  timestamp,
  children
}: {
  report: ResponseReport
  id: string
  timestamp: number | null
  children: ReactNode
}) {
  const t = useTranslate()
  const draft = useContext(ReportDraftContext)
  const files = useNativeChatDisclosure(`report-files:${id}`, false)
  const checks = useNativeChatDisclosure(`report-failures:${id}`, true)
  const [blocked, setBlocked] = useState(false)
  const { outcome, summary, status, diff, changed, verified, failures, next } = report
  const attention = status === 'needs-attention'
  const facts = diff || changed || verified
  const disclosure = '-mx-1.5 h-auto max-w-full whitespace-normal text-left'
  return (
    <section
      className={cn(
        'min-w-0 overflow-hidden rounded-[10px] border bg-chat-sheet text-chat-foreground [overflow-wrap:anywhere]',
        attention ? 'border-chat-warning/25' : 'border-chat-foreground/10'
      )}
    >
      {outcome && (
        <header
          className={cn(
            'flex items-center gap-2 px-4 pt-[13px]',
            !report.body && !summary && 'pb-3'
          )}
          data-native-chat-find-entry={id}
        >
          {attention ? (
            <TriangleAlert aria-hidden className="size-3.5 shrink-0 text-chat-warning" />
          ) : status === 'done' ? (
            <CircleCheck aria-hidden className="size-3.5 shrink-0 text-chat-diff-added" />
          ) : status === 'investigated' ? (
            <Timer aria-hidden className="size-3.5 shrink-0 text-chat-foreground-faint" />
          ) : null}
          <h3 className="min-w-0 flex-1 text-sm font-semibold leading-[1.4] text-chat-foreground-strong">
            {outcome}
          </h3>
          <NativeChatMessageTimestamp timestamp={timestamp} className="text-2xs" />
        </header>
      )}
      {summary && (
        <div
          className={cn(
            'mx-4 mt-2.5 rounded-md border border-agent-question-text/25 bg-agent-question-text/8 px-3.5 py-2.5 text-sm',
            !report.body && 'mb-3'
          )}
          data-native-chat-find-entry={id}
        >
          <p className="text-2xs font-semibold tracking-wide text-agent-question-text uppercase">
            {t('chat.report.summary', 'TL;DR')}
          </p>
          <p>{summary}</p>
        </div>
      )}
      {report.body && (
        <div
          className={cn(
            'min-w-0 px-4 [--chat-prose-line-height:1.62] [&_h1]:text-sm [&_h2]:text-sm [&_h3]:text-sm [&_table]:text-xs',
            outcome ? 'pt-2 pb-3.5' : 'pt-3 pb-[13px]'
          )}
        >
          {children}
        </div>
      )}
      {(facts || next.length > 0) && (
        <footer
          className="flex flex-col gap-2.5 border-t border-chat-foreground/[0.07] px-4 pt-2.5 pb-3 text-xs text-chat-foreground-faint"
          data-native-chat-find-entry={id}
        >
          {facts && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {diff ? (
                <Button
                  type="button"
                  variant="chat-report"
                  size="xs-compact"
                  aria-expanded={files.open}
                  onClick={() => files.setOpen(!files.open)}
                  className={disclosure}
                >
                  <FileDiff aria-hidden />
                  {fileCount(diff.files.length, t)} <Counts {...diff} />
                  {diff.truncated && t('components.native-chat.turnDiff.partial', 'Partial diff')}
                  <ChevronDown aria-hidden className={cn(files.open && 'rotate-180')} />
                </Button>
              ) : (
                changed && <span>{changed}</span>
              )}
              {(diff || changed) && verified && <span aria-hidden>·</span>}
              {failures?.length ? (
                <Button
                  type="button"
                  variant="chat-report"
                  size="xs-compact"
                  aria-expanded={checks.open}
                  onClick={() => checks.setOpen(!checks.open)}
                  className={disclosure}
                >
                  <span className="text-chat-warning">{verified}</span>
                  <ChevronDown
                    aria-hidden
                    className={cn('text-chat-warning', checks.open && 'rotate-180')}
                  />
                </Button>
              ) : (
                verified && <span className={cn(attention && 'text-chat-warning')}>{verified}</span>
              )}
            </div>
          )}
          {diff && files.open && (
            <div className="ml-[18px] space-y-1">
              {diff.files.map((file) => (
                <ReportFile key={file.path} file={file} />
              ))}
            </div>
          )}
          {checks.open &&
            failures?.map((name) => (
              <div key={name} className="ml-[18px] flex items-start gap-2 text-chat-foreground">
                <X aria-hidden className="mt-0.5 size-3 shrink-0 text-chat-diff-removed" />
                {name}
              </div>
            ))}
          {next.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {Array.from(new Set(next)).map((item) => (
                <Button
                  key={item}
                  type="button"
                  variant="chat-next-step"
                  size="chat-next-step"
                  onClick={() => setBlocked(!draft?.current?.(item))}
                >
                  <ArrowUpRight aria-hidden className="text-chat-foreground-faint" />
                  <span className="min-w-0 select-text [overflow-wrap:anywhere]">{item}</span>
                </Button>
              ))}
            </div>
          )}
          {blocked && (
            <p role="status">
              {t(
                'components.native-chat.reportBlocked',
                'This needs an empty composer. You can select and copy the prompt instead.'
              )}
            </p>
          )}
        </footer>
      )}
    </section>
  )
}
