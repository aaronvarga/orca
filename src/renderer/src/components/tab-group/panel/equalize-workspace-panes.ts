import {
  equalizeTabGroupLayout,
  equalizedTabGroupSplitRatio
} from '../../../../../shared/workspace-layout/tab-groups/tab-group-layout-tree'
import { resolveNativeChatTabSplit } from '../../../../../shared/native-chat/layout/native-chat-tab-splits'
import type { TerminalPaneLayoutNode } from '../../../../../shared/workspace-layout/terminal-tab-types'
import { findRegisteredTerminalTab } from '@/runtime/hosted-terminals/mounted-surfaces/mounted-terminal-tab-registry'
import { sendLayoutApply } from '@/runtime/workspace-layout/commands/layout-apply-send'
import { layoutFramesFlowing } from '@/runtime/workspace-layout/frames/layout-frame-position'
import type { AppState } from '@/store/types'
import { ORCA_LAYOUT_OWNER_IS_MAIN } from '../../../../../shared/workspace-layout/layout-owner-switch'
import type { TabGroupLayoutNode } from '../../../../../shared/workspace-layout/tab-groups/tab-types'
import { setTabGroupRatio } from '@/runtime/workspace-layout/commands/tab-group-ratio-owner-command'

function terminalGroupLayout(node: TerminalPaneLayoutNode): TabGroupLayoutNode {
  return node.type === 'leaf'
    ? { type: 'leaf', groupId: node.leafId }
    : {
        type: 'split',
        direction: node.direction === 'vertical' ? 'horizontal' : 'vertical',
        first: terminalGroupLayout(node.first),
        second: terminalGroupLayout(node.second)
      }
}

export function equalizeWorkspacePanes(worktreeId: string, get: () => AppState): void {
  const state = get()
  const layout = state.layoutByWorktree[worktreeId]
  if (!layout) {
    return
  }
  const tabs = state.unifiedTabsByWorktree[worktreeId] ?? []
  const groups = state.groupsByWorktree[worktreeId] ?? []
  const splits = { ...state.nativeChatTabSplits }
  const expand = (node: TabGroupLayoutNode): TabGroupLayoutNode => {
    if (node.type === 'split') {
      return { ...node, first: expand(node.first), second: expand(node.second) }
    }
    const tab = tabs.find(
      (tab) => tab.id === groups.find((group) => group.id === node.groupId)?.activeTabId
    )
    if (!tab) {
      return node
    }
    const chat = resolveNativeChatTabSplit(state.nativeChatTabSplits, tabs, tab.id)
    if (chat) {
      const layout = equalizeTabGroupLayout(chat.layout)
      splits[chat.key] = { ...splits[chat.key], layout }
      return layout
    }
    const terminal =
      tab.contentType === 'terminal' && state.terminalLayoutsByTabId[tab.entityId]?.root
    if (terminal) {
      const layout = terminalGroupLayout(terminal)
      const equalize = () =>
        findRegisteredTerminalTab(tab.entityId, worktreeId)?.tab.getManager()?.equalizePaneSizes()
      if (
        !ORCA_LAYOUT_OWNER_IS_MAIN ||
        !sendLayoutApply(
          state,
          worktreeId,
          { type: 'equalizePanes', tabId: tab.entityId },
          {
            apply: (_result, origin) => {
              if (!origin.routed && !layoutFramesFlowing(origin.framesKey)) {
                equalize()
              }
            },
            asToday: equalize
          }
        )
      ) {
        equalize()
      }
      return layout
    }
    return node
  }
  const expanded = expand(layout)
  state.setNativeChatTabSplits(splits)
  const visit = (node: TabGroupLayoutNode, expanded: TabGroupLayoutNode, path: string) => {
    if (node.type === 'leaf' || expanded.type === 'leaf') {
      return
    }
    const ratio = equalizedTabGroupSplitRatio(expanded)
    if (ORCA_LAYOUT_OWNER_IS_MAIN) {
      setTabGroupRatio(get, worktreeId, path, ratio)
    } else {
      state.setTabGroupSplitRatio(worktreeId, path, ratio)
    }
    visit(node.first, expanded.first, path ? `${path}.first` : 'first')
    visit(node.second, expanded.second, path ? `${path}.second` : 'second')
  }
  visit(layout, expanded, '')
}
