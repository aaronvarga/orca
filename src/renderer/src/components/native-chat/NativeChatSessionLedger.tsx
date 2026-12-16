import { useNativeChatFileOpen } from './links/actions/native-chat-link-click-context'
import { ReportView } from './report-view'
import type { NativeChatMessageListProps } from './native-chat-message-list-props'
import { NativeChatBotHomeScope } from './NativeChatBotHomeScope'
import { NativeChatPullRequestChangeContext } from './tools/pull-requests/NativeChatOpenedPullRequestCard'
import { useEffect, useMemo, useRef, type ReactNode, type ComponentProps } from 'react'
import { TriangleAlert, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { getShortcutPlatform } from '@/lib/keyboard/shortcut-platform'
import { sessionLedger, type LedgerTurn } from './conversation/slots/report-summary'
import type { NativeChatTranscriptSlot } from './conversation/slots/native-chat-transcript-slots'
import { ReportFile, fileCount } from './messages/rows/NativeChatTurnReportCard'
import { NativeChatMessageTimestamp } from './messages/rows/NativeChatMessageTimestamp'
import { TurnDiffFilePatches } from './tools/diffs/NativeChatTurnDiffRollup'
import {
  toggleNativeChatSessionLedger,
  useNativeChatSessionLedger
} from './native-chat-session-ledger-state'

function LedgerRow({
  turn,
  current,
  issue = false,
  jump
}: {
  turn: LedgerTurn
  current?: boolean
  issue?: boolean
  jump: (id: string) => void
}) {
  const t = useTranslate()
  const { report, timestamp, id } = turn
  const { status, verified, diff, changed } = report
  const attention = status === 'needs-attention'
  const title =
    report.outcome ||
    report.body
      .trim()
      .split('\n', 1)[0]
      ?.replace(/[`*_#]/g, '')
  const meta = [diff ? fileCount(diff.files.length, t) : changed, verified]
    .filter(Boolean)
    .join(' · ')
  return (
    <Button
      type="button"
      variant="chat-report"
      size="chat-ledger-row"
      aria-current={current ? 'step' : undefined}
      onClick={() => jump(id)}
    >
      {issue ? (
        <TriangleAlert aria-hidden className="size-3 text-chat-warning" />
      ) : (
        <span
          aria-hidden
          className={cn(
            'size-[7px] rounded-full',
            attention
              ? 'bg-chat-warning'
              : status === 'done'
                ? 'bg-chat-diff-added'
                : status
                  ? 'bg-chat-foreground-faint'
                  : 'border border-chat-foreground-faint'
          )}
        />
      )}
      <span className="truncate leading-[1.35]" title={title}>
        {title}
      </span>
      <span
        className={cn(
          'col-start-2 truncate text-2xs text-chat-foreground-faint',
          attention && !issue && 'text-chat-warning'
        )}
        title={meta}
      >
        {attention && verified
          ? verified
          : meta || (
              <>
                {t('chat.ledger.answer', 'Answer')}
                {timestamp !== null && (
                  <>
                    {' '}
                    · <NativeChatMessageTimestamp timestamp={timestamp} className="text-2xs" />
                  </>
                )}
              </>
            )}
      </span>
    </Button>
  )
}

function Ledger({
  ledger,
  jump,
  incomplete
}: {
  ledger: ReturnType<typeof sessionLedger>
  jump: (id: string) => void
  incomplete: boolean
}) {
  const t = useTranslate()
  const { turns, issues, files } = ledger
  const heading = 'px-2 pb-1 text-xs font-medium text-chat-foreground-faint'
  return (
    <nav
      aria-label={t('chat.ledger.label', 'Session ledger')}
      className="native-chat-session-ledger scrollbar-sleek hidden w-(--chat-ledger-width) shrink-0 flex-col gap-6 overflow-y-auto border-r border-chat-foreground/10 bg-chat-pane px-3 pt-3.5 pb-[22px] text-xs text-chat-foreground @min-[640px]/reports:flex"
    >
      <section>
        <div className="flex items-center justify-between pb-1 pl-2 text-chat-foreground-faint">
          <h3>{t('chat.ledger.session', 'This session')}</h3>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={t('chat.ledger.close', 'Close session ledger')}
            onClick={toggleNativeChatSessionLedger}
          >
            <X aria-hidden className="size-3.5" />
          </Button>
        </div>
        {incomplete && (
          <p className="px-2 pb-1 text-2xs">{t('chat.ledger.loaded', 'Loaded history only')}</p>
        )}
        {turns.map((turn) => (
          <LedgerRow key={turn.id} current={turn === turns.at(-1)} turn={turn} jump={jump} />
        ))}
      </section>
      {files.length > 0 && (
        <section>
          <h3 className={heading}>{t('chat.ledger.changed', 'Changed this session')}</h3>
          {files.map((file) => (
            <ReportFile key={file.path} compact file={file} />
          ))}
          <Dialog>
            <DialogTrigger asChild>
              <Button type="button" size="xs" variant="chat-report" className="mt-1">
                {t('chat.ledger.review', 'Review all changes →')}
              </Button>
            </DialogTrigger>
            <DialogContent scrollable className="max-w-4xl">
              <DialogTitle>{t('chat.ledger.changed', 'Changed this session')}</DialogTitle>
              <div className="native-chat-appearance">
                {files.map((file) => (
                  <TurnDiffFilePatches file={file} key={file.path} />
                ))}
              </div>
            </DialogContent>
          </Dialog>
        </section>
      )}
      {issues.length > 0 && (
        <section>
          <h3 className={heading}>{t('chat.ledger.needs', 'Needs you')}</h3>
          {issues.map((turn) => (
            <LedgerRow key={turn.id} issue turn={turn} jump={jump} />
          ))}
        </section>
      )}
    </nav>
  )
}

function NativeChatSessionLedger({
  slots,
  jump,
  incomplete,
  children
}: {
  slots: readonly NativeChatTranscriptSlot[]
  jump: (id: string) => void
  incomplete: boolean
  children: ReactNode
}) {
  const open = useNativeChatSessionLedger((s) => s.open)
  const container = useRef<HTMLDivElement>(null)
  const rootPath = useNativeChatFileOpen()?.worktreePath ?? null
  const ledger = useMemo(
    () =>
      sessionLedger(
        slots.flatMap((slot) =>
          slot.kind === 'message' && slot.report
            ? [{ id: slot.message.id, timestamp: slot.message.timestamp, report: slot.report }]
            : []
        ),
        rootPath
      ),
    [slots, rootPath]
  )
  const mac = getShortcutPlatform() === 'darwin'
  useEffect(() => {
    const root =
      container.current?.closest<HTMLElement>('[data-native-chat-root]') ?? container.current
    function shortcut(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.altKey ||
        e.shiftKey ||
        e.repeat ||
        e.isComposing ||
        e.key !== '\\' ||
        !(mac ? e.metaKey : e.ctrlKey) ||
        (container.current?.clientWidth ?? 0) < 640
      ) {
        return
      }
      e.preventDefault()
      e.stopPropagation()
      toggleNativeChatSessionLedger()
    }
    root?.addEventListener('keydown', shortcut, true)
    return () => root?.removeEventListener('keydown', shortcut, true)
  }, [mac])
  return (
    <div
      ref={container}
      className="@container/reports flex min-h-0 flex-1 bg-chat-pane [&>div]:min-w-0"
    >
      {open && <Ledger ledger={ledger} jump={jump} incomplete={incomplete} />}
      {children}
    </div>
  )
}

export function reportLayout(
  transcript: ReactNode,
  {
    reportView,
    botHome,
    isVisible,
    changeKey,
    ...ledger
  }: Omit<ComponentProps<typeof NativeChatSessionLedger>, 'children'> & {
    reportView: boolean
    botHome: NativeChatMessageListProps['botHome']
    isVisible: boolean
    changeKey: string | undefined
  }
) {
  return (
    <ReportView value={reportView}>
      <NativeChatBotHomeScope kickoff={botHome} isVisible={isVisible}>
        <NativeChatPullRequestChangeContext.Provider value={changeKey}>
          {reportView ? (
            <NativeChatSessionLedger {...ledger}>{transcript}</NativeChatSessionLedger>
          ) : (
            transcript
          )}
        </NativeChatPullRequestChangeContext.Provider>
      </NativeChatBotHomeScope>
    </ReportView>
  )
}
