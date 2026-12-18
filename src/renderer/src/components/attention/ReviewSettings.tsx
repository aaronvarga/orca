import { useTranslate } from '@/i18n/use-translate'
import type { ReviewPolicy } from '../../../../shared/attention/model'
import { Button } from '../ui/button'
import { Switch } from '../ui/switch'
import { Input } from '../ui/input'

export function ReviewSettings({
  project,
  policy,
  initial,
  pending,
  onChange,
  onSave,
  onReset
}: {
  project: boolean
  policy: ReviewPolicy
  initial: ReviewPolicy
  pending: boolean
  onChange: (policy: ReviewPolicy) => void
  onSave: () => void
  onReset?: () => void
}) {
  const t = useTranslate()
  const toggles = [
    [
      'autoInitial',
      t('providerActivity.autoInitial', 'Automatically review new PR requests'),
      t(
        'providerActivity.autoInitialSetup',
        'Uses the Review action above. Turning this on also picks up eligible open requests.'
      )
    ],
    ['automatic', t('providerActivity.automatic', 'Automatically re-review PRs I reviewed')],
    ['waitForCi', t('providerActivity.waitCi', 'Wait for CI before starting')],
    [
      'resolved',
      t('providerActivity.requireResolved', 'Require all discussions resolved before approval')
    ],
    ['notify', t('providerActivity.notifyReady', 'Notify me when ready to approve')]
  ] as const
  const timings = [
    ['poll', t('providerActivity.pollMinutes', 'Check providers every (minutes)'), 1, 60],
    ['delay', t('providerActivity.delayMinutes', 'Wait after changes (minutes)'), 0, 120]
  ] as const
  const visibleToggles = toggles.filter(([key]) => project || key !== 'autoInitial')
  const changed =
    visibleToggles.filter(([key]) => (policy[key] ?? false) !== (initial[key] ?? false)).length +
    timings.filter(([key]) => !Object.is(policy[key], initial[key])).length
  const valid = timings.every(
    ([key, , min, max]) => Number.isInteger(policy[key]) && policy[key] >= min && policy[key] <= max
  )

  return (
    <fieldset
      disabled={pending}
      aria-label={t('providerActivity.reviewOptions', 'Automatic re-review and approval')}
      className="min-w-0 space-y-3"
    >
      <div className="grid gap-2 @min-[30rem]/attention:grid-cols-2">
        {visibleToggles.map(([key, label, help]) => (
          <div key={key} className="space-y-1 rounded-md border border-border bg-card p-2.5">
            <label className="flex items-center justify-between gap-2">
              <span>{label}</span>
              <Switch
                className="shrink-0"
                checked={policy[key] ?? false}
                onCheckedChange={(value) => onChange({ ...policy, [key]: value })}
              />
            </label>
            {help && <p className="text-xs text-muted-foreground">{help}</p>}
          </div>
        ))}
      </div>
      <div className="grid gap-2 @min-[30rem]/attention:grid-cols-2">
        {timings.map(([key, label, min, max]) => (
          <label className="grid gap-1 text-xs" key={key}>
            {label}
            <Input
              density="compact"
              type="number"
              min={min}
              max={max}
              value={Number.isFinite(policy[key]) ? policy[key] : ''}
              onChange={(event) => onChange({ ...policy, [key]: event.target.valueAsNumber })}
            />
          </label>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {t(
          'providerActivity.usage',
          'Re-reviews use your configured review agent and may consume credits. Only clicking Approve submits a vote.'
        )}
      </p>
      <div className="flex flex-wrap items-center gap-2 border-t pt-2">
        <Button
          variant="theme-accent"
          size="toolbar"
          disabled={!changed || !valid}
          onClick={onSave}
        >
          {t('providerActivity.saveReviewSettings', 'Save review settings')}
        </Button>
        {onReset && (
          <Button size="toolbar" variant="outline" onClick={onReset}>
            {t('providerActivity.useGlobalReview', 'Use global settings')}
          </Button>
        )}
        {changed > 0 && (
          <span className="ml-auto text-xs text-muted-foreground">
            {t('providerActivity.unsavedReviewChanges', '{{count}} unsaved change', {
              count: changed,
              defaultValue_other: '{{count}} unsaved changes'
            })}
          </span>
        )}
      </div>
    </fieldset>
  )
}
