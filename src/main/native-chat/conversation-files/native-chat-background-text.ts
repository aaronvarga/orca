import type { AgentSessionRecord } from '../../../shared/agent-session/lifecycle/agent-session-record'
import {
  promptEnhancementRequest,
  type PromptEnhancementSettings,
  PROMPT_ENHANCEMENT_MAX_LENGTH
} from '../../../shared/native-chat/input/composer/prompt-enhancement'
import type { StructuredAgentSessionHostDeps } from '../agent-session-wire/host/structured-agent-session-host-types'

export type GenerateNativeChatText = (
  record: AgentSessionRecord,
  prompt: string,
  current: () => boolean,
  operation?: 'session-milestones' | 'prompt-enhancement' | 'quick-chat',
  options?: { model?: string; thinkingLevel?: string }
) => Promise<string>

export async function enhanceNativeChatPrompt(
  deps: StructuredAgentSessionHostDeps,
  sessionId: string,
  draft: string,
  signal?: AbortSignal,
  settings: PromptEnhancementSettings = {},
  context?: string
): Promise<string> {
  const text = await generateNativeChatBackgroundText(
    deps,
    sessionId,
    promptEnhancementRequest(draft, settings.instructions, context),
    'prompt-enhancement',
    signal,
    context
      ? undefined
      : {
          model:
            deps.store.requireWritableRecord(sessionId).provider === 'claude'
              ? 'sonnet'
              : undefined,
          thinkingLevel: 'low'
        }
  )
  if (!text || text.length > PROMPT_ENHANCEMENT_MAX_LENGTH) {
    throw new Error('The agent did not return a valid enhanced prompt')
  }
  return text
}

export async function generateNativeChatBackgroundText(
  deps: StructuredAgentSessionHostDeps,
  sessionId: string,
  prompt: string,
  operation: 'prompt-enhancement' | 'quick-chat',
  signal?: AbortSignal,
  options?: { model?: string; thinkingLevel?: string }
): Promise<string> {
  const record = deps.store.requireWritableRecord(sessionId)
  if (!deps.generateText || !['claude', 'codex'].includes(record.provider)) {
    throw new Error('Background chat is unavailable for this agent')
  }
  const fence = record.lease.runtimeFence
  const current = () => {
    if (signal?.aborted) {
      return false
    }
    try {
      return deps.store.requireWritableRecord(sessionId).lease.runtimeFence === fence
    } catch {
      return false
    }
  }
  const text = (await deps.generateText(record, prompt, current, operation, options)).trim()
  if (!current()) {
    throw new Error('Background chat was canceled')
  }
  return text
}
