import { useCallback } from 'react'
import { useAppStore } from '@/store'
import type { AgentSubjectReadIntent } from '@/attention/agent-subject-read-actions'
import { AgentKanbanBoard } from './board/AgentKanbanBoard'
import { revealDashboardAgent } from './navigation/reveal-dashboard-agent'
import type { DashboardRevealAgentArgs } from '../../../../shared/agent-status/presentation/dashboard-snapshot'
import { AgentDashboardSettingsMenu } from './settings/AgentDashboardSettingsMenu'
import { useLiveDashboardSnapshot } from './snapshot/useLiveDashboardSnapshot'
import { useAgentDashboardTelemetry } from './board/use-agent-dashboard-telemetry'

export default function AgentDashboardPage({
  headerTarget
}: {
  headerTarget?: HTMLElement | null
}) {
  const snapshot = useLiveDashboardSnapshot()
  useAgentDashboardTelemetry('in_window')
  const close = useAppStore((s) => s.closeAgentDashboard)
  const acknowledge = useCallback((paneKey: string, intent: AgentSubjectReadIntent) => {
    useAppStore.getState().acknowledgeAgents([paneKey], undefined, intent)
  }, [])
  const reveal = useCallback((args: DashboardRevealAgentArgs) => {
    const revealed = revealDashboardAgent(args)
    if (!revealed) {
      useAppStore.getState().closeAgentDashboard()
    }
  }, [])
  const popout = useCallback(() => {
    useAppStore.getState().closeAgentDashboard()
    void window.api.dashboard.openPopout?.()
  }, [])
  return (
    <div data-agent-dashboard-page="" className="flex min-h-0 min-w-0 flex-1 flex-col">
      <AgentKanbanBoard
        snapshot={snapshot}
        containerClassName="h-full w-full min-h-0 flex-1"
        fullWidth
        headerTarget={headerTarget}
        onAckAgent={acknowledge}
        onRevealAgent={reveal}
        onBrowserForeground={close}
        onClose={close}
        headerActions={<AgentDashboardSettingsMenu onSwitchToPopout={popout} />}
      />
    </div>
  )
}
