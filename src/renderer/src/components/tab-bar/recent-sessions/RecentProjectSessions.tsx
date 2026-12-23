import { useMemo, type ReactNode } from 'react'
import { useAppStoreFields } from '@/store/use-app-store-keys'
import { useShallow } from '@/store/shallow'
import {
  selectFolderWorkspaces,
  selectWorktreesByRepo
} from '@/store/workspaces/catalog/workspace-record-fields'
import { useAllWorktrees } from '@/store/slices/worktrees/listing/use-worktree-catalog'
import { useProjectHostSetupProjection } from '@/store/projects/use-project-host-setup-projection'
import { useAiVaultPanelWorkspace } from '../../right-sidebar/ai-vault/scope/use-ai-vault-panel-workspace'
import { deriveAiVaultScopeSessionPaths } from '../../../../../shared/ai-vault/scanning/ai-vault-scope-paths'
import { getAiVaultResumeWorkspaceExecutionHostId } from '@/lib/agent-session/resume/history/ai-vault-resume-target'
import { resolveAiVaultHostScopeDefaults } from '../../right-sidebar/ai-vault/scope/ai-vault-host-scope'
import { useAiVaultSessionRefresh } from '../../right-sidebar/ai-vault/scanning/ai-vault-session-refresh'
import { buildAiVaultProjectContext } from '../../right-sidebar/ai-vault/scope/ai-vault-session-projects'
import { useAiVaultOriginalPaneActions } from '../../right-sidebar/ai-vault/session-actions/ai-vault-original-pane-actions'
import { useAiVaultPanelSessionResume } from '../../right-sidebar/ai-vault/session-actions/use-ai-vault-panel-session-resume'
import { useAiVaultSessionLaunchActions } from '../../right-sidebar/ai-vault/session-actions/ai-vault-session-launch-actions'
import { useAiVaultResumeCatalogs } from '../../right-sidebar/ai-vault/session-actions/use-ai-vault-resume-catalogs'
import { activateAiVaultStructuredSession } from '@/lib/agent-session/open/activate-ai-vault-structured-session'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { SessionTime } from '../../right-sidebar/ai-vault/session-list/ai-vault-session-time'
import { useAiVaultSessionDisplayTitle } from '../../right-sidebar/ai-vault/session-list/use-ai-vault-session-display-title'
import { useTranslate } from '@/i18n/use-translate'
import {
  AI_VAULT_AGENTS,
  type AiVaultSession
} from '../../../../../shared/ai-vault/contracts/ai-vault-types'
import { filterAiVaultSessions } from '../../../../../shared/ai-vault/session-display/ai-vault-session-filters'

export function RecentProjectSessions({
  worktreeId,
  renderRow
}: {
  worktreeId: string
  renderRow: (row: {
    id: string
    disabled: boolean
    open: () => void
    content: ReactNode
  }) => ReactNode
}) {
  const t = useTranslate()
  const { worktree, repo } = useAiVaultPanelWorkspace({ worktreeId })
  const allWorktrees = useAllWorktrees()
  const projection = useProjectHostSetupProjection()
  const targetState = useAppStoreFields(
    ['projects', 'settings', 'folderWorkspaces', 'projectGroups', 'repos', 'worktreesByRepo'],
    useShallow((state) => ({
      projects: state.projects,
      settings: state.settings,
      folderWorkspaces: selectFolderWorkspaces(state),
      projectGroups: state.projectGroups,
      repos: state.repos,
      worktreesByRepo: selectWorktreesByRepo(state)
    }))
  )
  const activeProjectKey = buildAiVaultProjectContext({
    repos: targetState.repos,
    worktrees: allWorktrees,
    projectHostSetupProjection: projection,
    activeRepo: repo,
    activeWorktree: worktree,
    sessions: []
  }).activeProjectKey
  const scopePaths = useMemo(
    () =>
      deriveAiVaultScopeSessionPaths(worktree, allWorktrees, {
        scope: 'project',
        activeProjectKey,
        projectHostSetupProjection: projection
      }),
    [worktree, allWorktrees, activeProjectKey, projection]
  )
  const { defaultExecutionHostScope } = resolveAiVaultHostScopeDefaults(
    getAiVaultResumeWorkspaceExecutionHostId(targetState, worktreeId),
    worktreeId
  )
  const { sessions, loading, error } = useAiVaultSessionRefresh(
    scopePaths,
    defaultExecutionHostScope,
    250,
    true
  )
  useAiVaultResumeCatalogs(defaultExecutionHostScope)
  const paneActions = useAiVaultOriginalPaneActions()
  const resume = useAiVaultPanelSessionResume({
    sessions,
    repos: targetState.repos,
    allWorktrees,
    workspaceId: worktreeId,
    resumeTargetState: targetState,
    getSessionPaneOwnerWorkspaceId: paneActions.getSessionPaneOwnerWorkspaceId
  })
  const launch = useAiVaultSessionLaunchActions({
    activeWorktree: worktree,
    activeWorktreeId: worktreeId,
    targetState,
    agentCmdOverrides: targetState.settings?.agentCmdOverrides
  })
  const context = buildAiVaultProjectContext({
    repos: targetState.repos,
    worktrees: allWorktrees,
    projectHostSetupProjection: projection,
    activeRepo: repo,
    activeWorktree: worktree,
    sessions
  })
  const recent = filterAiVaultSessions(
    sessions.filter((session) => !session.subagent),
    {
      query: '',
      agents: AI_VAULT_AGENTS,
      hideEmptySessions: true,
      sort: 'updated',
      scope: 'project',
      activeWorktreePaths: scopePaths,
      activeProjectKey: context.activeProjectKey,
      sessionProjectById: context.sessionProjectById
    }
  ).slice(0, 12)
  if (!recent.length) {
    return (
      <p role="status" className="px-3 py-3 text-xs text-muted-foreground">
        {error ??
          (loading
            ? t('recentProjectSessions.loading', 'Loading recent sessions…')
            : t('recentProjectSessions.empty', 'No recent sessions in this project'))}
      </p>
    )
  }
  return recent.map((session) => {
    const original = paneActions.getOriginalPaneTarget(session)
    const chat = resume.getSessionResumeInChat(session)
    const terminal = resume.getSessionResumeState(session)
    const disabled =
      !session.structuredSession &&
      !original &&
      !chat.available &&
      (terminal.blocked || !terminal.worktreeId)
    const open = () => {
      if (session.structuredSession) {
        void activateAiVaultStructuredSession(session)
      } else if (original) {
        void paneActions.jumpToOriginalPane(session)
      } else if (chat.available) {
        launch.handleResumeInNewChat(session, chat.workspaceId)
      } else if (!terminal.blocked && terminal.worktreeId) {
        launch.handleResume(session, terminal.worktreeId)
      }
    }
    return renderRow({
      id: session.id,
      disabled,
      open,
      content: <RecentSessionLabel session={session} original={original} />
    })
  })
}

function RecentSessionLabel({
  session,
  original
}: {
  session: AiVaultSession
  original: ReturnType<ReturnType<typeof useAiVaultOriginalPaneActions>['getOriginalPaneTarget']>
}) {
  const { title } = useAiVaultSessionDisplayTitle(session, original)
  return (
    <>
      <AgentIcon agent={session.agent} size={16} />
      <span className="min-w-0 flex-1 truncate text-left" title={title}>
        {title}
      </span>
      <SessionTime value={session.updatedAt ?? session.modifiedAt} />
    </>
  )
}
