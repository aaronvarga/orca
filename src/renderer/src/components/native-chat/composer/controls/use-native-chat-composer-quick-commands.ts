import { useAppStoreKey } from '@/store/use-app-store-keys'
import { workspaceTabs } from '@/lib/agent-session/tab-identity/structured-chat-tab-index'
import { useNativeChatTabOwnerWorktreeId } from '../../../../lib/agent-session/tab-identity/use-native-chat-tab-owner'
import { useNativeChatQuickCommandsMenu } from '../../pane/actions/use-native-chat-quick-commands-menu'

export function useNativeChatComposerQuickCommands(
  tabId: string | undefined,
  close: () => void,
  onInsert: ((text: string) => void) | undefined,
  onEditorCloseAutoFocus: (event: Event) => void
) {
  const worktreeId = useNativeChatTabOwnerWorktreeId(tabId ?? '')
  const groupId = useAppStoreKey('unifiedTabsByWorktree', (unifiedTabsByWorktree) =>
    worktreeId && tabId
      ? workspaceTabs(unifiedTabsByWorktree, worktreeId)?.find((tab) =>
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
