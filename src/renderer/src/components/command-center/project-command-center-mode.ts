import type { AppState } from '@/store/types'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../shared/execution-host/execution-host'
import type { CommandCenterProjectScope } from '../../../../shared/ui-chrome/command-center-presentation'

type ActiveProject = Pick<
  AppState,
  'activeRepoId' | 'activeWorktreeId' | 'activeWorkspaceExecutionHostId'
>

export function isActiveCommandCenterProject(
  state: ActiveProject,
  project: CommandCenterProjectScope
): boolean {
  return (
    state.activeWorktreeId !== null &&
    state.activeRepoId === project.repoId &&
    (state.activeWorkspaceExecutionHostId ?? LOCAL_EXECUTION_HOST_ID) === project.hostId
  )
}

export function selectProjectCommandCenterActive(
  state: ActiveProject & Pick<AppState, 'activeView' | 'commandCenterProject'>
): boolean {
  return (
    state.activeView === 'terminal' &&
    state.commandCenterProject !== null &&
    isActiveCommandCenterProject(state, state.commandCenterProject)
  )
}
