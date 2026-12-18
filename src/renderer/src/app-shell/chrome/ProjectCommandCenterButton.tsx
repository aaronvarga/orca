import { LayoutGrid } from 'lucide-react'
import { openProjectCommandCenter } from '@/components/command-center/command-center-navigation'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { selectProjectCommandCenterActive } from '@/components/command-center/project-command-center-mode'
import { useAppStoreFields, useAppStoreKey } from '@/store/use-app-store-keys'
import { useRepoById } from '@/store/repos/use-repository-catalog'
import { useActiveWorktree } from '@/store/workspaces/selection/use-selected-worktree'
import {
  getRepoExecutionHostId,
  LOCAL_EXECUTION_HOST_ID
} from '../../../../shared/execution-host/execution-host'
import { projectGroupIdFromRepoId } from '../../../../shared/folder-workspaces/folder-workspace-worktree'

export function ProjectCommandCenterButton() {
  const t = useTranslate()
  const open = useAppStoreFields(
    [
      'activeView',
      'activeRepoId',
      'activeWorktreeId',
      'activeWorkspaceExecutionHostId',
      'commandCenterProject'
    ],
    selectProjectCommandCenterActive
  )
  const worktree = useActiveWorktree()
  const activeRepoId = useAppStoreKey('activeRepoId')
  const activeHost = useAppStoreKey('activeWorkspaceExecutionHostId')
  const groups = useAppStoreKey('projectGroups')
  const repoId = worktree?.repoId ?? activeRepoId
  const repo = useRepoById(repoId)
  const hostId = worktree?.hostId ?? activeHost ?? LOCAL_EXECUTION_HOST_ID
  const groupId = projectGroupIdFromRepoId(repoId)
  const project = groupId
    ? groups.find((group) => group.id === groupId && getRepoExecutionHostId(group) === hostId)
    : repo
  if (!project) {
    return null
  }
  const label = open
    ? t('commandCenter.closeProject', 'Close Project Command Center')
    : t('commandCenter.openProject', 'Open Project Command Center')
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="sidebar-toggle"
          aria-label={label}
          aria-pressed={open}
          onClick={() =>
            open ? useAppStore.getState().closeCommandCenter() : openProjectCommandCenter(project)
          }
        >
          <LayoutGrid size={14} />
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={6}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}
