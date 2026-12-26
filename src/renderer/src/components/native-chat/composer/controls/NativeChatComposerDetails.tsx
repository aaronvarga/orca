import { useLayoutEffect, type RefObject, memo, useMemo, type ComponentProps } from 'react'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { NativeChatMilestoneToggle } from '../../tools/tasks/NativeChatMilestoneVisibility'
import { NativeChatComposerWorkspace } from './NativeChatComposerWorkspace'

type WorkspaceProps = ComponentProps<typeof NativeChatComposerWorkspace>

// Session updates replace the transport even when the workspace stays the same.
export function useWorkspaceProps(
  terminalTabId: string,
  transport: WorkspaceProps['structuredTransport'],
  isWorking: boolean
): WorkspaceProps {
  const structured = transport !== undefined
  const { worktreeId, runtimeEnvironmentId, pendingCreationId } = transport ?? {}
  return useMemo(
    () => ({
      terminalTabId,
      isWorking,
      structuredTransport: structured
        ? { worktreeId, runtimeEnvironmentId: runtimeEnvironmentId ?? null, pendingCreationId }
        : undefined
    }),
    [terminalTabId, isWorking, structured, worktreeId, runtimeEnvironmentId, pendingCreationId]
  )
}

export const NativeChatComposerDetails = memo(function NativeChatComposerDetails(
  props: WorkspaceProps
): React.JSX.Element | null {
  const shown = useAppStoreKey(
    'settings',
    (settings) => settings?.nativeChatComposerDetails === true
  )
  return shown ? (
    <NativeChatComposerWorkspace {...props} />
  ) : (
    <div className="mt-1 flex justify-end px-3">
      <NativeChatMilestoneToggle />
    </div>
  )
})

export function useComposerNoticeLayout(
  root: RefObject<HTMLDivElement | null>,
  hasNotices: boolean
) {
  useLayoutEffect(() => {
    const sibling = root.current?.parentElement
    if (sibling?.hasAttribute('data-native-chat-composer-dock-sibling')) {
      sibling.toggleAttribute('data-composer-has-notices', hasNotices)
    }
  }, [hasNotices, root])
}

export function useFooter(
  terminalTabId: string,
  transport: WorkspaceProps['structuredTransport'],
  isWorking: boolean,
  messages: ComponentProps<typeof NativeChatComposerDetails>['messages'],
  hidden: boolean
) {
  const workspace = useWorkspaceProps(terminalTabId, transport, isWorking)
  return hidden ? undefined : <NativeChatComposerDetails {...workspace} messages={messages} />
}
