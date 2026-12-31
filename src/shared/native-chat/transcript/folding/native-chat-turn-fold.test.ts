import type { AgentJournalItemBody } from '../../../agent-session/journal/agent-session-journal-types'
import { projectStructuredItemsToNativeChat } from '../../../agent-session/view/structured-agent-session-projection'
import { projectNativeChatTranscriptMessages } from '../native-chat-transcript-projection'
import { nativeChatTurnMembership } from '../turns/native-chat-turn-membership'

function row(
  id: string,
  role: NativeChatMessage['role'],
  text: string,
  from?: NativeChatMessage['from']
): NativeChatMessage {
  return { id, role, blocks: [{ type: 'text', text }], timestamp: 1, source: 'transcript', from }
}

function work(id: string): NativeChatMessage {
  return {
    id,
    role: 'assistant',
    blocks: [{ type: 'tool-call', name: 'Bash', input: { command: 'pwd' } }],
    timestamp: 1,
    source: 'transcript'
  }
}

const answer = (text: string): AgentJournalItemBody => ({
  kind: 'message',
  role: 'assistant',
  blocks: [{ type: 'text', text }]
})

const toolCall = (callId: string): AgentJournalItemBody => ({
  kind: 'tool-call',
  name: 'Read',
  input: { file_path: 'README.md' },
  callId,
  state: 'completed'
})

it("keeps the first reply after a person's steer, but not after an opener or another agent", () => {
  const messages = [
    row('opener', 'user', 'Do the task.'),
    row('progress', 'assistant', 'I will inspect the files.'),
    work('work-1'),
    row('steer', 'user', 'What port is that?'),
    work('work-2'),
    row('steer-reply', 'assistant', 'The port'),
    row('thought', 'reasoning', 'Checking the config.'),
    row('steer-reply-rest', 'assistant', 'is 8080.'),
    work('work-3'),
    row('delivery', 'user', 'Status?', { kind: 'agent', senders: [], orchestration: null }),
    row('delivery-reply', 'assistant', 'Still going.'),
    work('work-4'),
    row('final', 'assistant', 'The task is done.')
  ]
  const { foldedRows } = nativeChatTurnFold({
    rows: messages.map((message) => nativeChatTurnFoldRow(message, 'opener', undefined)),
    settledTurnKeys: new Set(['opener']),
    expandedTurnKeys: new Set()
  })
  expect(messages.filter((_, index) => !foldedRows.has(index)).map(({ id }) => id)).toEqual([
    'opener',
    'progress',
    'steer',
    'steer-reply',
    'steer-reply-rest',
    'delivery',
    'final'
  ])
})

it('keeps a tool call on its own turn when the agent starts two turns in a row by itself', () => {
  const bodies: [string, string | null, AgentJournalItemBody][] = [
    ['turn-1', null, { kind: 'turn', turnId: '1', state: 'completed', userItemId: 'turn-1' }],
    ['call-1', 'turn-1', toolCall('call-1')],
    ['answer-1', 'turn-1', answer('First answer')],
    ['turn-2', null, { kind: 'turn', turnId: '2', state: 'completed', userItemId: 'turn-2' }],
    ['call-2', 'turn-2', toolCall('call-2')],
    ['answer-2', 'turn-2', answer('Second answer')]
  ]
  const items = bodies.map(([itemId, turnItemId, body], index) => ({
    itemId,
    sequence: index + 1,
    revision: 1,
    observedAt: 1,
    body,
    turnScope: turnItemId ? ({ kind: 'turn', turnItemId } as const) : ({ kind: 'thread' } as const)
  }))
  const rows = projectNativeChatTranscriptMessages(projectStructuredItemsToNativeChat(items))
  const { turnKeys } = nativeChatTurnMembership(rows, { items, submissions: [] })
  expect(
    rows.map(({ blocks }, index) => [
      turnKeys[index],
      blocks.flatMap((block) =>
        block.type === 'text' ? [block.text] : block.type === 'tool-call' ? [block.callId] : []
      )
    ])
  ).toEqual([
    ['turn-1', ['call-1']],
    ['turn-1', ['First answer']],
    ['turn-2', ['call-2']],
    ['turn-2', ['Second answer']]
  ])
})

import { nativeChatWorkRunSpans, nativeChatWorkRunMember } from './native-chat-work-run'
import { describe, expect, it } from 'vitest'
import type { NativeChatBlock, NativeChatMessage } from '../../native-chat-types'
import { foldToolMessages } from '../../tools/native-chat-tool-fold'
import { structuredAgentSessionStatusBlock } from '../../../agent-session/view/structured-agent-session-status-block'
import { NATIVE_CHAT_ADVISOR_PRESENTATION } from '../notices/native-chat-notice'
import { claudeUncheckedActionsFailureWords } from '../notices/claude-unchecked-actions-result'
import {
  CLAUDE_UNCHECKED_REPLY,
  CLAUDE_UNCHECKED_RESULT,
  claudeResultStatusRow
} from '../notices/claude-unchecked-actions-result.test-fixture'
import { isWordlessProviderFrameBlock } from '../notices/native-chat-provider-frame-summary'
import {
  nativeChatTurnAnswerRows,
  nativeChatTurnFold,
  nativeChatTurnFoldRow
} from './native-chat-turn-fold'

function foldedRows(turn: readonly [NativeChatMessage['role'], NativeChatBlock[]][]): number[] {
  const rows = turn.map(([role, blocks], index) =>
    nativeChatTurnFoldRow(
      { id: `m${index}`, role, blocks, timestamp: null, source: 'transcript' },
      'm0',
      undefined
    )
  )
  const fold = nativeChatTurnFold({
    rows,
    settledTurnKeys: new Set(['m0']),
    expandedTurnKeys: new Set()
  })
  return [...fold.foldedRows].sort((a, b) => a - b)
}

const text = (value: string): NativeChatBlock => ({ type: 'text', text: value })
const call: NativeChatBlock = { type: 'tool-call', name: 'read', input: {} }
const result: NativeChatBlock = { type: 'tool-result', output: 'ok' }

const advisor = (note: string): NativeChatBlock => ({
  type: 'text',
  text: note,
  presentation: NATIVE_CHAT_ADVISOR_PRESENTATION
})

const replyBoundary: NativeChatBlock = {
  type: 'text',
  text: 'orca · reply-boundary',
  providerFrame: {
    provider: 'orca',
    kind: 'reply-boundary',
    payload: { head: '', byteLength: 0, digest: '', truncated: false }
  }
}

const subagentGroup: NativeChatBlock = {
  type: 'subagent-group',
  groupId: 't',
  agents: [{ id: 'sub-1', label: 'Worker', state: 'completed' }]
}

describe('nativeChatTurnFold', () => {
  // Rows as the chat paints them: the host's status row through the shared projection.
  const uncheckedRow = structuredAgentSessionStatusBlock(
    claudeResultStatusRow(CLAUDE_UNCHECKED_RESULT, claudeUncheckedActionsFailureWords())
  )
  const legacyUncheckedRow = structuredAgentSessionStatusBlock(
    claudeResultStatusRow(CLAUDE_UNCHECKED_RESULT, { text: CLAUDE_UNCHECKED_REPLY })
  )
  const apiErrorResult = {
    ...CLAUDE_UNCHECKED_RESULT,
    terminal_reason: 'api_error',
    result: 'API Error: 529 Overloaded',
    errors: undefined
  }
  const apiErrorRow = structuredAgentSessionStatusBlock(
    claudeResultStatusRow(apiErrorResult, { text: apiErrorResult.result })
  )

  it.each([
    ['the host writes now', uncheckedRow],
    ['older hosts wrote', legacyUncheckedRow]
  ])('keeps a finished reply visible beside the unchecked-actions notice %s', (_label, notice) => {
    expect(notice.failure?.kind).toBe('permissionCheckUnavailable')
    const turn = (rows: [NativeChatMessage['role'], NativeChatBlock[]][]) =>
      foldedRows([['user', [text('Ship it.')]], ...rows])
    expect(
      turn([
        ['assistant', [text('Running the deploy.'), call]],
        ['tool', [result]],
        ['assistant', [text(CLAUDE_UNCHECKED_REPLY)]],
        ['system', [notice]]
      ])
    ).toEqual([1, 2])
    expect(
      turn([
        ['assistant', [text(CLAUDE_UNCHECKED_REPLY)]],
        ['system', [notice]]
      ])
    ).toEqual([])
  })

  it('still ends an API-error turn on its error, folding the words before it', () => {
    expect(
      foldedRows([
        ['user', [text('Ship it.')]],
        ['assistant', [text('Running the deploy.'), call]],
        ['tool', [result]],
        ['assistant', [text('Deploying now.')]],
        ['system', [apiErrorRow]]
      ])
    ).toEqual([1, 2, 3])
  })

  it('keeps a words reply right before an advisor card and folds narration that work followed', () => {
    expect(
      foldedRows([
        ['user', [text('Fix it.')]],
        ['assistant', [text('Reading first.'), call]],
        ['tool', [result]],
        ['system', [advisor('Reviewer (concern): check callers')]],
        ['assistant', [text('Fixed, callers included.')]],
        ['system', [advisor('Reviewer (blocker): run the tests')]],
        ['assistant', [call]],
        ['tool', [result]],
        ['assistant', [text('Tests pass.')]]
      ])
    ).toEqual([1, 2, 3, 5, 6, 7])
  })

  it('keeps an earlier visible reply before an in-turn wakeup boundary without folding wakeup tools into it', () => {
    const raw: NativeChatMessage[] = (
      [
        ['user', [text('Run Worker and report back.')]],
        ['assistant', [text('Launching Worker.')]],
        ['assistant', [call]],
        ['assistant', [text('Started Worker; will report back.')]],
        ['assistant', [subagentGroup]],
        ['system', [replyBoundary]],
        ['assistant', [call]],
        ['assistant', [text('Worker finished with 99.')]]
      ] as const
    ).map(([role, blocks], index) => ({
      id: `m${index}`,
      role,
      blocks: [...blocks],
      timestamp: null,
      source: 'transcript'
    }))

    // Clients that predate the boundary hide it as they do any wordless provider frame.
    expect(isWordlessProviderFrameBlock(replyBoundary)).toBe(true)

    // Tool folding must not absorb the wakeup's tool call (m6) into the earlier reply (m3).
    const afterToolFold = foldToolMessages(raw)
    const firstReply = afterToolFold.find((row) => row.id === 'm3')
    expect(firstReply?.blocks).toEqual([text('Started Worker; will report back.')])

    const fold = nativeChatTurnFold({
      rows: afterToolFold.map((row) => nativeChatTurnFoldRow(row, 'm0', undefined)),
      settledTurnKeys: new Set(['m0']),
      expandedTurnKeys: new Set()
    })
    const visibleIds = afterToolFold
      .filter((row, index) => !fold.foldedRows.has(index) && row.id !== 'm5')
      .map((row) => row.id)
    // User prompt (m0), first visible reply (m3), subagent roster (m4), and wakeup reply (m7) stay visible.
    // Pre-tool narration (m1, which absorbed m2) and wakeup tool call (m6) fold behind the turn bar.
    expect(visibleIds).toEqual(['m0', 'm3', 'm4', 'm7'])
  })

  it('keeps an earlier reply directly before a reply boundary separate from a following wakeup tool call', () => {
    const raw: NativeChatMessage[] = (
      [
        ['user', [text('Check the build and report back.')]],
        ['assistant', [text('Started the check; will follow up.')]],
        ['system', [replyBoundary]],
        ['assistant', [call]],
        ['assistant', [text('Build succeeded.')]]
      ] as const
    ).map(([role, blocks], index) => ({
      id: `m${index}`,
      role,
      blocks: [...blocks],
      timestamp: null,
      source: 'transcript'
    }))

    const afterToolFold = foldToolMessages(raw)
    expect(afterToolFold.find((row) => row.id === 'm1')?.blocks).toEqual([
      text('Started the check; will follow up.')
    ])

    const fold = nativeChatTurnFold({
      rows: afterToolFold.map((row) => nativeChatTurnFoldRow(row, 'm0', undefined)),
      settledTurnKeys: new Set(['m0']),
      expandedTurnKeys: new Set()
    })
    const visibleIds = afterToolFold
      .filter((row, index) => !fold.foldedRows.has(index) && row.id !== 'm2')
      .map((row) => row.id)
    expect(visibleIds).toEqual(['m0', 'm1', 'm4'])
  })
})

it('keeps intermediate and final answers outside report work runs', () => {
  const messages: NativeChatMessage[] = [
    call,
    text('Trying again.'),
    call,
    text('First answer'),
    text('Continue'),
    call,
    text('Final answer'),
    call
  ].map((block, i) => ({
    id: String(i),
    role: i === 4 ? 'user' : 'assistant',
    timestamp: null,
    source: 'transcript',
    blocks: [block]
  }))
  const answers = nativeChatTurnAnswerRows(
    messages.map((m) => nativeChatTurnFoldRow(m, messages[0]?.id, undefined))
  )
  const spans = nativeChatWorkRunSpans(
    messages.map((m, i) => ({
      member: nativeChatWorkRunMember(m, false, false),
      scope: 't',
      draws: true,
      remark: m.role === 'assistant' && !answers.has(i) && m.blocks[0]?.type === 'text'
    }))
  )
  expect(spans).toEqual([[0, 1, 2]])
  expect(
    messages.filter((_, i) => answers.has(i) && !spans.flat().includes(i)).map((m) => m.id)
  ).toEqual(['3', '6'])
})
