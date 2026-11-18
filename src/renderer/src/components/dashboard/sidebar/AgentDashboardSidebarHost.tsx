import { useEffect } from 'react'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { AgentDashboardDrawer } from '@/components/dashboard/AgentDashboardDrawer'
import { appStoreActions } from '@/store/actions'

type AgentDashboardSidebarHostProps = {
  workspaceBoardOpen: boolean
  closeWorkspaceBoard: () => void
  leftSidebarStyle?: React.CSSProperties
  statusBarVisible: boolean
}

export default function AgentDashboardSidebarHost({
  workspaceBoardOpen,
  closeWorkspaceBoard,
  leftSidebarStyle,
  statusBarVisible
}: AgentDashboardSidebarHostProps): React.JSX.Element | null {
  const drawerOpen = useAppStoreKey('agentDashboardDrawerOpen')
  const setDrawerOpen = appStoreActions.setAgentDashboardDrawerOpen

  useEffect(() => {
    if (drawerOpen) {
      closeWorkspaceBoard()
    }
  }, [closeWorkspaceBoard, drawerOpen])
  useEffect(() => {
    if (workspaceBoardOpen) {
      setDrawerOpen(false)
    }
  }, [setDrawerOpen, workspaceBoardOpen])

  return (
    <AgentDashboardDrawer leftSidebarStyle={leftSidebarStyle} statusBarVisible={statusBarVisible} />
  )
}
