import { errorMessage } from '../../../../shared/errors/error-message'
import { commandCenterTerminalProject } from './command-center-terminal-project'
import { childWorkBackgroundCommands } from '../../../../shared/agent-status/lifecycle/agent-background-wait'
import NativeChatView from '@/components/native-chat/NativeChatView'
import { useCommandCenterChatSessions } from './use-command-center-chat-sessions'
import {
  openCommandCenterChat,
  closeCommandCenterChat,
  renameCommandCenterChat
} from './command-center-chat-actions'
import { getProjectRailStatus, getProjectRailRow } from '../sidebar/project-rail-status'
import { useCallback, useState } from 'react'
import { useShallow } from '@/store/shallow'
import { useAppStore } from '@/store'
import { appStoreActions } from '@/store/actions'
import { useAppStoreFields, useAppStoreKey } from '@/store/use-app-store-keys'
import { useTerminalInventory } from '@/lib/terminal-inventory/use-terminal-inventory'
import {
  openSessionInProject,
  renameCommandCenterTerminal,
  requestEndSession
} from '@/lib/terminal-inventory/command-center-session-actions'
import { AgentTerminalPreview } from '../dashboard/terminal-preview/AgentTerminalPreview'
import {
  getRepoExecutionHostId,
  parseExecutionHostId
} from '../../../../shared/execution-host/execution-host'
import { projectGroupIdFromRepoId } from '../../../../shared/folder-workspaces/folder-workspace-worktree'
import { chatPaneKey } from '../../../../shared/agent-session/view/structured-agent-session-projection'
import { makePaneKey } from '../../../../shared/workspace-layout/stable-pane-id'
import { CommandCenterView, type CommandCenterTile } from './CommandCenterView'

import {
  commandCenterPresentation,
  commandCenterProjectScopeKey,
  type CommandCenterPresentation
} from '../../../../shared/ui-chrome/command-center-presentation'

const DEFAULT_PROJECT_PRESENTATION = commandCenterPresentation(undefined)

const collapsedByProfile = new Map<string, ReadonlySet<string>>()

export default function CommandCenter({
  headerTarget,
  scoped = false
}: {
  headerTarget: HTMLElement | null
  scoped?: boolean
}) {
  const profile = useAppStoreKey('activeOrcaProfileId') ?? 'default'
  return (
    <ProfileCommandCenter
      key={profile}
      profile={profile}
      headerTarget={headerTarget}
      scoped={scoped}
    />
  )
}

function ProfileCommandCenter({
  profile,
  headerTarget,
  scoped
}: {
  profile: string
  headerTarget: HTMLElement | null
  scoped: boolean
}) {
  const { sessions, refresh, refreshing } = useTerminalInventory()
  const projectScope = useAppStoreKey('commandCenterProject', (project) =>
    scoped ? project : null
  )
  const presentation = useAppStoreKey('commandCenterPresentation', (value) =>
    projectScope
      ? (value.byProject?.[commandCenterProjectScopeKey(projectScope)] ??
        DEFAULT_PROJECT_PRESENTATION)
      : value
  )
  const setPresentation = useCallback(
    (value: CommandCenterPresentation) =>
      appStoreActions.setCommandCenterPresentation(value, projectScope ?? undefined),
    [projectScope]
  )
  const repos = useAppStoreKey('repos')
  const groups = useAppStoreKey('projectGroups')
  const registry = useAppStoreKey('runtimeEnvironments')
  const statusState = useAppStoreFields(
    [
      'unreadAgentCompletionPanes',
      'terminalLayoutsByTabId',
      'agentStatusByPaneKey',
      'agentStatusEpoch'
    ],
    useShallow((s) => ({
      unreadAgentCompletionPanes: s.unreadAgentCompletionPanes,
      // oxlint-disable-next-line app-store-performance/no-whole-hot-map-selector -- This cross-project view summarizes every session.
      terminalLayoutsByTabId: s.terminalLayoutsByTabId,
      // oxlint-disable-next-line app-store-performance/no-whole-hot-map-selector -- This cross-project view summarizes every session.
      agentStatusByPaneKey: s.agentStatusByPaneKey,
      agentStatusEpoch: s.agentStatusEpoch
    }))
  )
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(
    () => collapsedByProfile.get(profile) ?? new Set()
  )
  const [focusedChatId, setFocusedChatId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const act = useCallback((operation: Promise<void>) => {
    setError(null)
    void operation.catch((e: unknown) => setError(errorMessage(e)))
  }, [])
  const tiles: CommandCenterTile[] = sessions.map((session) => {
    return {
      ...session,
      ...commandCenterTerminalProject(session, repos, groups, registry),
      branch: session.terminal.branch,
      activity: getProjectRailStatus([session], statusState),
      lastMessage:
        getProjectRailRow(session, statusState)?.row.entry.lastAssistantMessage ??
        getProjectRailRow(session, statusState)?.row.entry.lastCompletedAssistantMessage,
      backgroundCommands: childWorkBackgroundCommands(
        getProjectRailRow(session, statusState)?.row.entry.children ?? []
      )?.length,
      updatedAt: getProjectRailRow(session, statusState)?.row.entry.updatedAt
    }
  })
  const chats = useCommandCenterChatSessions()
  const scopedRepo =
    projectScope &&
    repos.find(
      (repo) =>
        repo.id === projectScope.repoId && getRepoExecutionHostId(repo) === projectScope.hostId
    )
  const scopedGroup =
    projectScope &&
    groups.find(
      (group) =>
        group.id === projectGroupIdFromRepoId(projectScope.repoId) &&
        getRepoExecutionHostId(group) === projectScope.hostId
    )
  return (
    <CommandCenterView
      sessions={[
        ...tiles,
        ...chats.map((session) => ({
          ...session,
          activity: getProjectRailStatus([session], statusState),
          lastMessage:
            getProjectRailRow(session, statusState)?.row.entry.lastAssistantMessage ??
            getProjectRailRow(session, statusState)?.row.entry.lastCompletedAssistantMessage,
          backgroundCommands: childWorkBackgroundCommands(
            getProjectRailRow(session, statusState)?.row.entry.children ?? []
          )?.length,
          updatedAt: getProjectRailRow(session, statusState)?.row.entry.updatedAt
        }))
      ]}
      presentation={presentation}
      projectScope={projectScope ?? undefined}
      projectName={scopedRepo?.displayName ?? scopedGroup?.name}
      onCloseProject={appStoreActions.closeCommandCenter}
      onChange={setPresentation}
      headerTarget={headerTarget}
      onRefresh={() => act(refresh())}
      refreshing={refreshing}
      error={error}
      onOpen={(session) =>
        act(
          (session.kind === 'chat'
            ? openCommandCenterChat(session)
            : openSessionInProject(session)
          ).then(() => {
            const state = useAppStore.getState()
            if (
              projectScope &&
              state.commandCenterProject === projectScope &&
              state.activeView === 'terminal'
            ) {
              state.closeCommandCenter()
            }
          })
        )
      }
      onRename={(session, title) =>
        act(
          session.kind === 'chat'
            ? renameCommandCenterChat(session, title)
            : renameCommandCenterTerminal(session, title)
        )
      }
      onEnd={(session) =>
        act(session.kind === 'chat' ? closeCommandCenterChat(session) : requestEndSession(session))
      }
      collapsed={collapsed}
      onCollapse={(id) => {
        const next = new Set(collapsed)
        if (next.has(id)) {
          next.delete(id)
        } else {
          next.add(id)
        }
        collapsedByProfile.set(profile, next)
        setCollapsed(next)
      }}
      renderTerminal={(session) => {
        const chat = session.kind === 'chat'
        const acknowledge = (unreadOnly = false) => {
          const state = useAppStore.getState()
          if (
            !chat &&
            state.terminalLayoutsByTabId[session.terminal.tabId]?.ptyIdsByLeafId?.[
              session.terminal.leafId
            ] !== session.previewPtyId
          ) {
            return
          }
          const key = chat
            ? chatPaneKey(session.tab.entityId)
            : makePaneKey(session.terminal.tabId, session.terminal.leafId)
          const worktreeId = chat ? session.tab.worktreeId : session.terminal.worktreeId
          if (
            (!unreadOnly || state.unreadAgentCompletionPanes[key]) &&
            state.agentStatusByPaneKey.get(key)?.worktreeId === worktreeId
          ) {
            state.acknowledgeAgents([key])
          }
        }
        const interact = () => {
          setFocusedChatId(chat ? session.id : null)
          acknowledge()
        }
        const acknowledgeIfUnread = () => acknowledge(true)
        return (
          <div
            className="flex min-h-0 flex-1"
            onFocusCapture={interact}
            onPointerDownCapture={interact}
            onKeyDownCapture={acknowledgeIfUnread}
            onWheelCapture={acknowledgeIfUnread}
          >
            {chat ? (
              <NativeChatView
                {...session.chat}
                groupId={undefined}
                isFocusedGroup={focusedChatId === session.id}
              />
            ) : (
              <AgentTerminalPreview
                composerSessionKey={JSON.stringify([
                  session.terminal.worktreeId,
                  session.terminal.tabId,
                  session.terminal.leafId
                ])}
                ptyId={session.previewPtyId}
                viewerId={`command-center:${profile}:${session.id}`}
                incarnationId={session.terminal.incarnationId ?? undefined}
                interactive={session.available}
                claimOnMount
                scaleToFit={false}
                terminalInput={session.terminalInput}
                className="h-auto min-h-0 flex-1"
                onRequestClose={() => act(requestEndSession(session))}
                linkSource={{
                  worktreeId: session.terminal.worktreeId,
                  executionHostId: parseExecutionHostId(session.projectOwnerId ?? session.ownerId)
                    ?.id,
                  tabId: session.terminal.tabId,
                  ptyId: session.previewPtyId
                }}
              />
            )}
          </div>
        )
      }}
    />
  )
}
