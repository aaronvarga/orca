import { useTranslate } from '@/i18n/use-translate'
import { desktopAttention, useAttention, change } from '@/lib/attention/state'
import { NotificationSettingToggle } from '@/components/settings/notifications/NotificationSettingToggle'
export function ProviderToggles({ disabled }: { disabled: boolean }) {
  const t = useTranslate()
  const muted = useAttention((s) => s.data.muted)
  return desktopAttention() ? (
    <>
      {(['GitHub', 'Azure DevOps'] as const).map((provider) => (
        <NotificationSettingToggle
          key={provider}
          label={provider}
          description={t('providerActivity.newActivityInAttention', 'New activity in Attention')}
          disabled={disabled}
          checked={!muted.includes(provider)}
          onToggle={() => change({ type: 'mute', provider, muted: !muted.includes(provider) })}
        />
      ))}
    </>
  ) : null
}
