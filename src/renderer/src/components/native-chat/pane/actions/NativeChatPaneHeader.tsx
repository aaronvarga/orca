import {
  PaneHeaderButtons,
  paneHeaderButtonShown
} from '@/components/pane-header/PaneHeaderButtons'
import { PaneHandOffButton } from '@/components/pane-header/PaneHandOffButton'
import { isOrcaSessionId } from '../../../../../../shared/agent-session/identity/orca-session-address'
import { resolveStructuredSessionOrcaSessionId } from '@/runtime/native-chat/orchestration/structured-session-orca-session-id'
import { NativeChatCopySessionIdsButton } from './NativeChatCopyOrcaSessionIdMenuItem'
import { hiddenReviewTabs, setReviewTabHidden } from '@/store/slices/tabs/hidden-review-tabs'
import { WorkspacePaneToolbar } from '@/components/tab-group/panel/WorkspacePaneToolbar'
import { pickNextActiveTab } from '@/store/slices/tabs/tab-selection-history'
import { useAttention } from '@/lib/attention/state'
import { appStoreActions } from '@/store/actions'
import { EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { useAppStoreEntry, useAppStoreKey } from '@/store/use-app-store-keys'
import { agentForksConversations } from '../../../../../../shared/agent-launch/startup/agent-resume-argv'
import type { NativeChatTabSession } from '../../../tab-bar/session-actions/tab-session-history-switch'
import { useDocumentDarkTheme } from '@/hooks/theme/use-document-dark-theme'
import { useStructuredChatPaneActions } from './use-structured-chat-pane-actions'
import { NativeChatResumeInCliButton } from './NativeChatResumeInCliButton'
import { NativeChatFavoriteButton } from './NativeChatFavoriteButton'
import { useBotForChatTab } from '../../../../lib/bots/workspaces/bot-workspace'
import { BotHomeBanner } from '../../../bots/home-chat/BotHomeBanner'
import {
  botHomeOfSession,
  botSharePersonName
} from '../../../../../../shared/bots/chats/bot-home-of'
import { useSharedBotHostOf } from '@/runtime/hosts/shared-bot-hosts/shared-bot-host-catalog'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../../../shared/execution-host/execution-host'
import { isHostedBotChatTab } from '../../../../../../shared/bots/chats/bot-home-tab'
import { hostlessChatsAreLocal } from '@/lib/workspace/ownership/recorded-workspace-owner'
import { useBotHomeRuleApplies } from '@/lib/bot-host-status'
import { NativeChatSettingsButton } from '../../appearance/NativeChatSettingsButton'
import type { NativeChatStructuredViewProps } from '../../native-chat-view-types'
import type { NativeChatHandOff } from './use-native-chat-hand-off'

const HEADER_STYLE: React.CSSProperties & Record<'--orca-pane-title-bg', string> = {
  '--orca-pane-title-bg': 'var(--chat-canvas)'
}

export type NativeChatHeaderHandOff = { open: () => void; disabled: boolean }

export function NativeChatPaneHeader({
  tabId,
  worktreeId,
  groupId,
  nativeChat,
  focused,
  colorScheme,
  handOff,
  resolveOrcaSessionId
}: {
  tabId: string
  worktreeId: string
  groupId: string
  nativeChat: NativeChatTabSession
  focused: boolean
  colorScheme: React.CSSProperties['colorScheme']
  resolveOrcaSessionId?: () => Promise<string | null>
  handOff?: NativeChatHeaderHandOff
}): React.JSX.Element {
  const t = useTranslate()
  const actions = useStructuredChatPaneActions(tabId, worktreeId, groupId)
  const tabHostId = useAppStoreEntry(
    'unifiedTabsByWorktree',
    worktreeId,
    (value) => value?.find((entry) => entry.id === tabId)?.executionHostId
  )
  const review = useAttention(({ data }) =>
    data.entries.some(
      ({ session, review, head }) =>
        (review || head) &&
        session?.workspace === worktreeId &&
        session.id === nativeChat.sessionId &&
        (session.host ?? LOCAL_EXECUTION_HOST_ID) === (tabHostId ?? LOCAL_EXECUTION_HOST_ID)
    )
  )
  const hideLabel = t('providerActivity.hideReview', 'Hide review and keep session running')
  function hideReview() {
    const groups = useAppStore.getState().groupsByWorktree[worktreeId] ?? []
    const group = groups.find((g) => g.id === groupId)
    if (!group?.tabOrder.includes(tabId)) {
      return
    }
    const hidden = hiddenReviewTabs(worktreeId)
    const next = pickNextActiveTab(
      group.tabOrder.filter((id) => !hidden.has(id)),
      group.recentTabIds,
      tabId
    )
    const other = groups.find((g) => g !== group && g.activeTabId && !hidden.has(g.activeTabId))
    if (next) {
      appStoreActions.activateTab(next, { worktreeId })
    } else if (other && focused) {
      appStoreActions.focusGroup(worktreeId, other.id)
    }
    setReviewTabHidden(worktreeId, tabId, true)
  }
  const bot = useBotForChatTab(worktreeId, tabHostId)
  // A bot's chats stay native chats.
  const onBotPage = bot !== null
  const homeRule = useBotHomeRuleApplies(bot)
  const hostedChat = useAppStore((state) => {
    const tab = state.unifiedTabsByWorktree[worktreeId]?.find((entry) => entry.id === tabId)
    return Boolean(
      state.workspaceSessionReady &&
      tab &&
      tab.entityId === nativeChat.sessionId &&
      isHostedBotChatTab(tab, bot, hostlessChatsAreLocal(state, worktreeId))
    )
  })
  const continueInTerminalShown = useAppStoreKey(
    'settings',
    (settings) => settings?.nativeChatContinueInTerminalButton !== false
  )
  const handOffShown = useAppStoreKey('settings', (settings) =>
    paneHeaderButtonShown(settings, 'hand_off')
  )
  const splitShown = useAppStoreKey('settings', (settings) =>
    paneHeaderButtonShown(settings, 'split')
  )
  const documentDark = useDocumentDarkTheme()
  const light = colorScheme ? colorScheme === 'light' : !documentDark
  // Whose Home this chat is: on a shared agent the Home slot is the viewer's own.
  const homeOf = hostedChat && homeRule && bot ? botHomeOfSession(bot, nativeChat.sessionId) : null
  const sharedHost = useSharedBotHostOf(bot?.hostId ?? LOCAL_EXECUTION_HOST_ID)
  const homeNote =
    homeOf === null || !bot
      ? undefined
      : homeOf !== 'owner'
        ? t('bots.chats.personHome', '{{name}}’s Home', {
            name: botSharePersonName(bot, homeOf.accountId)
          })
        : sharedHost
          ? t('bots.share.sharedBy', 'Shared by {{name}}', { name: sharedHost.ownerName })
          : undefined
  return (
    <div
      className="pane-title-bar z-20"
      data-chromeless=""
      data-active-pane={focused ? '' : undefined}
      data-pane-title-surface={light ? 'light' : 'dark'}
      style={HEADER_STYLE}
    >
      {homeOf !== null && bot ? (
        <BotHomeBanner bot={bot} note={homeNote} opensPage={sharedHost === null} />
      ) : null}
      <PaneHeaderButtons
        surface="chat"
        available={[
          ...(handOff ? ['hand_off' as const] : []),
          ...(!onBotPage && nativeChat.agent && agentForksConversations(nativeChat.agent)
            ? ['open_in_terminal' as const]
            : []),
          'split'
        ]}
        className="ml-auto gap-0"
      >
        {handOff && focused && handOffShown ? (
          <PaneHandOffButton surface="chat" disabled={handOff.disabled} onHandOff={handOff.open} />
        ) : null}
        {continueInTerminalShown &&
        !onBotPage &&
        nativeChat.agent &&
        agentForksConversations(nativeChat.agent) ? (
          <NativeChatResumeInCliButton
            tabId={tabId}
            worktreeId={worktreeId}
            nativeChat={nativeChat}
          />
        ) : null}
        {resolveOrcaSessionId &&
          (nativeChat.agent === 'claude' || nativeChat.agent === 'codex') && (
            <NativeChatCopySessionIdsButton
              agent={nativeChat.agent === 'claude' ? 'claude' : 'codex'}
              sessionId={nativeChat.sessionId}
              resolveOrcaSessionId={resolveOrcaSessionId}
            />
          )}
        {review && !actions.maximizePaneId && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="pane-title"
                size="icon-xs"
                aria-label={hideLabel}
                onClick={(event) => {
                  event.stopPropagation()
                  hideReview()
                }}
              >
                <EyeOff className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={4}>
              {hideLabel}
            </TooltipContent>
          </Tooltip>
        )}
        <WorkspacePaneToolbar
          worktreeId={worktreeId}
          groupId={groupId}
          maximizePaneId={actions.maximizePaneId}
          onClose={actions.onClosePane}
          canClose={actions.canClosePane}
          onEqualize={actions.onEqualize}
          onSplit={actions.onSplit}
          showSplit={splitShown}
        />
        <NativeChatFavoriteButton
          tabId={tabId}
          worktreeId={worktreeId}
          sessionId={nativeChat.sessionId}
        />
        <NativeChatSettingsButton />
      </PaneHeaderButtons>
    </div>
  )
}

export function nativeChatPaneHeader(
  view: Pick<
    NativeChatStructuredViewProps,
    | 'target'
    | 'tabId'
    | 'groupId'
    | 'sessionId'
    | 'agent'
    | 'isVisible'
    | 'isFocusedGroup'
    | 'contextMenuActions'
  >,
  worktreeId: string | null,
  colorScheme: React.CSSProperties['colorScheme'],
  handOff?: NativeChatHandOff
): React.JSX.Element | null {
  return view.isVisible && worktreeId && view.groupId && !view.contextMenuActions ? (
    <NativeChatPaneHeader
      tabId={view.tabId}
      worktreeId={worktreeId}
      groupId={view.groupId}
      nativeChat={{ sessionId: view.sessionId, agent: view.agent }}
      focused={view.isFocusedGroup}
      resolveOrcaSessionId={
        isOrcaSessionId(view.sessionId)
          ? () => resolveStructuredSessionOrcaSessionId(view.target, view.sessionId)
          : undefined
      }
      colorScheme={colorScheme}
      handOff={
        handOff?.available
          ? { open: handOff.open, disabled: handOff.preparing || handOff.dialog !== null }
          : undefined
      }
    />
  ) : null
}
