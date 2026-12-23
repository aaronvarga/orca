import { ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { NativeChatWidgetStatusMark } from './NativeChatWidgetShell'
import type {
  NativeChatWidget,
  NativeChatWidgetRow
} from '../../../../../shared/native-chat/native-chat-widgets'

export function WidgetRow({
  row,
  kind,
  open,
  onToggle,
  selected,
  onSelect,
  onAction
}: {
  row: NativeChatWidgetRow
  kind: NativeChatWidget['kind']
  open: boolean
  onToggle: () => void
  selected: boolean
  onSelect: (checked: boolean) => void
  onAction: (label: string) => void
}) {
  const t = useTranslate()
  const finding = kind === 'project-findings' || kind === 'audit-findings'
  return (
    <div className="py-2">
      <div className="flex min-w-0 items-center gap-2">
        {finding ? (
          <input
            aria-label={row.title}
            type="checkbox"
            checked={selected}
            onChange={(event) => onSelect(event.target.checked)}
            className="shrink-0"
          />
        ) : null}
        {finding && row.severity ? (
          <span
            className={cn(
              'shrink-0 text-xs capitalize',
              row.severity === 'high' ? 'text-destructive' : 'text-muted-foreground'
            )}
          >
            {row.severity}
          </span>
        ) : null}
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="flex min-w-0 flex-1 items-center gap-2 text-left focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="min-w-0 flex-1">
            <span className="block">
              {kind === 'verification' ? (
                <span className="mr-2 text-muted-foreground">{row.id}</span>
              ) : null}
              {row.title}
            </span>
            {row.meta ? (
              <span className="block text-xs text-muted-foreground">{row.meta}</span>
            ) : null}
          </span>
          <NativeChatWidgetStatusMark
            status={row.status}
            label={
              kind === 'verification' && row.status === 'done'
                ? t('chat.widgets.verified', 'Verified')
                : kind === 'review' && row.status === 'needs-you'
                  ? t('chat.widgets.disputed', 'Disputed')
                  : kind === 'review' && row.status === 'done'
                    ? t('chat.widgets.resolved', 'Resolved')
                    : finding && row.triage
                      ? row.triage
                      : undefined
            }
          />
          <ChevronRight
            className={cn('size-3.5 shrink-0 text-muted-foreground', open && 'rotate-90')}
          />
        </button>
        {kind === 'agents' ? (
          <Button
            size="xs"
            variant="ghost"
            onClick={() => onAction(t('chat.widgets.openWorker', 'Open'))}
          >
            {t('chat.widgets.openWorker', 'Open')}
          </Button>
        ) : null}
      </div>
      {open ? (
        <div className="mt-2 space-y-2 rounded-md bg-background/50 p-2">
          {row.detail ? <p className="whitespace-pre-wrap">{row.detail}</p> : null}
          {!row.detail && !row.evidence ? (
            <p className="text-xs text-muted-foreground">
              {t(
                'chat.widgets.noRowDetail',
                'No additional evidence has been reported for this item.'
              )}
            </p>
          ) : null}
          {row.evidence ? (
            <p className="whitespace-pre-wrap text-xs text-muted-foreground">
              {t('chat.widgets.evidence', 'Evidence')} · {row.evidence}
            </p>
          ) : null}
          {kind === 'verification' && row.status === 'failed' ? (
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() =>
                  onAction(t('chat.widgets.rerunVerification', 'Rerun {{id}}', { id: row.id }))
                }
              >
                {t('chat.widgets.rerunVerification', 'Rerun {{id}}', { id: row.id })}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onAction(t('chat.widgets.acceptException', 'Accept as exception…'))}
              >
                {t('chat.widgets.acceptException', 'Accept as exception…')}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
