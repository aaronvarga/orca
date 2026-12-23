import type { AiVaultSession } from '../../../../../shared/ai-vault/contracts/ai-vault-types'

export function seedRecentProjectSessions(cwd: string) {
  const sessions: AiVaultSession[] = [
    { name: 'Review checkout validation', agent: 'claude', path: cwd },
    { name: 'Investigate deployment logs', agent: 'codex', path: cwd },
    { name: 'Other project conversation', agent: 'claude', path: '/unrelated/project' }
  ].map(({ name, agent, path }, index) => ({
    id: String(index),
    sessionId: String(index),
    title: name,
    agent: agent === 'codex' ? 'codex' : 'claude',
    executionHostId: 'local',
    cwd: path,
    branch: 'main',
    model: null,
    filePath: `${path}/session-${index}.jsonl`,
    codexHome: null,
    createdAt: null,
    updatedAt: new Date(Date.now() - (index + 1) * 60000).toISOString(),
    modifiedAt: new Date().toISOString(),
    messageCount: 2,
    totalTokens: 0,
    previewMessages: [],
    queuedMessageCount: 0,
    subagentTranscriptCount: 0,
    resumeCommand: '',
    subagent: null,
    structuredSession: { sessionId: String(index), workspaceId: '' }
  }))
  window.api.aiVault.cancelListSessions = async () => {}
  window.api.aiVault.listSessions = async () => ({
    sessions,
    issues: [],
    scannedAt: new Date().toISOString()
  })
}
