import {
  nativeChatPaneAnchorId,
  resolveNativeChatTabSplit
} from '../../../../../../shared/native-chat/layout/native-chat-tab-splits'
import { equalizeNativeChatTab, splitNativeChatTab } from '../routing/native-chat-tab-split-actions'
import { useMemo } from 'react'
import { useAppStoreEntry, useAppStoreKey } from '@/store/use-app-store-keys'
import { useTabGroupTabCloseCommands } from '../../../tab-group/workspace-model/useTabGroupTabCloseCommands'
import { runNativeChatSplitTarget } from '../routing/native-chat-layout-actions'
import { useBotForChatTab } from '@/lib/bots/workspaces/bot-workspace'
import { isBotHomeTab } from '../../../../../../shared/bots/chats/bot-home-tab'
import type { Tab, TabGroup } from '../../../../../../shared/workspace-layout/tab-groups/tab-types'
import { useTranslate } from '@/i18n/use-translate'

const EMPTY_TABS: Tab[] = []
const EMPTY_GROUPS: TabGroup[] = []

/** A bot's Home stays open, as its tab's close is locked; a pinned tab closes only as one of several groups. */
export function canCloseChatPane(
  groupCount: number,
  tab: Tab | undefined,
  lockedHome: boolean
): boolean {
  if (lockedHome) {
    return false
  }
  return groupCount > 1 || !tab?.isPinned
}

export function useStructuredChatPaneActions(tabId: string, worktreeId: string, groupId: string) {
  const t = useTranslate()
  const tabs = useAppStoreEntry('unifiedTabsByWorktree', worktreeId, (value) => value ?? EMPTY_TABS)
  const splits = useAppStoreKey('nativeChatTabSplits')
  const split = resolveNativeChatTabSplit(splits, tabs, tabId)
  const groups = useAppStoreEntry('groupsByWorktree', worktreeId, (value) => value ?? EMPTY_GROUPS)
  const groupTabs = useMemo(() => tabs.filter((tab) => tab.groupId === groupId), [tabs, groupId])
  const tab = groupTabs.find((candidate) => candidate.id === tabId)
  // The row's test, on a subscribed catalog: the close command asks the same, so the pane never
  // offers a close that does nothing.
  const bot = useBotForChatTab(worktreeId, tab?.executionHostId)
  const lockedHome = tab !== undefined && isBotHomeTab(tab, bot)
  const { closeItem } = useTabGroupTabCloseCommands({ worktreeId })
  const closeLabel =
    !split && (groups.length < 2 || groupTabs.length > 1)
      ? t('auto.components.tab.bar.SortableTab.95db5f2f7d', 'Close tab')
      : t('auto.components.terminal.pane.TerminalContextMenu.8c17d6786d', 'Close Pane')
  const onSplit = (direction: 'left' | 'right' | 'down') =>
    splitNativeChatTab(worktreeId, tabId, direction)
  return {
    onSplit,
    maximizePaneId: split ? nativeChatPaneAnchorId(tabId) : undefined,
    onEqualize: split ? () => equalizeNativeChatTab(worktreeId, tabId) : undefined,
    onSplitRight: () => onSplit('right'),
    onSplitDown: () => onSplit('down'),
    canClosePane: canCloseChatPane(groups.length, tab, lockedHome),
    closeLabel,
    onClosePane: () => closeItem(tabId, { chatPaneOnly: true })
  }
}
