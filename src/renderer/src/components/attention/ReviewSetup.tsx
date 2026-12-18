import { useEffect, useRef, type ReactNode } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { structuredAgentLabel } from '@/lib/agent-session/launch/structured-agent-session-launch-label'
import type { Recipe, ReviewPolicy } from '../../../../shared/attention/model'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../ui/dialog'
import { Button } from '../ui/button'
import { SettingsSegmentedControl } from '../settings/form-controls/SettingsSegmentedControl'

export const sectionClass = 'min-w-0 rounded-[10px] border border-border bg-card'
export const headingClass = 'text-settings-detail font-semibold'

export function SettingBadge({ own }: { own?: boolean }) {
  const t = useTranslate()
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-2xs leading-none font-medium',
        own
          ? 'border-callout-note/35 bg-callout-note/14 text-callout-note'
          : 'border-dashed border-border bg-muted/30 text-muted-foreground'
      )}
    >
      {own
        ? t('providerActivity.overridden', 'Overridden')
        : t('providerActivity.inheritedPolicy', 'Inherited')}
    </span>
  )
}

export function InlineEditor({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const element = ref.current
    element?.scrollIntoView({ block: 'nearest' })
    element
      ?.querySelector<HTMLElement>(
        'input:not([type="hidden"]), textarea, [role="combobox"], [role="switch"]'
      )
      ?.focus({ preventScroll: true })
  }, [])
  return (
    <div ref={ref} className="mt-2 min-w-0 rounded-lg border border-border bg-background/50 p-3">
      {children}
    </div>
  )
}

function ReviewStep({ number, children }: { number: number; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[1.25rem_minmax(0,1fr)] items-start gap-2.5 px-3.5 py-2.5">
      <span
        aria-hidden="true"
        className="grid size-5 place-items-center rounded-full border bg-muted/40 text-2xs font-medium text-muted-foreground"
      >
        {number}
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export function startsSession(recipe: Recipe) {
  return (recipe.operation ?? 'Start session') === 'Start session'
}

export function SettingsScope({
  scope,
  pending,
  onChange
}: {
  scope: string
  pending: boolean
  onChange: (value: string) => void
}) {
  const t = useTranslate()
  const globalLabel = t('providerActivity.global', 'Global')
  const projectLabel = t('providerActivity.thisProject', 'This project')
  const selected = scope ? 'project' : 'global'
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground">
          {t('providerActivity.editingSettingsFor', 'Editing settings for')}
        </span>
        <SettingsSegmentedControl
          size="sm"
          ariaLabel={t('providerActivity.actionScope', 'Action scope')}
          value={selected}
          onChange={(value) => {
            if (value !== selected) {
              onChange(value)
            }
          }}
          options={[
            { value: 'project', label: projectLabel, disabled: pending },
            { value: 'global', label: globalLabel, disabled: pending }
          ]}
        />
      </div>
      {scope && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
          <span
            title={t('providerActivity.inherited', '· Inherited')}
            className="inline-flex items-center gap-1.5"
          >
            <SettingBadge /> {t('providerActivity.fromGlobal', 'from Global')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <SettingBadge own /> {t('providerActivity.forThisProject', 'for this project')}
          </span>
        </div>
      )}
    </div>
  )
}

export function ReviewSetup({
  scope,
  review,
  ownReview,
  policy,
  ownPolicy,
  pending,
  actionEditor,
  policyEditor,
  onEditReview,
  onEditPolicy
}: {
  scope: string
  review?: Recipe
  ownReview?: boolean
  policy: ReviewPolicy
  ownPolicy?: boolean
  pending: boolean
  actionEditor?: ReactNode
  policyEditor?: ReactNode
  onEditReview: (review: Recipe, trigger: HTMLElement) => void
  onEditPolicy: (trigger: HTMLElement) => void
}) {
  const t = useTranslate()
  const globalLabel = t('providerActivity.global', 'Global')
  const onOff = (enabled?: boolean) =>
    enabled ? t('providerActivity.policyOn', 'On') : t('providerActivity.policyOff', 'Off')
  return (
    <section className={sectionClass}>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 px-3.5 pt-3 pb-1">
        <h2 className={headingClass}>
          {t('providerActivity.prReviewSettings', 'PR review')}
          {!scope && ` · ${globalLabel}`}
        </h2>
        <p className="text-xs text-muted-foreground">
          {scope
            ? t(
                'providerActivity.prReviewSettingsHint',
                'Set up your review skill, then decide when it runs.'
              )
            : t(
                'providerActivity.prReviewGlobalHint',
                'Defaults for every project that doesn’t override them.'
              )}
        </p>
      </div>
      <div className="divide-y divide-border">
        {review && (
          <ReviewStep number={1}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3>{t('providerActivity.reviewAction', 'Review action')}</h3>
                  {scope && <SettingBadge own={ownReview} />}
                </div>
                <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 text-xs text-muted-foreground">
                  {startsSession(review) && (
                    <>
                      <span>{structuredAgentLabel(review.agent)} ·</span>
                      <code
                        className="max-w-full truncate rounded-sm bg-muted/60 px-1"
                        title={review.prompt}
                      >
                        {review.prompt}
                      </code>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span>
                    {review.reason === 'Review requested'
                      ? t(
                          'providerActivity.runsWhenReviewRequested',
                          'runs when review is requested'
                        )
                      : review.reason}
                  </span>
                  {review.disabled && <span>{t('providerActivity.off', '· Off')}</span>}
                </div>
              </div>
              <Button
                variant="outline"
                size="toolbar"
                aria-expanded={!!actionEditor}
                disabled={pending}
                onClick={(event) => onEditReview(review, event.currentTarget)}
              >
                {t('providerActivity.editAction', 'Edit action')}
              </Button>
            </div>
            {actionEditor}
          </ReviewStep>
        )}

        <ReviewStep number={2}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3>{t('providerActivity.automaticReview', 'Automatic review')}</h3>
                {scope && <SettingBadge own={ownPolicy} />}
              </div>
              <p className="text-xs text-muted-foreground">
                {scope && (
                  <>
                    {t('providerActivity.newRequestsSummary', 'New requests: {{value}}', {
                      value: onOff(policy.autoInitial)
                    })}{' '}
                    ·{' '}
                  </>
                )}
                {t('providerActivity.reReviewSummary', 'Re-review PRs I reviewed: {{value}}', {
                  value: onOff(policy.automatic)
                })}{' '}
                ·{' '}
                {t('providerActivity.waitCiSummary', 'Wait for CI: {{value}}', {
                  value: onOff(policy.waitForCi)
                })}
              </p>
            </div>
            <Button
              variant="outline"
              size="toolbar"
              disabled={pending}
              aria-expanded={!!policyEditor}
              onClick={(event) => onEditPolicy(event.currentTarget)}
            >
              {policyEditor ? (
                <>
                  {t('providerActivity.hidePolicy', 'Hide')} <ChevronDown />
                </>
              ) : (
                <>
                  {t('providerActivity.reviewPolicy', 'Review policy')} <ChevronRight />
                </>
              )}
            </Button>
          </div>
          {policyEditor}
        </ReviewStep>

        <ReviewStep number={3}>
          <h3>{t('providerActivity.approve', 'Approve')}</h3>
          <p className="text-xs text-muted-foreground">
            {t(
              'providerActivity.approvalAlwaysManual',
              'Always manual. Only clicking Approve on a PR submits a vote.'
            )}
          </p>
        </ReviewStep>
      </div>
    </section>
  )
}

export function DiscardSettingsDialog({
  open,
  onKeep,
  onDiscard
}: {
  open: boolean
  onKeep: () => void
  onDiscard: () => void
}) {
  const t = useTranslate()
  const keepEditing = useRef<HTMLButtonElement>(null)

  return (
    <Dialog
      open={open}
      onOpenChange={(open) => {
        if (!open) {
          onKeep()
        }
      }}
    >
      <DialogContent
        size="compact"
        showCloseButton={false}
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          keepEditing.current?.focus()
        }}
      >
        <DialogTitle size="compact">
          {t('providerActivity.discardReviewSettings', 'Discard unsaved review settings?')}
        </DialogTitle>
        <DialogDescription size="compact">
          {t('providerActivity.reviewSettingsUnsaved', 'Your edits haven’t been saved.')}
        </DialogDescription>
        <div className="flex flex-wrap justify-end gap-2">
          <Button ref={keepEditing} variant="outline" size="toolbar" onClick={() => onKeep()}>
            {t('providerActivity.keepEditingReviewSettings', 'Keep editing')}
          </Button>
          <Button
            variant="destructive-chip"
            size="toolbar"
            onClick={() => {
              onKeep()
              onDiscard()
            }}
          >
            {t('providerActivity.discardReviewChanges', 'Discard changes')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
