import type { SessionOptionDescriptor } from '../../../native-chat/input/native-chat-session-options'
import type { StructuredAgentSessionOptionState } from '../structured-agent-session-options'
import type { StructuredAgentSessionSendControl } from '../../requests/structured-agent-session-send-mutation'
import type { AgentJournalSkillRef } from '../../journal/agent-session-journal-types'

export type AgentSessionInteractionMode = 'default' | 'plan'

export function isAgentSessionInteractionMode(
  value: unknown
): value is AgentSessionInteractionMode {
  return value === 'default' || value === 'plan'
}

export function structuredAgentSessionInteractionDescriptor(
  state: StructuredAgentSessionOptionState
): SessionOptionDescriptor | null {
  if (!state.interactionModeSupported) {
    return null
  }
  const tracked = state.record.values.interactionMode
  const reported =
    state.record.agent === 'claude' && state.reportedPermissionMode != null
      ? state.reportedPermissionMode === 'plan'
        ? 'plan'
        : 'default'
      : undefined
  const selected = isAgentSessionInteractionMode(tracked?.value) ? tracked.value : 'default'
  const current = state.acceptedInputSources?.interactionMode ? selected : (reported ?? selected)
  const activeValue = reported !== current ? reported : undefined
  return {
    id: 'interactionMode',
    label: 'Mode',
    description: 'Applies to the next turn',
    category: 'mode',
    kind: {
      type: 'select',
      currentValue: current,
      choices: [
        { value: 'default', label: 'Build' },
        { value: 'plan', label: 'Plan' }
      ]
    },
    ...(activeValue !== undefined ? { activeValue } : {}),
    valueSource:
      !state.acceptedInputSources?.interactionMode && reported !== undefined
        ? 'reported'
        : state.acceptedInputSources?.interactionMode
          ? (tracked?.source ?? 'dispatched')
          : 'default',
    transport: 'agent-session',
    settable: true
  }
}

export type AgentSessionInteractionCommand = {
  mode: AgentSessionInteractionMode
  token: '/plan' | '/default'
  prompt: string
}

/** Line-leading `/plan` (and Codex `/default`) with optional prompt text. */
export function parseAgentSessionInteractionCommand(
  agent: string,
  draft: string
): AgentSessionInteractionCommand | null {
  if (!draft.startsWith('/')) {
    return null
  }
  const match = /^\/([^\s]+)(?:[^\S\r\n]*\r?\n([\s\S]*)|[^\S\r\n]+([\s\S]*))?$/.exec(
    draft.trimEnd()
  )
  if (!match) {
    return null
  }
  const command = match[1]!.toLowerCase()
  const mode: AgentSessionInteractionMode | null =
    command === 'plan' ? 'plan' : command === 'default' && agent === 'codex' ? 'default' : null
  if (mode === null) {
    return null
  }
  const prompt =
    match[2] !== undefined
      ? match[2].replace(/^(?:[^\S\r\n]*\r?\n)+/, '')
      : (match[3]?.trimStart() ?? '')
  return {
    mode,
    token: mode === 'plan' ? '/plan' : '/default',
    prompt
  }
}

/** Exact commands only; skill picks and unsupported hosts are classified by the caller. */
export function agentSessionInteractionCommand(
  agent: string,
  draft: string
): AgentSessionInteractionMode | null {
  const parsed = parseAgentSessionInteractionCommand(agent, draft)
  return parsed !== null && parsed.prompt === '' ? parsed.mode : null
}

/** Capture Plan with its task so queued sends cannot run with a stale Build selection. */
export function agentSessionPlanInput(
  text: string,
  control: Pick<StructuredAgentSessionSendControl, 'options' | 'selection'>,
  skills: readonly Pick<AgentJournalSkillRef, 'name'>[],
  supported: boolean
): Pick<StructuredAgentSessionSendControl, 'options' | 'selection'> & { text: string } {
  const task =
    supported && !skills.some((skill) => skill.name === 'plan')
      ? /^\/plan\s+(\S[\s\S]*)$/.exec(text.trimEnd())?.[1]
      : undefined
  if (task === undefined) {
    return { text, ...control }
  }
  return {
    text: task,
    ...control,
    ...(control.selection !== undefined
      ? { selection: { ...control.selection, interactionMode: 'plan' } }
      : { options: { ...control.options, interactionMode: 'plan' } })
  }
}
