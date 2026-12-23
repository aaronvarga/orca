import './agent-inline-session-density.css'
import { useMemo } from 'react'
import { useAppStoreEntry, useAppStoreFields } from '@/store/use-app-store-keys'
import { workspaceOwnerKeys } from '@/lib/workspace/ownership/worktree-runtime-owner-state'
import {
  structuredAgentSessionOwnerForTab,
  structuredAgentSessionTargetForHost
} from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import { chatPaneKeySessionId } from '../../../../../shared/agent-session/view/chat-pane-address'
import type { DashboardCard } from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import { useTranslate } from '@/i18n/use-translate'
import NativeChatView from '../../native-chat/NativeChatView'
import { AgentTerminalPreview } from '../terminal-preview/AgentTerminalPreview'
import { terminalPreviewUnavailableMessage } from '../terminal-preview/terminal-preview-unavailable-message'
import { NativeChatViewTabContext } from '../../native-chat/pane/ownership/native-chat-view-memory'
import { DashboardSessionQuestions } from '../questions/DashboardSessionQuestions'

export default function AgentInlineSessionPreview({ card }: { card: DashboardCard }) {
  const t = useTranslate()
  const sessionId = chatPaneKeySessionId(card.paneKey)
  const tab = useAppStoreEntry('unifiedTabsByWorktree', card.worktreeId, (tabs) =>
    tabs?.find(
      (entry) =>
        entry.id === card.tabId &&
        entry.contentType === 'agent-session' &&
        entry.entityId === sessionId
    )
  )
  const tabOwner = useAppStoreFields(workspaceOwnerKeys, (state) =>
    tab ? structuredAgentSessionOwnerForTab(state, tab) : null
  )
  const owner = card.executionHostId ?? tabOwner
  const target = useMemo(() => structuredAgentSessionTargetForHost(owner), [owner])
  const viewTab = useMemo(
    () =>
      tab
        ? { tabId: tab.id, worktreeId: tab.worktreeId, conversation: `${owner}:${sessionId}` }
        : null,
    [tab, owner, sessionId]
  )
  if (sessionId && target) {
    return tab && tabOwner === owner ? (
      <NativeChatViewTabContext value={viewTab}>
        <NativeChatView
          mode="structured"
          tabId={tab.id}
          sessionId={sessionId}
          target={target}
          agent={card.agentType}
          isVisible
          isFocusedGroup={false}
        />
      </NativeChatViewTabContext>
    ) : (
      <DashboardSessionQuestions card={card} sessionId={sessionId} showTranscript />
    )
  }
  if (card.ptyId) {
    return (
      <AgentTerminalPreview
        ptyId={card.ptyId}
        terminalInput={card.terminalInput ?? null}
        claimOnMount={false}
        className="h-full min-h-0 flex-1"
      />
    )
  }
  return (
    <p className="p-3 text-xs text-muted-foreground">
      {terminalPreviewUnavailableMessage(card, t)}
    </p>
  )
}
