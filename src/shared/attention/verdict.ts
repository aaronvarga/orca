import type { AgentJournalRenderItem } from '../agent-session/journal/agent-session-journal-types'
import type { Assessment } from './model'

export function reviewVerdict(
  items: AgentJournalRenderItem[],
  a: Assessment
): Assessment['result'] {
  items = items.filter((row) => !row.agentId)
  const tag = `ORCA_REVIEW ${a.id} ${a.head} `
  const message = items.findLast(
    (row) => row.body.kind === 'message' && row.body.role === 'assistant'
  )
  if (!message || message.shortened || message.body.kind !== 'message') {
    return
  }
  const text = message.body.blocks
    .map((b) => (b.type === 'text' ? b.text : ''))
    .join('')
    .trim()
  const turn = message.turnScope?.kind === 'turn' ? message.turnScope.turnItemId : undefined
  const lifecycle = items.findLast(
    (row) => row.body.kind === 'turn' && (!turn || row.itemId === turn)
  )
  if (lifecycle?.body.kind !== 'turn' || lifecycle.body.state === 'running') {
    return
  }
  const request = items.findLast((row) => row.body.kind === 'message' && row.body.role === 'user')
  if (
    request?.body.kind === 'message' &&
    (!request.body.blocks.some((b) => b.type === 'text' && b.text.includes(tag)) ||
      request.sequence > message.sequence)
  ) {
    return
  }
  if (request && lifecycle.body.userItemId && lifecycle.body.userItemId !== request.itemId) {
    return 'failed'
  }
  if (!request && (!turn || !text.includes(tag))) {
    return
  }
  if (lifecycle.body.state !== 'completed' || lifecycle.body.outcome !== 'success') {
    return 'failed'
  }
  const last = text.split('\n').at(-1)
  if (last === `${tag}ISSUES`) {
    return 'issues'
  }
  return last === `${tag}APPROVE` && text.indexOf(tag) === text.lastIndexOf(tag)
    ? 'approve'
    : 'failed'
}
