import { describe, expect, it } from 'vitest'
import { collectNativeChatWidgets, parseNativeChatWidget } from './native-chat-widgets'
import type { NativeChatMessage } from './native-chat-types'

function message(id: string, role: NativeChatMessage['role'], text: string): NativeChatMessage {
  return { id, role, source: 'transcript', timestamp: null, blocks: [{ type: 'text', text }] }
}

const task = {
  id: 'v6',
  kind: 'task',
  summary: '19 of 50',
  status: 'running',
  progress: { total: 50, done: 19 }
}
const fence = (value: unknown) => `\`\`\`orca-widget\n${JSON.stringify(value)}\n\`\`\``

describe('explicit session widget records', () => {
  it('uses the latest valid assistant report without admitting user or unfinished reports', () => {
    const messages = [
      message('1', 'assistant', fence(task)),
      message('2', 'user', fence({ ...task, status: 'done' })),
      message(
        '3',
        'assistant',
        fence({ ...task, status: 'failed', progress: { total: 50, done: 48, failed: 2 } })
      ),
      message('4', 'assistant', `\`\`\`orca-widget\n${JSON.stringify({ ...task, status: 'done' })}`)
    ]
    expect(collectNativeChatWidgets(messages)).toEqual([
      { ...task, status: 'failed', progress: { total: 50, done: 48, failed: 2 } }
    ])
  })
  it('rejects impossible progress and unknown status', () => {
    expect(
      parseNativeChatWidget(
        JSON.stringify({ ...task, progress: { total: 50, done: 49, failed: 2 } })
      )
    ).toBeNull()
    expect(parseNativeChatWidget(JSON.stringify({ ...task, status: 'complete' }))).toBeNull()
  })
})
