import { createHash } from 'node:crypto'
import {
  paneReportPreference,
  turnInstructions
} from '../../../../shared/native-chat/input/native-chat-turn-report-instructions'
import type { AgentJournalMessageItem } from '../../../../shared/agent-session/journal/agent-session-journal-types'
import type { HookCallback } from '@anthropic-ai/claude-agent-sdk'

function digest(text: string) {
  return createHash('sha256').update(text).digest('hex')
}

// The SDK hook has no submission id. Match the exact dispatched text within this single launch.
export function claudeTurnReports(read: () => boolean) {
  const pending = new Map<
    string,
    Set<{ pane: AgentJournalMessageItem['paneReport']; drop: () => void }>
  >()
  const arm = (body: AgentJournalMessageItem, content: unknown[], signal?: AbortSignal) => {
    const text = content
      .flatMap((block) =>
        block &&
        typeof block === 'object' &&
        'type' in block &&
        block.type === 'text' &&
        'text' in block &&
        typeof block.text === 'string'
          ? [block.text]
          : []
      )
      .join('\n')
    if (!text || signal?.aborted) {
      return undefined
    }
    const key = digest(text)
    const entries = pending.get(key) ?? new Set()
    pending.set(key, entries)
    const entry = {
      pane: paneReportPreference(body),
      drop: () => {
        clearTimeout(timer)
        signal?.removeEventListener('abort', entry.drop)
        entries.delete(entry)
        if (entries.size === 0 && pending.get(key) === entries) {
          pending.delete(key)
        }
      }
    }
    const timer = setTimeout(entry.drop, 120000)
    timer.unref()
    signal?.addEventListener('abort', entry.drop, { once: true })
    entries.add(entry)
    return entry.drop
  }
  const hook: HookCallback = async (input) => {
    const matches =
      input.hook_event_name === 'UserPromptSubmit' &&
      (!input.source || input.source === 'user' || input.source === 'sdk')
        ? pending.get(digest(input.prompt))
        : undefined
    const pane = matches?.size === 1 ? [...matches][0]?.pane : undefined
    matches?.forEach((entry) => entry.drop())
    return {
      hookSpecificOutput: {
        hookEventName: 'UserPromptSubmit',
        additionalContext: turnInstructions(pane, read)
      }
    }
  }
  return { arm, hook }
}
