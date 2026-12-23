import { useContext, useId, type ReactNode } from 'react'
import { NativeChatTranscriptScrollContext } from '../viewport/scroll/native-chat-transcript-scroll-context'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { useNativeChatDisclosure } from '../messages/disclosure/native-chat-disclosure-store'
import type { NativeChatWidgetStatus } from '../../../../../shared/native-chat/native-chat-widgets'

const stateColors: Record<NativeChatWidgetStatus, string> = {
  running: 'text-unread',
  'needs-you': 'text-status-warning-text',
  failed: 'text-destructive',
  done: 'text-status-success',
  waiting: 'text-muted-foreground'
}

export function NativeChatWidgetStatusMark({
  status,
  label
}: {
  status: NativeChatWidgetStatus
  label?: string
}) {
  const t = useTranslate()
  const labels: Record<NativeChatWidgetStatus, string> = {
    running: t('chat.widgets.running', 'Running'),
    'needs-you': t('chat.widgets.needsYou', 'Needs you'),
    failed: t('chat.widgets.failed', 'Failed'),
    done: t('chat.widgets.done', 'Done'),
    waiting: t('chat.widgets.waiting', 'Waiting')
  }
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.25 whitespace-nowrap text-xs font-medium',
        stateColors[status]
      )}
    >
      <span
        aria-hidden
        className={cn(
          'size-1.75 shrink-0 rounded-full',
          status === 'waiting' ? 'border border-current' : 'bg-current'
        )}
      />
      {label ?? labels[status]}
    </span>
  )
}

export function NativeChatWidgetShell({
  id,
  title,
  summary,
  status,
  statusLabel,
  children,
  controls,
  defaultOpen,
  disclosureKey,
  ariaLabel,
  ariaCollapseLabel
}: {
  id: string
  title: ReactNode
  summary?: ReactNode
  status: NativeChatWidgetStatus
  statusLabel?: string
  children: ReactNode
  controls?: ReactNode
  defaultOpen?: boolean
  disclosureKey?: string
  ariaLabel?: string
  ariaCollapseLabel?: string
}) {
  const bodyId = useId()
  const transcriptScroll = useContext(NativeChatTranscriptScrollContext)
  const disclosure = useNativeChatDisclosure(
    disclosureKey ?? `widget:${id}:${status}`,
    defaultOpen ?? (status === 'needs-you' || status === 'failed')
  )
  return (
    <section
      data-native-chat-widget={id}
      data-widget-status={status}
      className="@container/widget w-full min-w-0 shrink-0 overflow-hidden rounded-[9px] border border-border bg-chat-sheet text-chat-foreground"
    >
      <div className="flex min-w-0 items-center">
        <button
          type="button"
          aria-label={disclosure.open ? (ariaCollapseLabel ?? ariaLabel) : ariaLabel}
          aria-expanded={disclosure.open}
          aria-controls={bodyId}
          data-native-chat-widget-header=""
          onClick={() => {
            if (!disclosure.open) {
              transcriptScroll?.readerLeavesEnd()
            }
            disclosure.setOpen(!disclosure.open)
          }}
          className="flex min-h-10 min-w-0 flex-1 items-center gap-2 px-3 text-left text-sm hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          <ChevronRight
            aria-hidden
            className={cn(
              'size-3.5 shrink-0 text-muted-foreground',
              disclosure.open && 'rotate-90'
            )}
          />
          <span className="min-w-0 max-w-2/3 shrink truncate font-semibold @max-[320px]/widget:shrink">
            {title}
          </span>
          <span className="min-w-0 flex-1 truncate text-muted-foreground @max-[320px]/widget:hidden">
            {summary}
          </span>
          <span className="ml-auto">
            <NativeChatWidgetStatusMark status={status} label={statusLabel} />
          </span>
        </button>
        {controls}
      </div>
      {disclosure.open ? (
        <div
          id={bodyId}
          data-native-chat-widget-body=""
          className="scrollbar-sleek flex min-w-0 flex-col gap-2.5 border-t border-border p-3 text-sm [overflow-wrap:anywhere]"
        >
          {children}
        </div>
      ) : null}
    </section>
  )
}

export function NativeChatWidgetProgress({
  progress
}: {
  progress: { total: number; done: number; running?: number; failed?: number }
}) {
  const t = useTranslate()
  return (
    <div
      role="img"
      aria-label={t(
        'chat.widgets.progress',
        '{{done}} of {{total}} completed, {{running}} running, {{failed}} failed',
        {
          total: progress.total,
          done: progress.done,
          running: progress.running ?? 0,
          failed: progress.failed ?? 0
        }
      )}
      className="flex h-1.25 w-full overflow-hidden rounded-full bg-muted"
    >
      <div
        className="bg-status-success"
        style={{ width: `${(progress.done / progress.total) * 100}%` }}
      />
      <div
        className="bg-unread"
        style={{ width: `${((progress.running ?? 0) / progress.total) * 100}%` }}
      />
      <div
        className="bg-destructive"
        style={{ width: `${((progress.failed ?? 0) / progress.total) * 100}%` }}
      />
    </div>
  )
}
