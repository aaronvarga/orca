import { useAppStoreKey } from '@/store/use-app-store-keys'
import { PromptBar } from '../beautiful-ui/PromptBar'
import { getDefaultSettings } from '../../../../../shared/orca-profiles/constants'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import {
  nativeChatAppearanceStyle,
  NATIVE_CHAT_APPEARANCE_ROOT_CLASS
} from './native-chat-appearance-style'

function ProviderTints(): React.JSX.Element {
  const settings = useAppStoreKey('settings')
  return (
    <div className="grid grid-cols-3 gap-px bg-border">
      {['claude', 'codex', 'other'].map((agent) => (
        <div
          key={agent}
          data-native-chat-provider={agent}
          data-native-chat-root="true"
          className={`${NATIVE_CHAT_APPEARANCE_ROOT_CLASS} flex h-72 flex-col justify-between p-4`}
          style={nativeChatAppearanceStyle(settings)}
        >
          <div className="space-y-3 text-sm text-chat-foreground">
            <strong className="capitalize">{agent}</strong>
            <p>The chat background carries a subtle provider tint.</p>
            <p className="text-xs text-chat-foreground-faint">
              Text and cards retain their normal contrast.
            </p>
          </div>
          <PromptBar expanded={false} launch={false}>
            <p className="p-3 text-sm text-card-foreground">Ask anything…</p>
          </PromptBar>
        </div>
      ))}
    </div>
  )
}
export const subtle = defineFixture({ width: 960, render: () => <ProviderTints /> })
export const stronger = defineFixture({
  width: 960,
  store: {
    settings: {
      ...getDefaultSettings('/home/fixture'),
      nativeChatAppearance: { providerTintOpacity: 12 }
    }
  },
  render: () => <ProviderTints />
})
export const disabled = defineFixture({
  width: 960,
  store: {
    settings: {
      ...getDefaultSettings('/home/fixture'),
      nativeChatAppearance: { providerTint: false }
    }
  },
  render: () => <ProviderTints />
})

export const composerBorder = defineFixture({
  width: 960,
  store: {
    settings: {
      ...getDefaultSettings('/home/fixture'),
      nativeChatAppearance: { providerComposerBorder: true }
    }
  },
  render: () => <ProviderTints />
})
export const composerBorderOnly = defineFixture({
  width: 960,
  store: {
    settings: {
      ...getDefaultSettings('/home/fixture'),
      nativeChatAppearance: { providerComposerBorder: true, providerTint: false }
    }
  },
  render: () => <ProviderTints />
})

export const fullBorderOpacity = defineFixture({
  width: 960,
  store: {
    settings: {
      ...getDefaultSettings('/home/fixture'),
      nativeChatAppearance: { providerComposerBorder: true, providerComposerBorderOpacity: 100 }
    }
  },
  render: () => <ProviderTints />
})
