import { useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { policyFor, type Snapshot, type ReviewPolicy } from '../../../../shared/attention/model'
import { Button } from '../ui/button'
import { Switch } from '../ui/switch'
import { Input } from '../ui/input'
import { change } from './state'

export function ReviewSettings({ scope, data }: { scope: string; data: Snapshot }) {
  const t = useTranslate()
  const value = policyFor(data, scope)
  const [draft, setDraft] = useState<ReviewPolicy>()
  const policy = draft ?? value
  const toggles = [
    ['automatic', t('providerActivity.automatic', 'Automatically re-review PRs I reviewed')],
    ['waitForCi', t('providerActivity.waitCi', 'Wait for CI before starting')],
    [
      'resolved',
      t('providerActivity.requireResolved', 'Require all discussions resolved before approval')
    ],
    ['notify', t('providerActivity.notifyReady', 'Notify me when ready to approve')]
  ] as const
  return (
    <details className="rounded-md border p-2">
      <summary className="cursor-pointer font-medium">
        {t('providerActivity.reviewOptions', 'Automatic re-review and approval')} ·{' '}
        {scope && !data.policies?.some((p) => p.project === scope)
          ? t('providerActivity.inheritedPolicy', 'Inherited')
          : scope
            ? t('providerActivity.thisProject', 'This project')
            : t('providerActivity.global', 'Global')}
      </summary>
      <div className="mt-3 space-y-2">
        <p className="text-xs text-muted-foreground">
          {t(
            'providerActivity.usage',
            'Re-reviews use your configured review agent and may consume credits. Only clicking Approve submits a vote.'
          )}
        </p>
        {toggles.map(([key, label]) => (
          <label className="flex items-center justify-between gap-2" key={key}>
            {label}
            <Switch
              checked={policy[key]}
              onCheckedChange={(v) => setDraft({ ...policy, [key]: v })}
            />
          </label>
        ))}
        {(
          [
            ['poll', t('providerActivity.pollMinutes', 'Check providers every (minutes)'), 1, 60],
            ['delay', t('providerActivity.delayMinutes', 'Wait after changes (minutes)'), 0, 120]
          ] as const
        ).map(([key, label, min, max]) => (
          <label className="flex items-center justify-between gap-2" key={key}>
            {label}
            <Input
              className="w-20"
              type="number"
              min={min}
              max={max}
              value={Number.isFinite(policy[key]) ? policy[key] : ''}
              onChange={(ev) => setDraft({ ...policy, [key]: ev.target.valueAsNumber })}
            />
          </label>
        ))}
        <div className="flex gap-2">
          <Button
            size="sm"
            disabled={
              !draft ||
              !Number.isInteger(policy.poll) ||
              !Number.isInteger(policy.delay) ||
              policy.poll < 1 ||
              policy.poll > 60 ||
              policy.delay < 0 ||
              policy.delay > 120
            }
            onClick={() => {
              change({ type: 'policy', project: scope, policy })
              setDraft(undefined)
            }}
          >
            {t('providerActivity.saveReviewSettings', 'Save review settings')}
          </Button>
          {scope && data.policies?.some((p) => p.project === scope) && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                change({ type: 'policy', project: scope })
                setDraft(undefined)
              }}
            >
              {t('providerActivity.useGlobalReview', 'Use global settings')}
            </Button>
          )}
        </div>
      </div>
    </details>
  )
}
