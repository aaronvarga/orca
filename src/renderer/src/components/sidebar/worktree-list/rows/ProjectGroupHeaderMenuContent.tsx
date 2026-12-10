import { FolderGroupDirectoryDialog } from '../../FolderGroupDirectoryDialog'
import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import React, { useState } from 'react'
import { Folder, Layers, RefreshCw, Palette, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { FolderGroupAppearanceDialog } from '../../FolderGroupAppearanceDialog'
import { DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { applyMultiRepoProjectUpgradeResult } from '@/lib/workspace/project-group-upgrade'
import { readIpcErrorDetail } from '@/runtime/errors/ipc-error'
import { useTranslate } from '@/i18n/use-translate'
import type { ProjectGroup } from '../../../../../../shared/project/groups/project-group-types'
import {
  LOCAL_EXECUTION_HOST_ID,
  type ExecutionHostId
} from '../../../../../../shared/execution-host/execution-host'
import { getFolderProjectGroupRefreshHandler } from './project-group-folder-refresh'
import { stopRepoHeaderMenuEvent } from './header-event-guards'

export function ProjectGroupHeaderMenuContent({
  groupId,
  hostId,
  label,
  projectGroup,
  onRefreshProjectGroup,
  onRename,
  onDelete,
  reason,
  children,
  onCloseAutoFocus
}: {
  reason?: string | null
  children?: React.ReactNode
  onCloseAutoFocus?: (event: Event) => void
  groupId: string
  hostId?: ExecutionHostId
  label: string
  projectGroup: ProjectGroup | null
  onRefreshProjectGroup?: (projectGroup: ProjectGroup) => void
  onRename: (groupId: string, currentName: string, hostId?: ExecutionHostId) => void
  onDelete: (groupId: string, groupName: string, hostId?: ExecutionHostId) => void
}): React.JSX.Element {
  const t = useTranslate()
  const [directoryOpen, setDirectoryOpen] = useState(false)
  const [appearanceOpen, setAppearanceOpen] = useState(false)
  const onRefresh = getFolderProjectGroupRefreshHandler(projectGroup, onRefreshProjectGroup)
  const canUpgradeToMultiRepo = Boolean(
    projectGroup &&
    projectGroup.createdFrom === 'folder-scan' &&
    projectGroup.parentPath &&
    !projectGroup.parentGroupId &&
    !projectGroup.connectionId &&
    (!hostId || hostId === LOCAL_EXECUTION_HOST_ID)
  )
  const handleUpgrade = (): void => {
    void window.api.projectGroups
      .upgradeToMultiRepoProject({ groupId })
      .then(async (result) => {
        if (result.upgraded) {
          await applyMultiRepoProjectUpgradeResult(result)
          if (result.sessionRekeyFailed) {
            toast.warning(
              t(
                'settings.projectGroup.upgradedToMultiRepoSessionRekeyWarning',
                'Upgraded "{{name}}" to a Multi-Repo Project, but existing chats could not be re-linked yet. Restart Orca to finish linking them.',
                { name: label }
              )
            )
          } else {
            toast.success(
              t(
                'settings.projectGroup.upgradedToMultiRepo',
                'Upgraded "{{name}}" to a Multi-Repo Project',
                { name: label }
              )
            )
          }
        }
      })
      .catch((error: unknown) => {
        toast.error(readIpcErrorDetail(error) ?? String(error))
      })
  }
  return (
    <>
      <DropdownMenuContent
        onCloseAutoFocus={onCloseAutoFocus}
        align="end"
        side="bottom"
        sideOffset={6}
        // Why: Radix portals keep React bubbling through the project header; block menu events from arming row drag/collapse.
        onPointerDown={stopRepoHeaderMenuEvent}
        onMouseDown={stopRepoHeaderMenuEvent}
        onPointerUp={stopRepoHeaderMenuEvent}
        onMouseUp={stopRepoHeaderMenuEvent}
        onClick={stopRepoHeaderMenuEvent}
        onKeyDown={stopRepoHeaderMenuEvent}
      >
        {canUpgradeToMultiRepo ? (
          <DropdownMenuItem onSelect={handleUpgrade}>
            <Layers className="size-3.5" />
            {t('settings.projectGroup.upgradeButton', 'Upgrade to Multi-Repo Project')}
          </DropdownMenuItem>
        ) : null}
        {reason ? (
          <div role="alert" className="max-w-64 px-2 py-1.5 text-xs text-muted-foreground">
            {reason}
          </div>
        ) : null}
        {children}
        {projectGroup ? (
          <DropdownMenuItem onSelect={() => setDirectoryOpen(true)}>
            <Folder className="size-4" />
            {t('sidebar.folderGroupChangeRoot', 'Change root folder')}
          </DropdownMenuItem>
        ) : null}
        {projectGroup ? (
          <DropdownMenuItem onSelect={() => setAppearanceOpen(true)}>
            <Palette className="size-4" />
            {t('sidebar.folderGroupAppearance', 'Group icon and color')}
          </DropdownMenuItem>
        ) : null}
        {onRefresh ? (
          <DropdownMenuItem onSelect={onRefresh}>
            <RefreshCw className="size-3.5" />
            {t('auto.components.sidebar.WorktreeList.refreshProjectGroup', 'Refresh projects')}
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem onSelect={() => onRename(groupId, label, hostId)}>
          <Pencil className="size-4" />
          {t('auto.components.sidebar.WorktreeList.4d7b73658c', 'Rename group')}
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={() => onDelete(groupId, label, hostId)}>
          <Trash2 className="size-4" />
          {t('auto.components.sidebar.WorktreeList.902115cdbe', 'Delete group')}
        </DropdownMenuItem>
      </DropdownMenuContent>
      {directoryOpen && projectGroup ? (
        <FolderGroupDirectoryDialog
          group={projectGroup}
          hostId={getRepoExecutionHostId(projectGroup)}
          onClose={() => setDirectoryOpen(false)}
        />
      ) : null}
      {appearanceOpen && projectGroup ? (
        <FolderGroupAppearanceDialog
          group={projectGroup}
          onClose={() => setAppearanceOpen(false)}
        />
      ) : null}
    </>
  )
}
