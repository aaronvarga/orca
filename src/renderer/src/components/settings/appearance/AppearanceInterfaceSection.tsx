import type React from 'react'

import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { SearchableSetting } from '../section-layout/SearchableSetting'
import { AppFontFamilyControl } from './fonts/AppFontFamilyControl'
import { NumberField, SettingsRow, SettingsSwitchRow } from '../form-controls/SettingsFormControls'
import {
  DEFAULT_UNFOCUSED_PANE_DIM,
  resolveUnfocusedPaneDim
} from '../../../../../shared/settings/unfocused-pane-dim'
import {
  APPEARANCE_EDITOR_THEME_SETTING_ID,
  getCodeEditorThemeEntries,
  getThemeEntries,
  getTitlebarEntries,
  getTypographyEntries,
  getUnfocusedPaneDimEntry,
  getZoomEntries
} from './appearance-search'
import { getMenuBarIconEntries, getSystemTrayEntries } from './appearance-system-presence-search'
import { SHOW_UI_LANGUAGE_SETTING } from '@/i18n/supported-languages'
import { useTranslate } from '@/i18n/use-translate'
import { AppearanceThemeControl } from './themes/AppearanceThemeControl'
import { AppearanceInterfaceAdvancedSettings } from './AppearanceInterfaceAdvancedSettings'
import { AppearanceLanguageSetting } from './AppearanceLanguageSetting'
import { AppearanceThemeSlotSettings } from './AppearanceThemeSlotSettings'
import { AppearanceZoomSetting } from './AppearanceZoomSetting'
import { PluginIconThemeSetting } from './PluginIconThemeSetting'

type AppearanceInterfaceSectionProps = {
  settings: GlobalSettings
  updateSettings: (updates: Partial<GlobalSettings>) => void
  applyTheme: (theme: 'system' | 'dark' | 'light') => void
  fontSuggestions: string[]
  isDesktopMac: boolean
  supportsSystemTray: boolean
  onRequestFontSuggestions?: () => void
  forceVisiblePrimary?: boolean
}

export function AppearanceInterfaceSection({
  settings,
  updateSettings,
  applyTheme,
  fontSuggestions,
  isDesktopMac,
  supportsSystemTray,
  onRequestFontSuggestions,
  forceVisiblePrimary = false
}: AppearanceInterfaceSectionProps): React.JSX.Element {
  const t = useTranslate()
  const themeEntry = getThemeEntries()[0]
  const themeLabel = t('auto.components.settings.AppearancePane.932ff1fbff', 'Theme')
  const typographyEntry = getTypographyEntries()[0]
  const zoomEntry = getZoomEntries()[0]
  const paneDim = getUnfocusedPaneDimEntry()
  const reduceVisualEffectsEntry = getReduceVisualEffectsEntries()[0]
  const advancedEntries = [
    ...getTitlebarEntries(),
    ...getReduceVisualEffectsEntries(),
    ...getSystemTrayEntries({ showSystemTray: supportsSystemTray }),
    ...getMenuBarIconEntries({ showMenuBarIcon: isDesktopMac })
  ]
  const showAdvanced = !isSearching || matchesSettingsSearch(searchQuery, advancedEntries)

  return (
    <>
      <SearchableSetting
        title={themeLabel}
        description={themeEntry?.description}
        keywords={themeEntry?.keywords}
        forceVisible={forceVisiblePrimary}
      >
        <SettingsRow
          label={themeLabel}
          control={
            <AppearanceThemeControl
              label={themeLabel}
              settings={settings}
              updateSettings={updateSettings}
              applyTheme={applyTheme}
            />
          }
        />
      </SearchableSetting>

      <AppearanceThemeSlotSettings
        settings={settings}
        updateSettings={updateSettings}
        forceVisible={forceVisiblePrimary}
      />

      <PluginIconThemeSetting
        pluginIconTheme={settings.pluginIconTheme}
        updateSettings={updateSettings}
        forceVisible={forceVisiblePrimary}
      />

      {SHOW_UI_LANGUAGE_SETTING ? (
        <AppearanceLanguageSetting
          uiLanguage={settings.uiLanguage}
          forceVisible={forceVisiblePrimary}
        />
      ) : null}

      <AppearanceZoomSetting forceVisible={forceVisiblePrimary} />

      <SearchableSetting
        title={t('auto.components.settings.AppearancePane.657a7230a2', 'Interface font')}
        description={typographyEntry?.description}
        keywords={typographyEntry?.keywords}
        forceVisible={forceVisiblePrimary}
      >
        <SettingsRow
          label={t('auto.components.settings.AppearancePane.657a7230a2', 'Interface font')}
          control={
            <AppFontFamilyControl
              value={settings.appFontFamily}
              suggestions={fontSuggestions}
              updateSettings={updateSettings}
              onRequestSuggestions={onRequestFontSuggestions}
            />
          }
        />
      </SearchableSetting>

      <SearchableSetting
        title={paneDim.title}
        description={paneDim.description}
        forceVisible={forceVisiblePrimary}
      >
        <NumberField
          label={paneDim.title}
          description={paneDim.description}
          value={resolveUnfocusedPaneDim(settings.unfocusedPaneDim)}
          defaultValue={DEFAULT_UNFOCUSED_PANE_DIM}
          min={0}
          max={100}
          integer
          suffix="%"
          onChange={(unfocusedPaneDim) => updateSettings({ unfocusedPaneDim })}
        />
      </SearchableSetting>

      {showAdvanced ? (
        <SettingsGroupDisclosure>
          <SearchableSetting
            title={t('auto.components.settings.AppearancePane.8063dd3b6b', 'App name in title bar')}
            description={titlebarEntry?.description}
            keywords={titlebarEntry?.keywords}
          >
            <SettingsSwitchRow
              label={t(
                'auto.components.settings.AppearancePane.8063dd3b6b',
                'App name in title bar'
              )}
              checked={settings.showTitlebarAppName}
              onChange={() =>
                updateSettings({ showTitlebarAppName: !settings.showTitlebarAppName })
              }
            />
          </SearchableSetting>

          <ReduceVisualEffectsSetting
            entry={reduceVisualEffectsEntry}
            enabled={settings.reduceVisualEffects === true}
            updateSettings={updateSettings}
          />

          {supportsSystemTray ? (
            <SearchableSetting
              title={t(
                'auto.components.settings.AppearancePane.95a5581f66',
                'Minimize to tray on close'
              )}
              description={systemTrayEntry?.description}
              keywords={systemTrayEntry?.keywords}
            >
              <SettingsSwitchRow
                label={t(
                  'auto.components.settings.AppearancePane.95a5581f66',
                  'Minimize to tray on close'
                )}
                // Explain the non-obvious platform restriction and keep-running consequence.
                description={t(
                  'auto.components.settings.AppearancePane.b707773a0d',
                  'Close the window to keep Orca running in the tray. On Linux without a detected tray, Orca minimizes.'
                )}
                checked={settings.minimizeToTrayOnClose === true}
                onChange={() =>
                  updateSettings({ minimizeToTrayOnClose: !settings.minimizeToTrayOnClose })
                }
              />
            </SearchableSetting>
          ) : null}

          {isDesktopMac ? (
            <SearchableSetting
              title={t('settings.appearance.menuBarIcon.026624e2ec', 'Show menu bar icon')}
              description={menuBarIconEntry?.description}
              keywords={menuBarIconEntry?.keywords}
            >
              <SettingsSwitchRow
                label={t('settings.appearance.menuBarIcon.026624e2ec', 'Show menu bar icon')}
                // Hiding the status item preserves Dock activation and close-keeps-running behavior.
                description={t(
                  'settings.appearance.menuBarIcon.description',
                  'Access Orca and check activity from the macOS menu bar.'
                )}
                checked={settings.showMenuBarIcon !== false}
                onChange={() =>
                  updateSettings({ showMenuBarIcon: settings.showMenuBarIcon === false })
                }
              />
            </SearchableSetting>
          ) : null}
        </SettingsGroupDisclosure>
      ) : null}
    </>
  )
}
