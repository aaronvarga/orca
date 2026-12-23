import { useContext, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { ReportDraftContext } from '../report-view'
import { NativeChatWidgetShell, NativeChatWidgetProgress } from './NativeChatWidgetShell'
import type {
  NativeChatWidget,
  NativeChatWidgetRow
} from '../../../../../shared/native-chat/native-chat-widgets'
import { WidgetRow } from './WidgetRow'
import { useNativeChatLinkClick } from '../links/actions/native-chat-link-click-context'
import { NativeChatMarkdownImage } from '../media/images/NativeChatMarkdownImage'

import { titleFor, actionFor } from './widget-labels'

function matchesFinding(
  row: NativeChatWidgetRow,
  filter: 'actionable' | 'all' | 'waiting' | 'done'
) {
  const triage =
    row.triage ??
    (row.status === 'done' ? 'verified' : row.status === 'waiting' ? 'deferred' : 'unverified')
  return (
    filter === 'all' ||
    (filter === 'actionable'
      ? ['unverified', 'verified', 'in-progress'].includes(triage)
      : filter === 'waiting'
        ? triage === 'deferred'
        : triage === 'resolved' || triage === 'dismissed')
  )
}

export function NativeChatWidgetCard({
  widget,
  scope = '',
  onDraft,
  onOpenVerification,
  defaultOpen
}: {
  widget: NativeChatWidget
  scope?: string
  onDraft?: (text: string) => boolean | Promise<boolean>
  onOpenVerification?: () => void
  defaultOpen?: boolean
}) {
  const t = useTranslate()
  const draft = useContext(ReportDraftContext)
  const onLinkClick = useNativeChatLinkClick()
  const [feedback, setFeedback] = useState('')
  const [choice, setChoice] = useState('')
  const [output, setOutput] = useState(false)
  const [message, setMessage] = useState('')
  const [opened, setOpened] = useState<ReadonlySet<string>>(
    () => new Set((widget.rows ?? []).filter((row) => row.status === 'failed').map((row) => row.id))
  )
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const isFindings = widget.kind === 'project-findings' || widget.kind === 'audit-findings'
  const [filter, setFilter] = useState<'actionable' | 'all' | 'waiting' | 'done'>('actionable')
  const action = actionFor(widget, t)
  const needs = widget.status === 'needs-you' || widget.status === 'failed'
  const rows = widget.rows ?? []
  const filtered = isFindings ? rows.filter((row) => matchesFinding(row, filter)) : rows
  const title = widget.title ?? titleFor(widget.kind, t)
  const submit = async (prompt: string) => {
    const accepted = await (onDraft?.(prompt) ?? draft?.current?.(prompt) ?? false)
    setMessage(
      accepted
        ? t('chat.widgets.draftReady', 'Added to composer. Review and send when ready.')
        : t(
            'chat.widgets.draftUnavailable',
            'Could not add the action to the composer. Open the source session and check its current draft.'
          )
    )
  }
  const draftAction = (label: string, extra = '') =>
    void submit(`${label}: ${title}. ${widget.summary}${extra ? `\n${extra}` : ''}`)
  const toggle = (id: string) =>
    setOpened((current) => {
      const next = new Set(current)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  const selectedRows = filtered.filter((row) => selected.has(row.id))
  return (
    <NativeChatWidgetShell
      id={`${scope}:${widget.kind}:${widget.id}`}
      title={title}
      summary={widget.summary}
      status={widget.status}
      defaultOpen={defaultOpen}
    >
      <p className="whitespace-pre-wrap break-words">{widget.detail ?? widget.summary}</p>
      {widget.progress ? (
        <>
          <NativeChatWidgetProgress progress={widget.progress} />
          <p className="text-xs text-muted-foreground">
            {widget.kind === 'goal'
              ? t(
                  'chat.widgets.goalProgress',
                  '{{done}} verified · {{running}} running · {{waiting}} waiting · {{failed}} failed',
                  {
                    done: widget.progress.done,
                    running: widget.progress.running ?? 0,
                    failed: widget.progress.failed ?? 0,
                    waiting:
                      widget.progress.total -
                      widget.progress.done -
                      (widget.progress.running ?? 0) -
                      (widget.progress.failed ?? 0)
                  }
                )
              : t(
                  'chat.widgets.completedCount',
                  '{{done}} of {{total}} completed',
                  widget.progress
                )}
            {widget.kind === 'goal' && onOpenVerification ? (
              <button
                type="button"
                className="ml-2 underline text-theme-accent"
                onClick={onOpenVerification}
              >
                {t('chat.widgets.openChecklist', 'Open checklist')}
              </button>
            ) : null}
          </p>
        </>
      ) : null}
      {widget.question ? (
        <fieldset className="flex min-w-0 flex-col gap-2 rounded-md border border-status-warning-border bg-status-warning-background p-3">
          <legend className="font-semibold text-status-warning-text">
            {widget.question.title}
          </legend>
          {widget.question.options.map((option) => (
            <label key={option} className="flex items-start gap-2">
              <input
                type="radio"
                name={`widget-${scope}-${widget.id}`}
                checked={choice === option}
                onChange={() => setChoice(option)}
                className="mt-1 shrink-0"
              />
              <span>{option}</span>
            </label>
          ))}
          <Button
            size="sm"
            className="self-start"
            variant={needs ? 'default' : 'outline'}
            disabled={!choice}
            onClick={() => draftAction(widget.question!.title, choice)}
          >
            {t('chat.widgets.sendDecision', 'Send decision')}
          </Button>
        </fieldset>
      ) : null}
      {widget.kind === 'review' && rows.length ? (
        <p className="text-xs text-muted-foreground">
          {t(
            'chat.widgets.reviewCounts',
            '{{total}} findings · {{resolved}} resolved · {{disputed}} disputed',
            {
              total: rows.length,
              resolved: rows.filter((row) => row.status === 'done').length,
              disputed: rows.filter((row) => row.status === 'needs-you').length
            }
          )}
        </p>
      ) : null}
      {isFindings ? (
        <div className="flex flex-wrap gap-1">
          {(['actionable', 'all', 'waiting', 'done'] as const).map((value) => (
            <Button
              key={value}
              size="xs"
              variant={filter === value ? 'secondary' : 'outline'}
              onClick={() => {
                setFilter(value)
                setSelected(new Set())
              }}
            >
              {value === 'actionable'
                ? t('chat.widgets.actionable', 'Actionable')
                : value === 'all'
                  ? t('chat.widgets.all', 'All')
                  : value === 'waiting'
                    ? t('chat.widgets.deferred', 'Deferred')
                    : t('chat.widgets.resolved', 'Resolved')}{' '}
              {rows.filter((row) => matchesFinding(row, value)).length}
            </Button>
          ))}
        </div>
      ) : null}
      {selectedRows.length ? (
        <div className="flex flex-wrap items-center gap-1.5 rounded-md bg-accent p-2">
          <span className="mr-auto text-xs">
            {t('chat.widgets.selected', '{{count}} selected', { count: selectedRows.length })}
          </span>
          {[
            t('chat.widgets.createOneGoal', 'Create one goal'),
            t('chat.widgets.defer', 'Defer'),
            t('chat.widgets.dismiss', 'Dismiss')
          ].map((label, index) => (
            <Button
              key={label}
              size="xs"
              variant={index === 0 && needs ? 'default' : 'outline'}
              onClick={() => draftAction(label, selectedRows.map((row) => row.title).join('\n'))}
            >
              {label}
            </Button>
          ))}
        </div>
      ) : null}
      {filtered.length ? (
        <div className="divide-y divide-border">
          {(widget.kind === 'review'
            ? [...filtered].sort(
                (a, b) => Number(b.status === 'needs-you') - Number(a.status === 'needs-you')
              )
            : filtered
          ).map((row) => (
            <WidgetRow
              key={row.id}
              row={row}
              kind={widget.kind}
              open={opened.has(row.id)}
              onToggle={() => toggle(row.id)}
              selected={selected.has(row.id)}
              onSelect={(checked) =>
                setSelected((current) => {
                  const next = new Set(current)
                  if (checked) {
                    next.add(row.id)
                  } else {
                    next.delete(row.id)
                  }
                  return next
                })
              }
              onAction={(label) => draftAction(label, row.title)}
            />
          ))}
        </div>
      ) : null}
      {widget.preview ? (
        <div className="flex flex-col gap-2">
          {widget.preview.url ? (
            <Button
              variant="outline"
              size="sm"
              onClick={(event) => {
                if (
                  widget.preview?.url &&
                  /^https?:\/\//i.test(widget.preview.url) &&
                  onLinkClick
                ) {
                  onLinkClick(event, widget.preview.url)
                } else {
                  draftAction(
                    t('chat.widgets.openApplication', 'Open application'),
                    widget.preview?.url
                  )
                }
              }}
            >
              {t('chat.widgets.openApplication', 'Open application')} <ArrowUpRight />
            </Button>
          ) : null}
          <div className="grid gap-2 @min-[420px]/widget:grid-cols-2">
            {widget.preview.before ? (
              <div className="rounded-md border border-border p-2">
                <strong>{t('chat.widgets.before', 'Before')}</strong>
                <NativeChatMarkdownImage
                  src={widget.preview.before}
                  alt={t('chat.widgets.before', 'Before')}
                />
              </div>
            ) : null}
            {widget.preview.after ? (
              <div className="rounded-md border border-border p-2">
                <strong>{t('chat.widgets.after', 'After')}</strong>
                <NativeChatMarkdownImage
                  src={widget.preview.after}
                  alt={t('chat.widgets.after', 'After')}
                />
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
      {widget.kind === 'ready-review' && widget.status === 'needs-you' ? (
        <textarea
          value={feedback}
          onChange={(event) => setFeedback(event.target.value)}
          placeholder={t('chat.widgets.feedback', 'What would you like changed?')}
          className="min-h-16 w-full resize-y rounded-md border border-input bg-background p-2 focus-visible:ring-2 focus-visible:ring-ring"
        />
      ) : null}
      {action && !widget.question ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={() => draftAction(action, feedback)}>
            {action}
          </Button>
          {widget.kind === 'ready-review' ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => draftAction(t('chat.widgets.acceptReview', 'Accept review'))}
            >
              {t('chat.widgets.acceptReview', 'Accept review')}
            </Button>
          ) : null}
          {widget.kind === 'task' && widget.status === 'needs-you' ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => draftAction(t('chat.widgets.stopTask', 'Stop task'))}
            >
              {t('chat.widgets.stopTask', 'Stop task')}
            </Button>
          ) : null}
        </div>
      ) : null}
      {widget.kind === 'task' && widget.status === 'running' ? (
        <Button
          size="sm"
          variant="outline"
          className="self-start"
          onClick={() => draftAction(t('chat.widgets.checkOnTask', 'Check on it'))}
        >
          {t('chat.widgets.checkOnTask', 'Check on it')}
        </Button>
      ) : null}
      {widget.kind === 'wait' && (widget.status === 'waiting' || widget.status === 'running') ? (
        <Button
          size="sm"
          variant="outline"
          className="self-start"
          disabled={widget.status === 'running'}
          onClick={() => draftAction(t('chat.widgets.checkNow', 'Check now'))}
        >
          {widget.status === 'running'
            ? t('chat.widgets.checking', 'Checking…')
            : t('chat.widgets.checkNow', 'Check now')}
        </Button>
      ) : null}
      {needs &&
      (widget.kind === 'wait' || widget.kind === 'handoff' || widget.kind === 'review') ? (
        <Button
          size="sm"
          variant="outline"
          className="self-start"
          onClick={() =>
            draftAction(
              widget.kind === 'wait'
                ? t('chat.widgets.lastResult', 'View last result')
                : widget.kind === 'handoff'
                  ? t('chat.widgets.previousContext', 'Open previous context')
                  : t('chat.widgets.reviewArtifact', 'View review artifact')
            )
          }
        >
          {widget.kind === 'wait'
            ? t('chat.widgets.lastResult', 'View last result')
            : widget.kind === 'handoff'
              ? t('chat.widgets.previousContext', 'Open previous context')
              : t('chat.widgets.reviewArtifact', 'View review artifact')}
        </Button>
      ) : null}
      {widget.output ? (
        <>
          <Button
            size="sm"
            variant="outline"
            className="self-start"
            onClick={() => setOutput(!output)}
          >
            {output
              ? t('chat.widgets.hideOutput', 'Hide output')
              : t('chat.widgets.showOutput', 'Show output')}
          </Button>
          {output ? (
            <pre className="max-h-60 overflow-auto scrollbar-sleek whitespace-pre-wrap rounded-md border border-border bg-chat-code-surface p-2 font-mono text-chat-code">
              {widget.output}
            </pre>
          ) : null}
        </>
      ) : null}
      {message ? (
        <p role="status" className="text-xs text-muted-foreground">
          {message}
        </p>
      ) : null}
    </NativeChatWidgetShell>
  )
}
