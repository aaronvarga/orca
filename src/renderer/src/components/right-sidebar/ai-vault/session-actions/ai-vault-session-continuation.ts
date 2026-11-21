import { useAppStore } from '@/store'
import { findOriginalAiVaultSessionPane } from './ai-vault-original-pane'
import {
  canPrepareAgentSessionContinuation,
  type AgentSessionContinuationRequest
} from '../../../../../../shared/agent-session/conversation-context/agent-session-continuation'
import { AI_VAULT_SESSION_HANDOFF_TIMEOUT_MS } from '../../../../../../shared/ai-vault/contracts/ai-vault-session-handoff'
import {
  prepareAiVaultSessionContinuation as prepareSharedContinuation,
  type AiVaultSessionContinuationTarget
} from '../../../../../../shared/ai-vault/resume/ai-vault-session-continuation'
import type { AiVaultSession } from '../../../../../../shared/ai-vault/contracts/ai-vault-types'
import { withTimeout } from '../../../../../../shared/concurrency/promise-timeout-fallback'

/** A database row's host saves this one conversation first; null when nothing usable came back. */
export async function loadDatabaseAiVaultSessionContinuation(
  target: AiVaultSessionContinuationTarget & { session: AiVaultSession }
): Promise<AgentSessionContinuationRequest | null> {
  const { session } = target
  const saved = await withTimeout(
    window.api.aiVault.prepareSessionHandoff({
      agent: session.agent,
      filePath: session.filePath,
      sessionId: session.sessionId,
      executionHostId: session.executionHostId
    }),
    AI_VAULT_SESSION_HANDOFF_TIMEOUT_MS,
    {}
  )
  const request = prepareAiVaultSessionContinuation({
    ...target,
    savedTranscriptPath: saved.transcriptPath
  })
  return canPrepareAgentSessionContinuation(request.source) ? request : null
}

export function prepareAiVaultSessionContinuation(
  args: AiVaultSessionContinuationTarget & { session: AiVaultSession; savedTranscriptPath?: string }
): AgentSessionContinuationRequest {
  const { session } = args
  const original = findOriginalAiVaultSessionPane(useAppStore.getState(), session)
  return {
    ...prepareSharedContinuation(args),
    handoffSource: session.structuredSession
      ? {
          tabId: session.structuredSession.sessionId,
          sessionId: session.structuredSession.sessionId,
          worktreeId: session.structuredSession.workspaceId
        }
      : original
        ? {
            tabId: original.tabId,
            terminalLeafId: original.leafId,
            worktreeId: original.worktreeId
          }
        : undefined
  }
}
