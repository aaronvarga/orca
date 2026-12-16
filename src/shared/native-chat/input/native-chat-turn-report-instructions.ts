import type { AgentJournalMessageItem } from '../../agent-session/journal/agent-session-journal-types'
import { NATIVE_CHAT_SESSION_INSTRUCTIONS } from './native-chat-session-instructions'

export const REPORT_INSTRUCTIONS = `For this reply only, end every completed task (including brief edits, reviews, or checks done without tools) with these plain lines after your answer, one per field. Omit them for casual conversation, simple questions, or when waiting for input. Use none for empty fields. Do not claim checks you did not run.
Outcome: concise result
TL;DR: one or two short, plain-language sentences about what changed or what you found and why it matters. Skip this line if it would just repeat the outcome.
Changed: what changed
Verified: checks and results
Next: up to three optional follow-up prompts separated by semicolons`

export function paneReportPreference(body: AgentJournalMessageItem) {
  if (
    body.role !== 'user' ||
    body.from ||
    body.origin ||
    body.automationRun ||
    body.command ||
    body.sentAs ||
    body.typedBy?.by === 'agent'
  ) {
    return undefined
  }
  return body.paneReport
}

export function turnInstructions(
  pane: AgentJournalMessageItem['paneReport'],
  read?: () => boolean
): string {
  const enabled = pane === 'desktop' ? read?.() === true : pane === 'remote-on'
  return enabled
    ? `${NATIVE_CHAT_SESSION_INSTRUCTIONS}\n\n${REPORT_INSTRUCTIONS}`
    : NATIVE_CHAT_SESSION_INSTRUCTIONS
}
