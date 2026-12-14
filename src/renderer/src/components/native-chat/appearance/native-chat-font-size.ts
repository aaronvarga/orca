import {
  DEFAULT_NATIVE_CHAT_FONT_SIZE,
  normalizeNativeChatAppearanceSettings,
  resolveNativeChatAppearanceSettings,
  type NativeChatAppearanceSettings
} from '../../../../../shared/native-chat/settings/native-chat-appearance-settings'
import { keybindingMatchesAction } from '../../../../../shared/keybindings/matching'
import type { KeybindingInput, KeybindingOverrides } from '../../../../../shared/keybindings/types'

export function chatFontSizeForAction(
  appearance: NativeChatAppearanceSettings | undefined,
  action: Exclude<ChatFontSizeAction, null>
): NativeChatAppearanceSettings | undefined {
  if (appearance?.matchTerminalInterface) {
    return appearance
  }
  const { fontSize } = resolveNativeChatAppearanceSettings(appearance)
  return normalizeNativeChatAppearanceSettings({
    ...appearance,
    fontSize: action === 'reset' ? undefined : fontSize + (action === 'increase' ? 1 : -1)
  })
}

export type ChatFontSizeAction = 'increase' | 'decrease' | 'reset' | null

export function chatFontSizeActionForEvent(
  input: KeybindingInput,
  platform: NodeJS.Platform,
  keybindings?: KeybindingOverrides
): ChatFontSizeAction {
  if (keybindingMatchesAction('zoom.in', input, platform, keybindings, { context: 'app' })) {
    return 'increase'
  }
  if (keybindingMatchesAction('zoom.out', input, platform, keybindings, { context: 'app' })) {
    return 'decrease'
  }
  return keybindingMatchesAction('zoom.reset', input, platform, keybindings, { context: 'app' })
    ? 'reset'
    : null
}

/** Labels, icons and spacing keep their 14px size at the 13px default; elsewhere they stay in 12–20. */
export function nativeChatUiFontSize(fontSize: number): number {
  return fontSize === DEFAULT_NATIVE_CHAT_FONT_SIZE ? 14 : Math.max(12, Math.min(20, fontSize))
}
