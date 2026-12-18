import type { ProjectGroup } from '../../../../shared/project/groups/project-group-types'
import { folderWorkspaceRepoId } from '../../../../shared/folder-workspaces/folder-workspace-worktree'
import { useAppStore } from '@/store'
import { toast } from 'sonner'
import { activateRailProject } from '../sidebar/project-rail-activation'
import { isActiveCommandCenterProject } from './project-command-center-mode'
import { getRepoExecutionHostId } from '../../../../shared/execution-host/execution-host'
import type { Repo } from '../../../../shared/repository/repo-types'

export function openProjectCommandCenter(repo: Repo | ProjectGroup): void {
  const scope = {
    repoId: 'path' in repo ? repo.id : folderWorkspaceRepoId(repo.id),
    hostId: getRepoExecutionHostId(repo)
  }
  const state = useAppStore.getState()
  if (!isActiveCommandCenterProject(state, scope)) {
    const error = activateRailProject(repo, false, true)
    if (error) {
      toast.error(error)
      return
    }
    if (!isActiveCommandCenterProject(useAppStore.getState(), scope)) {
      return
    }
  }
  useAppStore.getState().openCommandCenter(scope)
}
