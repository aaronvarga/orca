import { useAppStore } from '@/store'
import { moveTerminalPaneToNewTabForClient } from '@/components/terminal-pane/layout/detach/terminal-pane-move-request-routing'
import { collectLayoutLeafIdsInOrder } from '../../../../../shared/workspace-layout/terminal-topology/terminal-pane-tree'
import { createNonSecureContextUuid } from '../../../../../shared/identifiers/non-secure-context-uuid'
import {
  nativeChatSplitTabIds,
  resolveNativeChatTabSplit
} from '../../../../../shared/native-chat/layout/native-chat-tab-splits'
import { arrangeGroupLeaves } from '../../../../../shared/workspace-layout/tab-groups/arrange-tab-groups'
import {
  arrangeTerminalPanes,
  paneArrangementColumns,
  type PaneArrangement
} from '../../../../../shared/workspace-layout/terminal-topology/arrange-terminal-panes'
import { findRegisteredTerminalTab } from '@/runtime/hosted-terminals/mounted-surfaces/mounted-terminal-tab-registry'

export function workspaceChatTabSets(worktreeId: string): string[][] {
  const state = useAppStore.getState()
  const tabs = state.unifiedTabsByWorktree[worktreeId] ?? []
  const splits = new Map<string, string[]>()
  for (const tab of tabs) {
    const split = resolveNativeChatTabSplit(state.nativeChatTabSplits, tabs, tab.id)
    if (split) {
      splits.set(split.key, split.tabIds)
    }
  }
  return [...splits.values()]
}

export function arrangeWorkspacePaneLayouts(
  worktreeId: string,
  mode: PaneArrangement,
  columns: number,
  localTerminals = false,
  keepGrouped = true
): void {
  const state = useAppStore.getState()
  const tabs = state.unifiedTabsByWorktree[worktreeId] ?? []
  const splits = { ...state.nativeChatTabSplits }
  if (!keepGrouped) {
    for (const [key, record] of Object.entries(splits)) {
      if (
        nativeChatSplitTabIds(record.layout).some((id) =>
          tabs.some(
            (tab) =>
              tab.id === id &&
              (!tab.executionHostId || tab.executionHostId === record.executionHostId)
          )
        )
      ) {
        delete splits[key]
      }
    }
  }
  for (const ids of keepGrouped ? workspaceChatTabSets(worktreeId) : []) {
    const split = resolveNativeChatTabSplit(splits, tabs, ids[0])!
    const layout = arrangeGroupLeaves(ids, paneArrangementColumns(mode, ids.length, columns))
    if (layout) {
      splits[split.key] = { ...splits[split.key], layout }
    }
  }
  state.setNativeChatTabSplits(splits)
  if (!localTerminals) {
    return
  }
  for (const tab of tabs) {
    if (tab.contentType !== 'terminal') {
      continue
    }
    const snapshot = state.terminalLayoutsByTabId[tab.entityId]
    if (!snapshot?.root || snapshot.root.type === 'leaf') {
      continue
    }
    const root = arrangeTerminalPanes(snapshot.root, mode, columns)
    findRegisteredTerminalTab(tab.entityId, worktreeId)
      ?.tab.getManager()
      ?.applyLayoutGeometry(root, true)
    state.setTabLayout(tab.entityId, { ...snapshot, root })
  }
}

export async function flattenWorkspaceTerminalPanes(worktreeId: string): Promise<boolean> {
  const state = useAppStore.getState()
  const tabs = state.unifiedTabsByWorktree[worktreeId] ?? []
  const selected = state.getActiveTab(worktreeId)
  let selectedId = selected?.id
  for (const tab of tabs) {
    if (tab.contentType !== 'terminal') {
      continue
    }
    const ids = collectLayoutLeafIdsInOrder(state.terminalLayoutsByTabId[tab.entityId]?.root)
    for (const leafId of ids.slice(1)) {
      const targetTabId = createNonSecureContextUuid()
      const moved = await moveTerminalPaneToNewTabForClient({
        worktreeId,
        sourceTabId: tab.entityId,
        leafId,
        targetTabId
      })
      if (moved.status !== 'moved') {
        return false
      }
      if (
        selected?.id === tab.id &&
        state.terminalLayoutsByTabId[tab.entityId]?.activeLeafId === leafId
      ) {
        const current = useAppStore.getState()
        selectedId =
          current.unifiedTabsByWorktree[worktreeId]?.find(
            (entry) =>
              entry.contentType === 'terminal' &&
              collectLayoutLeafIdsInOrder(
                current.terminalLayoutsByTabId[entry.entityId]?.root
              ).includes(leafId)
          )?.id ?? selectedId
      }
    }
  }
  if (selectedId) {
    useAppStore.getState().activateTab(selectedId, { worktreeId, recordFocus: false })
  }
  return true
}
