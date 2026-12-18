import { agentJournalSubmissionKey } from '../agent-session/journal/agent-session-journal-item-key'
import type {
  AgentJournalRenderItem,
  AgentJournalSubmission
} from '../agent-session/journal/agent-session-journal-types'
import type { Assessment } from './model'

export function reviewVerdict(
  items: AgentJournalRenderItem[],
  a: Assessment,
  submissions: Pick<
    AgentJournalSubmission,
    'clientMessageId' | 'providerItemId' | 'dispatchState'
  >[] = []
): Assessment['result'] {
  items = items.filter((row) => !row.agentId)
  const tag = `ORCA_REVIEW ${a.id} ${a.head} `
  const request = items.findLast(
    (row) =>
      row.body.kind === 'message' &&
      row.body.role === 'user' &&
      row.body.blocks.some((b) => b.type === 'text' && b.text.includes(tag))
  )
  if (!request) {
    return
  }
  const openerIds = new Set([request.itemId])
  for (const submission of submissions) {
    if (
      submission.dispatchState === 'accepted' &&
      submission.providerItemId &&
      agentJournalSubmissionKey(submission.clientMessageId) === request.itemId
    ) {
      openerIds.add(submission.providerItemId)
    }
  }
  const lifecycle = items.findLast(
    (row) => row.body.kind === 'turn' && !!row.body.userItemId && openerIds.has(row.body.userItemId)
  )
  if (lifecycle?.body.kind !== 'turn' || lifecycle.body.state === 'running') {
    return
  }
  if (lifecycle.body.state !== 'completed' || lifecycle.body.outcome !== 'success') {
    return 'failed'
  }
  const message = items.findLast(
    (row) =>
      row.sequence > request.sequence &&
      row.turnScope?.kind === 'turn' &&
      row.turnScope.turnItemId === lifecycle.itemId &&
      row.body.kind === 'message' &&
      row.body.role === 'assistant'
  )
  if (!message || message.shortened || message.body.kind !== 'message') {
    return
  }
  const text = message.body.blocks
    .map((b) => (b.type === 'text' ? b.text : ''))
    .join('')
    .trim()
  const last = text.split('\n').at(-1)
  if (text.indexOf(tag) !== text.lastIndexOf(tag) || !last?.startsWith(tag)) {
    return 'failed'
  }
  switch (last.slice(tag.length)) {
    case 'APPROVE':
      return 'approve'
    case 'APPROVE_WITH_COMMENTS':
      return 'approve-with-comments'
    case 'ISSUES':
      return 'issues'
    default:
      return 'failed'
  }
}
