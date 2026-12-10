import { getCommitMessageAgentSpec } from '../../../../shared/source-control/ai/generation/commit-message-agent-spec'
import { runGenerationRequest } from '../../../text-generation/agent-generation-request'
import { spawnSourceControlAgent } from '../../../text-generation/execution/source-control-agent-launch'
import { chatNamingAgentTarget } from '../naming/structured-chat-naming-agent-launch'
import type { StructuredAgentSessionRuntimeDeps } from './structured-agent-session-runtime-contract'
import type { CatalogOwner } from '../model-catalog/structured-agent-model-catalog-wiring'
import type { GenerateNativeChatText } from '../../../native-chat/conversation-files/native-chat-background-text'

export function createStructuredAgentSessionBackgroundText(
  deps: StructuredAgentSessionRuntimeDeps,
  catalogOwner: CatalogOwner
): GenerateNativeChatText {
  return async (record, prompt, shouldExecute, operation = 'session-milestones', options) => {
    if (record.provider !== 'claude' && record.provider !== 'codex') {
      throw new Error('Unsupported background text agent')
    }
    const cwd = await deps.resolveWorkspacePath(record.location.workspaceId)
    const target = await chatNamingAgentTarget(
      record,
      cwd,
      catalogOwner.environment.resolveAgentEnvironment,
      {}
    )
    const settings = deps.resolveAgentCommandSettings?.()
    const result = await runGenerationRequest({
      params: {
        agentId: record.provider,
        thinkingLevel: options?.thinkingLevel,
        agentArgs:
          operation === 'quick-chat' && record.provider === 'claude'
            ? '--no-session-persistence'
            : undefined,
        model:
          options?.model ||
          record.options?.model?.trim() ||
          getCommitMessageAgentSpec(record.provider)?.defaultModelId ||
          '',
        agentCommandOverride: settings?.agentCmdOverrides?.[record.provider]
      },
      prompt,
      target: {
        kind: 'local',
        cwd: target.cwd,
        env: target.env,
        laneId: record.sessionId,
        ...(record.location.wslDistro ? { wslDistro: record.location.wslDistro } : {})
      },
      operation,
      spawnAgent: spawnSourceControlAgent,
      shouldExecute
    })
    if (!result.success) {
      throw new Error(result.error)
    }
    return result.rawOutput
  }
}
