import { useAppStoreFields, useAppStoreKey } from '@/store/use-app-store-keys'
import { workspaceOwnerKeys } from '@/lib/workspace/ownership/worktree-runtime-owner-state'
import { useMemo, useLayoutEffect, useRef } from 'react'
import { NativeChatMarkdown } from '../../native-chat/markdown/NativeChatMarkdown'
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
  sessionId,
  showTranscript = false
}: {
  card: DashboardCard
  sessionId: string
  showTranscript?: boolean
}) {
  const t = useTranslate()
  const tab = useAppStoreKey('unifiedTabsByWorktree', (unifiedTabsByWorktree) =>
    unifiedTabsByWorktree[card.worktreeId]?.find(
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
      tab && tabOwner === owner
        ? {
            tabId: tab.id,
            worktreeId: tab.worktreeId,
            conversation: `${owner}:${sessionId}`
          }
        : null,
    [tab, tabOwner, owner, sessionId]
  )
  if (!target) {
    return card.askSummary || showTranscript ? (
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
        showTranscript={showTranscript}
      />
    </NativeChatViewTabContext>
  )
}

function LiveQuestions({
  card,
  sessionId,
  target,
  showTranscript
}: {
  card: DashboardCard
  sessionId: string
  target: RuntimeClientTarget
  showTranscript: boolean
}) {
  const t = useTranslate()
  const controller = useStructuredAgentSession({
    sessionId,
    target,
    agent: card.agentType,
    isVisible: true
  })
  const transcriptRef = useRef<HTMLDivElement>(null)
  const following = useRef(true)
  useLayoutEffect(() => {
    const node = transcriptRef.current
    if (node && following.current) {
      node.scrollTop = node.scrollHeight
    }
  }, [controller.messages])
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
    <div className={showTranscript ? 'flex min-h-0 min-w-0 flex-1 flex-col' : 'min-w-0'}>
      {showTranscript ? (
        <div
          ref={transcriptRef}
          className="native-chat-appearance min-h-0 flex-1 space-y-3 overflow-y-auto scrollbar-sleek p-3 text-sm"
          onScroll={(event) => {
            const node = event.currentTarget
            following.current = node.scrollHeight - node.scrollTop - node.clientHeight < 24
          }}
        >
          {controller.messages.slice(-30).map((message) => (
            <div key={message.id} className="space-y-1 break-words">
              {message.role === 'user' || message.role === 'assistant' ? (
                <p className="text-xs font-medium text-muted-foreground">
                  {message.role === 'user' ? t('dashboardPopout.card.you', 'You') : card.agentType}
                </p>
              ) : null}
              <NativeChatMarkdown
                content={message.blocks
                  .flatMap((block) =>
                    block.type === 'text'
                      ? [block.text]
                      : block.type === 'tool-call'
                        ? [block.name]
                        : []
                  )
                  .join('\n\n')}
                growing={message.state === 'running'}
              />
            </div>
          ))}
        </div>
      ) : null}
      {!ready && (showTranscript || card.askSummary || card.bucket === 'attention') ? (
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
