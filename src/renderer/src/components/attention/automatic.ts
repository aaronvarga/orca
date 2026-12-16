import { actions, type Entry } from '../../../../shared/attention/model'
import { eligible } from '../../../../shared/attention/readiness'
import { reviewVerdict } from '../../../../shared/attention/verdict'
import { projectStructuredAgentSessionStatusSummary } from '../../../../shared/agent-session/view/structured-agent-session-projection'
import type { AgentSessionHistoryResult } from '../../../../shared/agent-session/agent-session-wire'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import {
  structuredAgentSessionTargetForHost,
  resolveStructuredAgentSessionOwner
} from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import { useAppStore } from '@/store/index'
import { workspaces, send, useAttention } from './state'
import { run } from './launch'

async function history(session: NonNullable<Entry['session']>) {
  const target = structuredAgentSessionTargetForHost(
    session.host ?? resolveStructuredAgentSessionOwner(useAppStore.getState(), session.workspace)
  )
  if (!target) {
    return
  }
  const result = await callRuntimeRpc<AgentSessionHistoryResult>(
    target,
    'agentSession.history',
    { sessionId: session.id, direction: 'tail', limit: 100 },
    { timeoutMs: 10000 }
  )
  if (!result.ok || result.page.sessionId !== session.id || result.page.hasNewer) {
    return
  }
  const { items, submissions, fence } = result.page
  const status = projectStructuredAgentSessionStatusSummary(items, submissions, fence)
  if (status.status === 'idle' && !status.openAsyncQuestion) {
    return items
  }
  return undefined
}
async function processEntry(e: Entry) {
  const { data } = useAttention.getState()
  if (e.assessment && !e.assessment.result && e.session && e.lane === 'Re-reviewing') {
    const items = await history(e.session)
    const result = items && reviewVerdict(items, e.assessment)
    if (result) {
      await send({ type: 'assessed', id: e.id, revision: e.revision, run: e.assessment.id, result })
    }
    return
  }
  if (!eligible(e, data, Date.now())) {
    return
  }
  const choices = workspaces(e.project)
  const mains = choices.filter((w) => w.isMainWorktree)
  const w = e.session
    ? choices.find((w) => w.id === e.session?.workspace && w.hostId === e.session.host)
    : choices.length === 1
      ? choices[0]
      : mains.length === 1
        ? mains[0]
        : undefined
  const action = actions(data, e.project).find((a) => a.id === 'review')
  if (!w || !action || (e.session && !(await history(e.session)))) {
    return
  }
  await run(e, action, w, true)
}

const checking = new Set<string>()
export function checkReviews() {
  const { data } = useAttention.getState()
  if (data.busy) {
    return
  }
  for (const e of data.entries) {
    if (
      checking.has(e.id) ||
      (!e.assessment && !e.followUp) ||
      !['Re-reviewing', 'Ready for re-review'].includes(e.lane)
    ) {
      continue
    }
    checking.add(e.id)
    void processEntry(e)
      .catch(() => console.warn('Attention re-review unavailable'))
      .finally(() => checking.delete(e.id))
  }
}
