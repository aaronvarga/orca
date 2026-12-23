import { useAppStoreKey } from '@/store/use-app-store-keys'
import { getDefaultSettings } from '../../../../../../shared/orca-profiles/constants'
import { useAppStore } from '@/store'
import { defineFixture } from '../../../../component-fixtures/component-fixture'
import { SettingsGroup } from '../../section-layout/SettingsGroup'
import { AppearanceChatSection } from './AppearanceChatSection'

function ChatAppearance(): React.JSX.Element | null {
  const settings = useAppStoreKey('settings')
  return settings ? (
    <div className="settings-view-shell p-8">
      <SettingsGroup>
        <AppearanceChatSection
          settings={settings}
          updateSettings={(updates) =>
            useAppStore.setState({ settings: { ...settings, ...updates } })
          }
          fontSuggestions={[]}
          forceVisiblePrimary
        />
      </SettingsGroup>
    </div>
  ) : null
}
export const controls = defineFixture({ width: 800, render: () => <ChatAppearance /> })

export const borderOpacity = defineFixture({
  width: 800,
  store: {
    settings: {
      ...getDefaultSettings('/home/fixture'),
      nativeChatAppearance: { providerComposerBorder: true }
    }
  },
  render: () => <ChatAppearance />
})
