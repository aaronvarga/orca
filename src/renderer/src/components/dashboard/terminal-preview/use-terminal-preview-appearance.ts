import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import type { ITheme } from '@xterm/xterm'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { composeActiveTerminalTheme } from '@/components/terminal-pane/appearance/terminal-appearance'
import { useForcedColorsPalette } from '@/hooks/theme/use-forced-colors-palette'
import {
  terminalSettingsUnderForcedColors,
  resolveEffectiveTerminalAppearance
} from '@/lib/terminal/appearance/terminal-theme'

export function useTerminalPreviewAppearance(
  settings: GlobalSettings | null,
  systemPrefersDark: boolean
) {
  const forcedColors = useForcedColorsPalette()
  const {
    terminalTheme: composedTheme,
    terminalMode,
    terminalForcedColors
  } = useMemo(() => {
    if (!settings) {
      return { terminalTheme: null, terminalMode: 'dark' as const, terminalForcedColors: false }
    }
    const appearance = resolveEffectiveTerminalAppearance(settings, systemPrefersDark, forcedColors)
    const theme = composeActiveTerminalTheme(
      appearance.theme,
      terminalSettingsUnderForcedColors(settings, appearance)
    )
    return {
      terminalTheme: theme,
      terminalMode: appearance.mode,
      terminalForcedColors: appearance.forcedColors
    }
  }, [settings, systemPrefersDark, forcedColors])
  // Settings arrive as cloned snapshots; compare theme values before reconnecting.
  const retainTheme = useShallow((theme: ITheme | null) => theme)
  const terminalTheme = retainTheme(composedTheme)
  return { theme: terminalTheme, mode: terminalMode, forcedColors: terminalForcedColors }
}
