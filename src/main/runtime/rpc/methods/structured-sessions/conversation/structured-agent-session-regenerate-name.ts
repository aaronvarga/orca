import { QuickChatParams } from '../../../../../../shared/rpc-contract/structured-agent-session/structured-agent-session-quick-chat-params'
import { answerNativeChatQuickQuestion } from '../../../../../native-chat/conversation-files/native-chat-quick-chat'
import { readAgentJournalPage } from '../../../../../native-chat/agent-session-wire/publication/history/agent-read-journal-page'
import { enhanceNativeChatPrompt } from '../../../../../native-chat/conversation-files/native-chat-background-text'
import { EnhancePromptParams } from '../../../../../../shared/rpc-contract/structured-agent-session/structured-agent-session-prompt-enhancement-params'
// Accept rename retries now; status stream reports the resulting name or failure.

import { notShared, defineMethod } from '../../../core'
import { defineLayoutWriteMethod } from '../../../layout-write-method'
import { requireInstalledStructuredHost } from '../creation/structured-agent-session-gate'
import { OptionsParams } from '../../../../../../shared/rpc-contract/structured-agent-session/structured-agent-session-params'
import '../../../../../../shared/rpc-contract/structured-agent-session/structured-agent-session-continue-params'
import '../../../../../../shared/rpc-contract/structured-agent-session/structured-agent-session-rename-params'
import '../../../../../../shared/rpc-contract/structured-agent-session/structured-agent-session-queued-edit-params'

export const STRUCTURED_AGENT_SESSION_REGENERATE_NAME_METHODS = [
  defineMethod({
    name: 'agentSession.quickChat',
    ...notShared('workspace'),
    params: QuickChatParams,
    handler: async (params, ctx) =>
      answerNativeChatQuickQuestion(
        await requireInstalledStructuredHost(ctx, params.sessionId),
        params,
        ctx.signal
      )
  }),
  defineMethod({
    name: 'agentSession.enhancePrompt',
    ...notShared('workspace'),
    params: EnhancePromptParams,
    handler: async (params, ctx) => {
      const host = await requireInstalledStructuredHost(ctx, params.sessionId)
      const context = params.useSession
        ? await readAgentJournalPage(
            (await host.conversation(params.sessionId)).journal,
            { sessionId: params.sessionId, limit: 100 },
            () => false
          )
        : undefined
      return {
        text: await enhanceNativeChatPrompt(
          host.deps,
          params.sessionId,
          params.draft,
          ctx.signal,
          params,
          context?.entries.some((entry) => entry.kind === 'message' && entry.role === 'assistant')
            ? JSON.stringify(context).slice(-100000)
            : undefined
        )
      }
    }
  }),
  defineLayoutWriteMethod({
    name: 'agentSession.regenerateMilestones',
    ...notShared('workspace'),
    params: OptionsParams,
    handler: async (params, ctx) => {
      const host = await requireInstalledStructuredHost(ctx, params.sessionId)
      return host.regenerateMilestones(params.sessionId)
    }
  }),
  defineLayoutWriteMethod({
    name: 'agentSession.regenerateName',
    permission: 'workspace',
    share: 'not-shared',
    params: OptionsParams,
    handler: async (params, ctx) => {
      const host = await requireInstalledStructuredHost(ctx, params.sessionId)
      return { accepted: host.regenerateConversationName(params.sessionId) }
    }
  })
]
