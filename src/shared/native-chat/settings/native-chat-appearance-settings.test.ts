import { describe, expect, it } from 'vitest'
import {
  normalizeNativeChatAppearanceSettings,
  resetNativeChatAppearanceSettings,
  resolveNativeChatAppearanceSettings
} from './native-chat-appearance-settings'

describe('native chat appearance lineHeight persistence', () => {
  it('omits the default and clamps, rounds, and rejects invalid values', () => {
    expect(normalizeNativeChatAppearanceSettings({ lineHeight: 1.5 })).toBeUndefined()
    expect(normalizeNativeChatAppearanceSettings({ lineHeight: 1.504 })).toBeUndefined()
    expect(normalizeNativeChatAppearanceSettings({ lineHeight: Number.NaN })).toBeUndefined()
    expect(
      normalizeNativeChatAppearanceSettings({ lineHeight: Number.POSITIVE_INFINITY })
    ).toBeUndefined()
    expect(normalizeNativeChatAppearanceSettings({ lineHeight: '1.8' })).toBeUndefined()

    expect(normalizeNativeChatAppearanceSettings({ lineHeight: 0.5 })).toEqual({ lineHeight: 1.2 })
    expect(normalizeNativeChatAppearanceSettings({ lineHeight: 4 })).toEqual({ lineHeight: 2.2 })
    expect(normalizeNativeChatAppearanceSettings({ lineHeight: 1.666 })).toEqual({
      lineHeight: 1.67
    })
  })

  it('resolves defaults and resets lineHeight while keeping unknown future keys', () => {
    expect(resolveNativeChatAppearanceSettings(undefined).lineHeight).toBe(1.5)
    expect(resolveNativeChatAppearanceSettings({ lineHeight: 1.8 }).lineHeight).toBe(1.8)

    const withFutureKey = normalizeNativeChatAppearanceSettings({
      lineHeight: 1.8,
      fontSize: 15,
      futureSetting: 'keep'
    })
    expect(withFutureKey).toEqual({
      lineHeight: 1.8,
      fontSize: 15,
      futureSetting: 'keep'
    })
    expect(resetNativeChatAppearanceSettings(withFutureKey)).toEqual({
      futureSetting: 'keep'
    })
  })
})

it('round-trips provider appearance preferences and resets them without losing extension settings', () => {
  const saved = normalizeNativeChatAppearanceSettings({
    providerComposerBorder: true,
    providerComposerBorderOpacity: 45,
    providerTint: false,
    providerTintOpacity: 12,
    extensionSetting: 'keep'
  })
  expect(saved).toEqual({
    providerComposerBorder: true,
    providerComposerBorderOpacity: 45,
    providerTint: false,
    providerTintOpacity: 12,
    extensionSetting: 'keep'
  })
  expect(normalizeNativeChatAppearanceSettings(JSON.parse(JSON.stringify(saved)))).toEqual(saved)
  expect(resetNativeChatAppearanceSettings(saved)).toEqual({ extensionSetting: 'keep' })
  expect(
    resolveNativeChatAppearanceSettings({ providerTintOpacity: Number.NaN }).providerTintOpacity
  ).toBe(3)
  expect(
    resolveNativeChatAppearanceSettings({ providerTintOpacity: 100 }).providerTintOpacity
  ).toBe(20)
  expect(resolveNativeChatAppearanceSettings({ providerTintOpacity: -5 }).providerTintOpacity).toBe(
    0
  )
  expect(resolveNativeChatAppearanceSettings(undefined).providerTint).toBe(true)
  expect(resolveNativeChatAppearanceSettings(undefined).providerComposerBorder).toBe(false)
  expect(resolveNativeChatAppearanceSettings(undefined).providerComposerBorderOpacity).toBe(35)
  expect(
    resolveNativeChatAppearanceSettings({ providerComposerBorderOpacity: 150 })
      .providerComposerBorderOpacity
  ).toBe(100)
  expect(
    resolveNativeChatAppearanceSettings({ providerComposerBorderOpacity: -1 })
      .providerComposerBorderOpacity
  ).toBe(0)
})
