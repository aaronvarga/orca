import { useMemo } from 'react'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import {
  structuredAgentSessionOwnerForTab,
  structuredAgentSessionTargetForHost
} from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import { NativeChatViewTabContext } from '../../native-chat/pane/ownership/native-chat-view-memory'
import { useStructuredAgentSession } from '../../native-chat/session/structured/use-structured-agent-session'
import { nativeChatStructuredAsyncQuestion } from '../../native-chat/prompts/NativeChatStructuredAsyncQuestion'
import type { DashboardCard } from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { DashboardQuestionForms } from './DashboardQuestionForms'

export function DashboardSessionQuestions({
  card,
  sessionId
}: {
  card: DashboardCard
  sessionId: string
}) {
  const t = useTranslate()
  const tab = useAppStore((state) =>
    state.unifiedTabsByWorktree[card.worktreeId]?.find(
      (entry) =>
        entry.id === card.tabId &&
        entry.contentType === 'agent-session' &&
        entry.entityId === sessionId
    )
  )
  const owner = useAppStore(
    (state) => card.executionHostId ?? (tab ? structuredAgentSessionOwnerForTab(state, tab) : null)
  )
  const target = useMemo(() => structuredAgentSessionTargetForHost(owner), [owner])
  const viewTab = useMemo(
    () =>
      tab
        ? {
            tabId: tab.id,
            worktreeId: tab.worktreeId,
            conversation: `${owner}:${sessionId}`
          }
        : null,
    [tab, owner, sessionId]
  )
  if (!target) {
    return card.askSummary ? (
      <p className="text-2xs text-muted-foreground">
        {t(
          'dashboardPopout.terminal.questionsUnavailable',
          'Questions unavailable. Open the session to respond.'
        )}
      </p>
    ) : null
  }
  return (
    <NativeChatViewTabContext value={viewTab}>
      <LiveQuestions
        key={`${owner}:${sessionId}`}
        card={card}
        sessionId={sessionId}
        target={target}
      />
    </NativeChatViewTabContext>
  )
}

function LiveQuestions({
  card,
  sessionId,
  target
}: {
  card: DashboardCard
  sessionId: string
  target: RuntimeClientTarget
}) {
  const t = useTranslate()
  const controller = useStructuredAgentSession({
    sessionId,
    target,
    agent: card.agentType,
    isVisible: true
  })
  const prompt = controller.prompts[0] ?? null
  const ready = controller.readCurrent && controller.status === 'ready'
  const asyncQuestion = nativeChatStructuredAsyncQuestion(
    { target, sessionId, agent: card.agentType, tabId: card.tabId },
    controller,
    { messages: controller.messages, readPhase: ready ? 'ready' : 'loading' },
    {
      send: (text, attachments, request) =>
        controller.send(
          text,
          attachments.map(({ path, connectionId }) => ({
            path,
            previewUri: path,
            ...(connectionId ? { connectionId } : {})
          })),
          request
        ),
      sendFollowUp: controller.sendFollowUp
    },
    { queuedMessages: controller.queuedMessages }
  )
  return (
    <div className="min-w-0">
      {!ready && (card.askSummary || card.bucket === 'attention') ? (
        <p className="text-2xs text-muted-foreground">
          {controller.status === 'error'
            ? t(
                'dashboardPopout.terminal.questionsUnavailable',
                'Questions unavailable. Open the session to respond.'
              )
            : t('dashboardPopout.terminal.loadingQuestions', 'Loading questions…')}
        </p>
      ) : null}
      <DashboardQuestionForms
        prompt={prompt}
        respond={controller.respond}
        pending={!ready || controller.awaitingPromptAuthority}
        onCancel={() => {
          if (prompt) {
            void controller.cancel(controller.turnId ?? undefined, {
              itemId: prompt.itemId,
              expectedRevision: prompt.revision
            })
          }
        }}
        attachTo={{
          target,
          sessionId,
          paneKey: card.paneKey,
          tabId: card.tabId,
          worktreeId: card.worktreeId,
          runtimeEnvironmentId: target.kind === 'environment' ? target.environmentId : null
        }}
        asyncQuestion={ready ? asyncQuestion : null}
      />
    </div>
  )
}
