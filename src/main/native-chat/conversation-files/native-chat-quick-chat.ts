import type { StructuredAgentSessionHost } from '../agent-session-wire/host/structured-agent-session-host'
import { readAgentJournalPage } from '../agent-session-wire/publication/history/agent-read-journal-page'
import { generateNativeChatBackgroundText } from './native-chat-background-text'
import {
  quickChatRequest,
  QUICK_CHAT_CONTEXT_BUDGET,
  QUICK_CHAT_MAX_ANSWER,
  type QuickChatExchange
} from '../../../shared/native-chat/input/composer/quick-chat'

export async function answerNativeChatQuickQuestion(
  host: StructuredAgentSessionHost,
  params: {
    sessionId: string
    question: string
    exchanges: QuickChatExchange[]
    images?: string[]
  },
  signal?: AbortSignal
): Promise<{ text: string; limitedContext: boolean }> {
  host.deps.store.requireWritableRecord(params.sessionId)
  const { journal } = await host.conversation(params.sessionId)
  const epoch = journal.cursor().epoch
  const floor = await journal.reads.contextFloor()
  const context = await readAgentJournalPage(
    journal,
    { sessionId: params.sessionId, limit: 100 },
    () => false
  )
  const evidence = JSON.stringify(context.entries)
  const text = await generateNativeChatBackgroundText(
    host.deps,
    params.sessionId,
    quickChatRequest(params.question, params.exchanges, evidence, params.images),
    'quick-chat',
    signal
  )
  if (
    journal.isClosed ||
    journal.cursor().epoch !== epoch ||
    JSON.stringify(await journal.reads.contextFloor()) !== JSON.stringify(floor)
  ) {
    throw new Error('The main conversation changed. Ask your side question again.')
  }
  if (!text || text.length > QUICK_CHAT_MAX_ANSWER) {
    throw new Error('The agent did not return a valid quick answer')
  }
  return { text, limitedContext: context.limited || evidence.length > QUICK_CHAT_CONTEXT_BUDGET }
}
