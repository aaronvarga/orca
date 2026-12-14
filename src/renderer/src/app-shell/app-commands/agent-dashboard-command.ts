import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'
import type { AppState } from '@/store/types'
import { resolveAgentDashboardMode } from '@/components/dashboard/settings/agent-dashboard-open-mode'
import { showWorkspaceListThen } from '@/components/app-rail/app-rail-navigation'
import { useAppStore } from '@/store/index'

export function toggleAgentDashboardFromShortcut(
  state: Pick<AppState, 'activeView' | 'setAgentDashboardOpen'> & {
    settings: Pick<
      GlobalSettings,
      'experimentalAgentDashboardPopout' | 'experimentalAgentDashboardMode'
    > | null
  },
  openPopout: () => void
): void {
  if (
    state.activeView === 'settings' ||
    state.settings?.experimentalAgentDashboardPopout !== true
  ) {
    return
  }
  if (resolveAgentDashboardMode(state.settings) === 'popout') {
    openPopout()
    return
  }
  state.setAgentDashboardOpen(state.activeView !== 'agent-dashboard')
}
