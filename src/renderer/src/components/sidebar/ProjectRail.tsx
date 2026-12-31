import { useAppStoreFields, useAppStoreKey } from '@/store/use-app-store-keys'
import { hasMacTrafficLights } from '@/app-shell/chrome/app-window-chrome'
import { selectAppRailWidth } from '../app-rail/app-rail-layout'
import { appStoreActions } from '@/store/actions'
import { commandCenterFilterOptions } from '../command-center/command-center-filter-options'
import { commandCenterTerminalProject } from '../command-center/command-center-terminal-project'
import { CommandCenterRailButton } from './CommandCenterRailButton'
import { SettingsUpdateIcon, useSettingsUpdateAction } from './SettingsUpdateIcon'
import {
  selectWorktreesByRepo,
  selectFolderWorkspaces,
  selectDetectedWorktreesByRepo
} from '@/store/workspaces/catalog/workspace-record-fields'
import { ProjectVisibilityMenu } from './ProjectVisibilityMenu'
import { Fragment, useMemo } from 'react'
import { ProjectRailButton, RailButton } from './ProjectRailButton'
import { FolderGroupRailButton } from './FolderGroupRailButton'
import {
  getProjectRailStatus,
  type ProjectRailSession
} from '@/lib/terminal-inventory/project-rail-status'
import { useCommandCenterChatSessions } from '../command-center/use-command-center-chat-sessions'
import { useShallow } from '@/store/shallow'
import { folderWorkspaceRepoId } from '#shared/folder-workspaces/folder-workspace-worktree'
import { Activity, FolderPlus, MoreHorizontal, Search, HardDrive } from 'lucide-react'
import { useRepoMap } from '@/store/repos/use-repository-catalog'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useTranslate } from '@/i18n/use-translate'
import { useTerminalInventory } from '@/lib/terminal-inventory/use-terminal-inventory'
import { getRepoExecutionHostId } from '#shared/execution-host/execution-host'
import { getRepoOwnerWorktreeVisibilityDefaults } from '@/store/slices/worktrees/listing/worktree-visibility-defaults-by-host'
import { useProjectRailRows } from './use-project-rail-rows'
import { PROJECT_RAIL_WIDTH } from '@/app-shell/chrome/sidebar-geometry'
import type { RepoHeaderProjectActions } from './worktree-list/rows/repo-header-project-actions'
import { openHeaderCreateComposer } from '@/lib/workspace/creation/header-create-workspace-target'
import { useProjectGroupDialogs } from './worktree-list/rows/use-project-group-dialogs'
import { SidebarWorktreeListDialogs } from './worktree-list/rows/ProjectGroupDialogs'
import { AddProjectMenu } from './project-admission/menu/AddProjectMenu'

export default function ProjectRail({ reserveTitlebar = false }: { reserveTitlebar?: boolean }) {
  const t = useTranslate()
  const settingsUpdate = useSettingsUpdateAction()
  const rows = useProjectRailRows()
  const separators = useAppStoreKey('projectRailSeparators') ?? []
  const activeView = useAppStoreKey('activeView')
  const fullScreen = useAppStoreKey('isFullScreen')
  const appRailWidth = useAppStoreFields(
    ['settings', 'appRailPreview', 'appRailIntroStage'],
    selectAppRailWidth
  )
  const frameInset = hasMacTrafficLights && !fullScreen && appRailWidth === 0 ? 1 : 0
  const { sessions } = useTerminalInventory()
  const statusState = useAppStoreFields(
    [
      'unreadAgentCompletionPanes',
      'terminalLayoutsByTabId',
      'agentStatusByPaneKey',
      'agentStatusEpoch',
      'unifiedTabsByWorktree',
      'worktreesByRepo',
      'detectedWorktreesByRepo',
      'folderWorkspaces'
    ],
    useShallow((s) => ({
      unreadAgentCompletionPanes: s.unreadAgentCompletionPanes,
      // oxlint-disable-next-line app-store-performance/no-whole-hot-map-selector -- This cross-project view summarizes every session.
      terminalLayoutsByTabId: s.terminalLayoutsByTabId,
      // oxlint-disable-next-line app-store-performance/no-whole-hot-map-selector -- This cross-project view summarizes every session.
      agentStatusByPaneKey: s.agentStatusByPaneKey,
      agentStatusEpoch: s.agentStatusEpoch,
      // oxlint-disable-next-line app-store-performance/no-whole-hot-map-selector -- This cross-project view summarizes every session.
      unifiedTabsByWorktree: s.unifiedTabsByWorktree,
      worktreesByRepo: selectWorktreesByRepo(s),
      detectedWorktreesByRepo: selectDetectedWorktreesByRepo(s),
      folderWorkspaces: selectFolderWorkspaces(s)
    }))
  )
  const repos = useAppStoreKey('repos')
  const registry = useAppStoreKey('runtimeEnvironments')
  const projectGroups = useAppStoreKey('projectGroups')
  const settings = useAppStoreKey('settings')
  const defaults = useAppStoreKey('worktreeVisibilityDefaultsByHost')
  const repoMap = useRepoMap()
  const dialogs = useProjectGroupDialogs({ repos, repoMap, projectGroups })
  const state = appStoreActions
  const chats = useCommandCenterChatSessions()
  const allSessions: ProjectRailSession[] = [...sessions, ...chats]
  const { projects, hosts } = useMemo(() => {
    const menuSessions = [
      ...sessions.map((session) => ({
        ...session,
        ...commandCenterTerminalProject(session, repos, projectGroups, registry)
      })),
      ...chats
    ]
    return commandCenterFilterOptions(menuSessions, t('commandCenter.project', 'Project'))
  }, [sessions, chats, repos, projectGroups, registry, t])

  const actions: RepoHeaderProjectActions = {
    getWorktreeVisibilityDefaults: (repo) =>
      getRepoOwnerWorktreeVisibilityDefaults(repo, settings, defaults),
    onOpenRepoSettings: (repo, sectionId) => {
      state.openSettingsTarget({
        pane: 'repo',
        repoId: repo.id,
        ...(sectionId ? { sectionId } : {})
      })
      state.openSettingsPage()
    },
    onOpenWorktreeVisibility: (repo) =>
      state.openModal('worktree-visibility', {
        repoId: repo.id,
        hostId: getRepoExecutionHostId(repo)
      }),
    onCreateGroupFromRepo: dialogs.handleCreateGroupFromRepo,
    onMoveProjectToGroup: dialogs.handleMoveProjectToGroup,
    onRemoveProjectFromGroup: dialogs.handleRemoveProjectFromGroup,
    onRemoveProject: (repo) =>
      state.openModal('confirm-remove-folder', {
        repoId: repo.id,
        displayName: repo.displayName,
        hostId: getRepoExecutionHostId(repo)
      }),
    onCreateForRepo: openHeaderCreateComposer
  }
  return (
    <>
      <nav
        aria-label={t('commandCenter.projects', 'Projects')}
        className="flex min-h-0 shrink-0 flex-col items-center gap-1 bg-worktree-sidebar text-sidebar-foreground"
        // The native macOS frame covers the first pixel only when this rail touches the window edge.
        style={{
          width: PROJECT_RAIL_WIDTH,
          paddingTop: reserveTitlebar ? 36 : 0,
          paddingLeft: frameInset ? 'calc(1px / var(--ui-zoom-factor, 1))' : 0
        }}
      >
        <CommandCenterRailButton projects={projects} hosts={hosts} />
        {settings?.experimentalAgentDashboardPopout === true ? (
          <CommandCenterRailButton page="agent-dashboard" />
        ) : null}
        <div className="scrollbar-sleek min-h-0 w-full flex-1 overflow-x-hidden overflow-y-auto py-1">
          <div className="flex w-full flex-col items-center gap-1">
            {rows.map((row) => {
              const ownerId = getRepoExecutionHostId(
                row.kind === 'repo' ? row.repo : row.projectGroup
              )
              const repoId =
                row.kind === 'repo' ? row.repo.id : folderWorkspaceRepoId(row.projectGroup.id)
              const projectSessions = allSessions.filter(
                (session) =>
                  session.available &&
                  (session.kind === 'chat' ? session.ownerId : session.projectOwnerId) ===
                    ownerId &&
                  session.repoId === repoId
              )
              const status = getProjectRailStatus(projectSessions, statusState)
              return (
                <Fragment key={row.key}>
                  {separators.includes(row.key) ? (
                    <div
                      role="separator"
                      aria-orientation="horizontal"
                      className="my-1 w-8 border-t border-sidebar-border"
                    />
                  ) : null}
                  {row.kind === 'repo' ? (
                    <ProjectRailButton repo={row.repo} actions={actions} status={status} />
                  ) : (
                    <FolderGroupRailButton
                      projectGroup={row.projectGroup}
                      dialogs={dialogs}
                      status={status}
                    />
                  )}
                </Fragment>
              )
            })}
          </div>
        </div>
        <div className="flex flex-col items-center gap-1 border-t border-sidebar-border py-2">
          <RailButton
            label={t('commandCenter.search', 'Search')}
            onClick={() => state.openModal('worktree-palette')}
          >
            <Search className="size-4" />
          </RailButton>
          <ProjectVisibilityMenu />
          <AddProjectMenu
            side="right"
            onOpenEntryRequest={(entryRequest) => state.openModal('add-repo', { entryRequest })}
          >
            <Button
              variant="ghost"
              size="icon-sm"
              className="shrink-0"
              aria-label={t('commandCenter.addProject', 'Add project')}
            >
              <FolderPlus className="size-4" />
            </Button>
          </AddProjectMenu>
          <RailButton
            label={settingsUpdate.label}
            active={activeView === 'settings'}
            onClick={settingsUpdate.open}
          >
            <SettingsUpdateIcon available={settingsUpdate.available} />
          </RailButton>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="shrink-0"
                aria-label={t('commandCenter.more', 'More navigation')}
              >
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="right">
              <DropdownMenuItem onSelect={state.openActivityPage}>
                <Activity className="size-4" />
                {t('commandCenter.activity', 'Activity')}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={state.openSpacePage}>
                <HardDrive className="size-4" />
                {t('commandCenter.space', 'Space')}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={state.openAutomationsPage}>
                {t('commandCenter.automations', 'Automations')}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={state.openSkillsPage}>
                {t('commandCenter.skills', 'Skills')}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={state.openMobilePage}>
                {t('commandCenter.mobile', 'Mobile')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </nav>
      <SidebarWorktreeListDialogs
        dialogs={dialogs}
        repos={repos}
        suppressExternalWorktreeInboxRepoKey={null}
        setSuppressExternalWorktreeInboxRepoKey={() => {}}
        newExternalWorktreeInboxActionState={new Map()}
        onConfirmSuppressExternalWorktreeInbox={() => {}}
        onOpenWorktreeVisibility={actions.onOpenWorktreeVisibility}
      />
    </>
  )
}
