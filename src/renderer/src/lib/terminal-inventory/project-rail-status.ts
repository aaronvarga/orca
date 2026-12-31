import type { AppState } from '@/store/types'
import type { AgentListStatus } from '#shared/agent-status/presentation/agent-list-status'
import type { ExecutionHostId } from '#shared/execution-host/execution-host'
import type { Tab } from '#shared/workspace-layout/tab-groups/tab-types'
import { agentRowDisplayDotState } from '#shared/agent-row-dot-state'
import { resolveRowProgramStatus } from '@/lib/program-status/agent-row-presentation'
import { AGENT_LIST_STATUS_RANK } from '#shared/agent-status/presentation/agent-list-status'
import { chatPaneKey } from '#shared/agent-session/view/structured-agent-session-projection'

import type { CommandCenterSession } from '@/lib/terminal-inventory/terminal-inventory-state'

export type ProjectRailSession =
  | (CommandCenterSession & { kind?: 'terminal' })
  | {
      kind: 'chat'
      available: boolean
      ownerId: ExecutionHostId
      repoId?: string
      tab: Pick<Tab, 'entityId' | 'worktreeId'>
    }

export type ProjectRailStatus = {
  count: number
  unread: boolean
  state?: AgentListStatus
  progress?: number
}

type StatusState = Pick<
  AppState,
  'agentStatusByPaneKey' | 'terminalLayoutsByTabId' | 'unreadAgentCompletionPanes'
>

export function rollupProjectRailStatuses(
  statuses: readonly ProjectRailStatus[]
): ProjectRailStatus {
  const status: ProjectRailStatus = { count: 0, unread: false }
  let liveAgents = 0
  for (const row of statuses) {
    status.count += row.count
    status.unread ||= row.unread
    const dotState = row.state
    if (!dotState) {
      continue
    }
    if (
      dotState === 'working' ||
      dotState === 'waiting' ||
      dotState === 'blocked' ||
      dotState === 'permission'
    ) {
      liveAgents++
    }
    if (!status.state || AGENT_LIST_STATUS_RANK[dotState] < AGENT_LIST_STATUS_RANK[status.state]) {
      status.state = dotState
      status.progress = row.progress
    }
  }
  // Independent agents have no shared percentage; keep their activity indeterminate.
  if (liveAgents > 1) {
    status.progress = undefined
  }
  return status
}

export function getProjectRailStatus(
  sessions: readonly ProjectRailSession[],
  state: StatusState
): ProjectRailStatus {
  const statuses: ProjectRailStatus[] = []
  for (const session of sessions) {
    if (!session.available) {
      continue
    }
    const status: ProjectRailStatus = { count: 1, unread: false }
    statuses.push(status)
    const qualified = getProjectRailRow(session, state)
    if (!qualified) {
      continue
    }
    const { row, paneKey } = qualified
    status.unread = Boolean(state.unreadAgentCompletionPanes[paneKey])
    const program = resolveRowProgramStatus(row)
    status.state = program.dotStateOverride ?? agentRowDisplayDotState(row)
    status.progress = program.presentation.progress
  }
  return rollupProjectRailStatuses(statuses)
}

export function getProjectRailRow(session: ProjectRailSession, state: StatusState) {
  if (!session.available) {
    return undefined
  }
  const chat = session.kind === 'chat'
  const paneKey = chat
    ? chatPaneKey(session.tab.entityId)
    : `${session.terminal.tabId}:${session.terminal.leafId}`
  // A restored or replaced pane must not lend its status to a different live process.
  if (
    !chat &&
    state.terminalLayoutsByTabId[session.terminal.tabId]?.ptyIdsByLeafId?.[
      session.terminal.leafId
    ] !== session.previewPtyId
  ) {
    return undefined
  }
  const row = state.agentStatusByPaneKey.projection.row(paneKey)
  const worktreeId = chat ? session.tab.worktreeId : session.terminal.worktreeId
  if (!row || row.entry.worktreeId !== worktreeId) {
    return undefined
  }
  return { row, paneKey }
}
