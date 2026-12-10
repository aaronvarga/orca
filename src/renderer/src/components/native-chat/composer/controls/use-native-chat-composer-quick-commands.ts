import { useAppStore } from '@/store'
import { workspaceTabs } from '@/lib/agent-session/tab-identity/structured-chat-tab-index'
import { useNativeChatTabOwnerWorktreeId } from '../../pane/ownership/use-native-chat-tab-owner'
import { useNativeChatQuickCommandsMenu } from '../../pane/actions/use-native-chat-quick-commands-menu'

export function useNativeChatComposerQuickCommands(
  tabId: string | undefined,
  close: () => void,
  onInsert: ((text: string) => void) | undefined,
  onEditorCloseAutoFocus: (event: Event) => void
) {
  const worktreeId = useNativeChatTabOwnerWorktreeId(tabId ?? '')
  const groupId = useAppStore((state) =>
    worktreeId && tabId
      ? workspaceTabs(state.unifiedTabsByWorktree, worktreeId)?.find((tab) =>
          tab.contentType === 'terminal' ? tab.entityId === tabId : tab.id === tabId
        )?.groupId
      : undefined
  )
  return useNativeChatQuickCommandsMenu(
    worktreeId && groupId ? { worktreeId, groupId, tabId } : undefined,
    close,
    onEditorCloseAutoFocus,
    'submenu',
    onInsert
  )
}
