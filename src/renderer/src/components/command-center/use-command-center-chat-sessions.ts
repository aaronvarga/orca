import { appStoreActions } from '@/store/actions'
import { workspaceOwnerKeys } from '@/lib/workspace/ownership/worktree-runtime-owner-state'
import { useAppStoreFields } from '@/store/use-app-store-keys'
import { useMemo } from 'react'
import { useShallow } from '@/store/shallow'
import {
  selectWorktreesByRepo,
  selectFolderWorkspaces,
  selectDetectedWorktreesByRepo
} from '@/store/workspaces/catalog/workspace-record-fields'
import { commandCenterChatSessions } from './command-center-chat-sessions'

export function useCommandCenterChatSessions() {
  const catalog = useAppStoreFields(
    [
      ...workspaceOwnerKeys,
      'sshConnectionStates',
      'sshTargetLabels',
      'removedSshTargetLabels',
      'sshTargetsHydrated',
      'sshStateByEnvironment',
      'unifiedTabsByWorktree'
    ],
    useShallow((state) => ({
      repos: state.repos,
      projectGroups: state.projectGroups,
      settings: state.settings,
      sshConnectionStates: state.sshConnectionStates,
      sshTargetLabels: state.sshTargetLabels,
      removedSshTargetLabels: state.removedSshTargetLabels,
      sshTargetsHydrated: state.sshTargetsHydrated,
      sshStateByEnvironment: state.sshStateByEnvironment,
      runtimeEnvironments: state.runtimeEnvironments,
      runtimeEnvironmentCatalogHydrated: state.runtimeEnvironmentCatalogHydrated,
      removedRuntimeEnvironmentIds: state.removedRuntimeEnvironmentIds,
      restoredRuntimeHostIdByWorkspaceSessionKey: state.restoredRuntimeHostIdByWorkspaceSessionKey,
      activeWorktreeId: state.activeWorktreeId,
      activeWorkspaceExecutionHostId: state.activeWorkspaceExecutionHostId,
      // oxlint-disable-next-line app-store-performance/no-whole-hot-map-selector -- This cross-project view summarizes every session.
      unifiedTabsByWorktree: state.unifiedTabsByWorktree,
      getKnownWorktreeById: appStoreActions.getKnownWorktreeById,
      worktreesByRepo: selectWorktreesByRepo(state),
      folderWorkspaces: selectFolderWorkspaces(state),
      detectedWorktreesByRepo: selectDetectedWorktreesByRepo(state)
    }))
  )
  return useMemo(() => commandCenterChatSessions(catalog), [catalog])
}
