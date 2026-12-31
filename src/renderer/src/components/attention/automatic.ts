import type { RpcResultByMethod } from '#shared/rpc-contract/rpc-result-by-method'
import { actions, type Entry } from '#shared/attention/model'
import { awaitingReviewResult, eligible, initialReviewAction } from '#shared/attention/readiness'
import { reviewVerdict } from '#shared/attention/verdict'
import { projectStructuredAgentSessionStatusSummary } from '#shared/agent-session/view/structured-agent-session-projection'
import type { AgentSessionHistoryRequest } from '#shared/agent-session/agent-session-wire'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import {
  structuredAgentSessionTargetForHost,
  resolveStructuredAgentSessionOwner
} from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import { useAppStore } from '@/store/index'
import { workspaces, send, useAttention } from '@/lib/attention/state'
import { run } from './launch'

async function history(
  session: NonNullable<Entry['session']>,
  cursor?: AgentSessionHistoryRequest['cursor']
) {
  const target = structuredAgentSessionTargetForHost(
    session.host ?? resolveStructuredAgentSessionOwner(useAppStore.getState(), session.workspace)
  )
  if (!target) {
    return
  }
  const result = await callRuntimeRpc<RpcResultByMethod['agentSession.history']>(
    target,
    'agentSession.history',
    { sessionId: session.id, direction: cursor ? 'before' : 'tail', cursor, limit: 200 },
    { timeoutMs: 10000 }
  )
  if (!result.ok || result.page.sessionId !== session.id || (!cursor && result.page.hasNewer)) {
    return
  }
  return result.page
}

async function readAssessment(e: Entry & Required<Pick<Entry, 'session' | 'assessment'>>) {
  let page = await history(e.session)
  if (!page) {
    return
  }
  let { items, submissions } = page
  const epoch = page.epoch
  for (let pages = 1; ; pages++) {
    const result = reviewVerdict(items, e.assessment, submissions)
    const cursor = page.window.oldest
    // shortcut: 600 rows per activity check, use a persisted opener cursor for longer reviews.
    if (
      result ||
      !page.hasOlder ||
      !cursor ||
      pages >= 3 ||
      items[0]?.observedAt < e.assessment.started
    ) {
      return result
    }
    const older = await history(e.session, cursor)
    if (!older || older.epoch !== epoch) {
      return
    }
    page = older
    items = [...page.items, ...items]
    submissions = [...page.submissions, ...submissions]
  }
}
async function processEntry(e: Entry) {
  const { data } = useAttention.getState()
  if (e.assessment && e.session && awaitingReviewResult(e, Date.now())) {
    const result = await readAssessment({ ...e, session: e.session, assessment: e.assessment })
    if (result && result !== e.assessment.result) {
      await send({ type: 'assessed', id: e.id, revision: e.revision, run: e.assessment.id, result })
    }
    return
  }
  const initial = initialReviewAction(e, data)
  if (!initial && !eligible(e, data, Date.now())) {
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
  const action = initial ?? actions(data, e.project).find((a) => a.id === 'review')
  if (!w || !action) {
    return
  }
  if (e.session) {
    const page = await history(e.session)
    if (!page) {
      return
    }
    const status = projectStructuredAgentSessionStatusSummary(
      page.items,
      page.submissions,
      page.fence
    )
    if (status.status !== 'idle' || status.openAsyncQuestion) {
      return
    }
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
      (e.lane !== 'Ready for re-review' &&
        !awaitingReviewResult(e, Date.now()) &&
        !initialReviewAction(e, data))
    ) {
      continue
    }
    checking.add(e.id)
    void processEntry(e)
      .catch(() => console.warn('Attention review unavailable'))
      .finally(() => checking.delete(e.id))
  }
}
