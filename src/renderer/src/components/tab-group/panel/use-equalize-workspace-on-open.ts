import { useEffect } from 'react'
import { useAppStore } from '@/store'
import { subscribeAppStoreKeys } from '@/store/use-app-store-keys'
import type { AppState } from '@/store/types'
import { collectLeafIds } from '../../../../../shared/workspace-layout/terminal-topology/terminal-pane-layout-tree'
import { resolveNativeChatTabSplit } from '../../../../../shared/native-chat/layout/native-chat-tab-splits'
import { equalizeWorkspacePanes } from './equalize-workspace-panes'

function workspaceGainedTabOrPane(previous: AppState, current: AppState, worktreeId: string) {
  const tabs = current.unifiedTabsByWorktree[worktreeId] ?? []
  const previousTabs = previous.unifiedTabsByWorktree[worktreeId] ?? []
  if (
    tabs.length > previousTabs.length ||
    (current.groupsByWorktree[worktreeId]?.length ?? 0) >
      (previous.groupsByWorktree[worktreeId]?.length ?? 0)
  ) {
    return true
  }

  const terminalLayoutsChanged = previous.terminalLayoutsByTabId !== current.terminalLayoutsByTabId
  const chatSplitsChanged = previous.nativeChatTabSplits !== current.nativeChatTabSplits
  if (!terminalLayoutsChanged && !chatSplitsChanged) {
    return false
  }
  return tabs.some((tab) => {
    if (tab.contentType === 'terminal' && terminalLayoutsChanged) {
      const before = previous.terminalLayoutsByTabId[tab.entityId]?.root
      const after = current.terminalLayoutsByTabId[tab.entityId]?.root
      return (
        before !== after &&
        after?.type === 'split' &&
        collectLeafIds(after).length > collectLeafIds(before).length
      )
    }
    if (tab.contentType !== 'agent-session' || !chatSplitsChanged) {
      return false
    }
    const split = resolveNativeChatTabSplit(current.nativeChatTabSplits, tabs, tab.id)
    return (
      split !== null &&
      split.tabIds.length >
        (resolveNativeChatTabSplit(previous.nativeChatTabSplits, previousTabs, tab.id)?.tabIds
          .length ?? 1)
    )
  })
}

export function useEqualizeWorkspaceOnOpen(worktreeId: string, visible: boolean): void {
  useEffect(() => {
    if (!visible) {
      return
    }
    const get = useAppStore.getState
    let previous = get()
    let frame: number | null = null
    const stop = subscribeAppStoreKeys(
      [
        'unifiedTabsByWorktree',
        'groupsByWorktree',
        'terminalLayoutsByTabId',
        'nativeChatTabSplits',
        'workspaceSessionReady'
      ],
      () => {
        const current = get()
        const before = previous
        previous = current
        if (
          frame === null &&
          before.workspaceSessionReady &&
          current.workspaceSessionReady &&
          workspaceGainedTabOrPane(before, current, worktreeId)
        ) {
          // Let the owner frame and mounted pane tree settle before resizing them.
          frame = requestAnimationFrame(() => {
            frame = null
            equalizeWorkspacePanes(worktreeId, get)
          })
        }
      }
    )
    return () => {
      stop()
      if (frame !== null) {
        cancelAnimationFrame(frame)
      }
    }
  }, [visible, worktreeId])
}
