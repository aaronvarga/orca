import { refuseLiveInput } from '../../../native-chat/agent-session-wire/providers/structured-agent-session-dispatch-input'
import type { CodexTurnHost, CodexTurnInput } from './codex-structured-turn-contract'
import { captureCodexMessageCompilerInputs } from '../catalog/codex-structured-service-tier'
import {
  codexMessageInputOptions,
  compileCodexMessageOptions
} from '../../../../shared/agent-session/options/codex-message-compiler'
import { steerCodexTurn } from './codex-structured-turn-steer'
import { checkDispatchAuthority } from './codex-structured-dispatch-authority'
import { StructuredAgentSessionInputNotAdmitted } from '../../../native-chat/agent-session-wire/delivery/structured-agent-session-input-admission'
import { prepareCodexKickoffTurn, turnInputFor } from './codex-structured-message-options'
import { reportedCodexPermissionMode } from '../threads/codex-structured-thread-open'
import { admitCodexTurnPermission } from './codex-structured-turn-permission'
import type { AgentJournalTurnJoin } from '../../../../shared/agent-session/journal/agent-session-journal-types'
import { isCodexAppServerRequestError } from '../../app-server/codex-app-server-request-error'
import { isCodexAppServerUnsupportedError } from '../../app-server/codex-app-server-session'
import { readCodexTurnId } from '../../app-server/codex-structured-thread-facts'
import { codexStopTarget } from './codex-structured-turn-open-wait'
import { codexDispatchRejection } from './codex-structured-turn-end-settlement'

type TargetedTurnInput = CodexTurnInput & { liveTurnId?: string }

/** The effort carried from `last` to `model`: another model without it runs its own default, if listed. */
function carriedEffort(
  last: { model?: string; effort?: string } | undefined,
  model: string | undefined,
  models: ReturnType<typeof captureCodexMessageCompilerInputs>['models']
): string | undefined {
  if (!last?.effort || last.effort === 'none' || !last.model || last.model === model) {
    return last?.effort
  }
  const listed = models.find((entry) => entry.id === model)
  return !listed?.efforts?.length || listed.efforts.includes(last.effort)
    ? last.effort
    : listed.efforts.find((effort) => effort === listed.defaultEffort)
}

/** false means correlation capacity refused the send before writing; null turnId means an unnamed answer. */
export async function startCodexTurn(
  host: CodexTurnHost,
  input: TargetedTurnInput & {
    timeoutMs?: number
    onReply?: () => void
    beforeStart?: () => Promise<void>
  }
): Promise<{ turnId: string | null; via: AgentJournalTurnJoin } | false> {
  // Arm before writing: echoes and turn/started can arrive before the reply.
  if (!host.dispatchEchoes.arm(input.clientMessageId, input.requestedAt)) {
    return false
  }
  // Interrupt-acknowledged turns cannot take steers while awaiting completion.
  const steerable = (turnId: string | null | undefined): turnId is string =>
    typeof turnId === 'string' && turnId !== '' && !host.abortedTurnIds?.has(turnId)
  if (input.liveTurnId !== undefined) {
    const id = input.liveTurnId
    if (host.activeTurnIds?.has(id) && steerable(id)) {
      const steered = await steerCodexTurn(host, id, input)
      if (steered) {
        return steered
      }
    }
    host.dispatchEchoes.disarm(input.clientMessageId)
    refuseLiveInput()
  }
  const { runningTurnId, kickoffModels } = await prepareCodexKickoffTurn(host, input)
  let steered = steerable(runningTurnId) ? await steerCodexTurn(host, runningTurnId, input) : null
  // Retry steering once if another turn opened during the refused request.
  const runningSince = steered ? undefined : [...(host.activeTurnIds ?? [])].at(-1)
  if (steerable(runningSince) && runningSince !== runningTurnId) {
    steered = await steerCodexTurn(host, runningSince, input)
  }
  if (steered) {
    return steered
  }
  checkDispatchAuthority(host, input.clientMessageId, input.signal, input.isCurrent)
  await input.beforeStart?.()
  let previousApplied = host.appliedTurnOptions
  let previousInput = host.appliedTurnInputOptions
  let retainedApplied: Record<string, string> = {}
  let previousOptions: Map<string, string> | null | undefined
  let requested: Readonly<Record<string, string>> = {}
  let inputChoices: Readonly<Record<string, string | undefined>> = {}
  let requestControls: Record<string, string> = {}
  let enqueued = false
  let discardSettingsAttempt: (() => void) | undefined
  const enqueue = (
    permission: Parameters<Parameters<typeof admitCodexTurnPermission>[2]>[0],
    body = input.body,
    mode = host.permissions?.acquiredMode
  ) => {
    checkDispatchAuthority(host, input.clientMessageId, input.signal, input.isCurrent)
    // turn/start can steer too; a refused steer must not bypass the final policy boundary.
    if (
      host.permissions &&
      mode &&
      mode !== (host.permissions.appliedMode ?? host.permissions.acquiredMode) &&
      codexStopTarget(host) !== null
    ) {
      throw new StructuredAgentSessionInputNotAdmitted(undefined, 'permission')
    }
    previousApplied = host.appliedTurnOptions
    previousInput = host.appliedTurnInputOptions
    inputChoices = input.executionOptions ?? input.turnOptions ?? Object.fromEntries(host.options)
    previousOptions = input.turnOptions ? new Map(host.options) : null
    if (input.turnOptions) {
      host.options.clear()
      for (const [key, value] of Object.entries(
        codexMessageInputOptions(inputChoices, {}, input.turnOptions)
      )) {
        host.options.set(key, value)
      }
    }
    const compilerInputs = captureCodexMessageCompilerInputs(host, kickoffModels)
    requested = {
      interactionMode: 'default',
      ...compileCodexMessageOptions(
        compilerInputs,
        input.turnOptions ?? Object.fromEntries(host.options)
      )
    }
    const { interactionMode, ...nativeOptions } = requested
    const model = nativeOptions.model ?? previousApplied?.model ?? host.reportedOptions?.model
    const last = previousApplied?.effort ? previousApplied : host.reportedOptions
    const carried =
      inputChoices.effort === undefined
        ? carriedEffort(last, model, compilerInputs.models)
        : undefined
    const collaborationMode = {
      mode: interactionMode,
      settings: {
        model,
        // A pick dropped as unsupported must not bring back the thread's earlier effort.
        reasoning_effort: nativeOptions.effort ?? carried ?? null,
        developer_instructions: null
      }
    }
    requestControls = {
      ...requested,
      ...(collaborationMode.settings.model ? { model: collaborationMode.settings.model } : {}),
      ...(collaborationMode.settings.reasoning_effort
        ? { effort: collaborationMode.settings.reasoning_effort }
        : {})
    }
    retainedApplied = { ...previousApplied }
    if (retainedApplied.effort && carried) {
      retainedApplied.effort = carried
    } else {
      delete retainedApplied.effort
    }
    const knownInput = { ...previousInput }
    for (const key of new Set([...Object.keys(requested), ...Object.keys(inputChoices)])) {
      delete retainedApplied[key]
      delete knownInput[key]
    }
    host.appliedTurnOptions = retainedApplied
    host.appliedTurnInputOptions = knownInput
    discardSettingsAttempt = host.appliedSettings?.attempt(requested)
    enqueued = true
    // turn/start can steer into a running turn, or one Codex answered but Orca has not yet seen
    // start: an echo in one of these joined it.
    const open = host.activeTurnIds ?? new Set<string>()
    const opening = [
      host.dispatchEchoes.answeredUnopenedTurn(host.threadId, open),
      host.dispatchEchoes.answeredTurnLeftUnopened(host.threadId, open)
    ].filter((turnId): turnId is string => turnId !== null)
    host.dispatchEchoes.expect(input.clientMessageId, host.threadId, 'start', undefined, [
      ...open,
      ...opening
    ])
    const previousMode = host.permissions?.appliedMode
    if (host.permissions && mode) {
      host.permissions.appliedMode = mode
    }
    return {
      kind: 'sent' as const,
      response: host.connection
        .request(
          'turn/start',
          {
            threadId: host.threadId,
            clientUserMessageId: input.clientMessageId,
            input: turnInputFor(host, body, input.mcpAppContext),
            ...permission,
            ...nativeOptions,
            collaborationMode
          },
          {
            timeoutMs: input.timeoutMs,
            onReply: (reply) => {
              // Record before the rest of the reply's stdout chunk is translated.
              const turnId = readCodexTurnId(reply)
              if (turnId) {
                host.dispatchEchoes.repliedTurn(input.clientMessageId, host.threadId, turnId)
              }
              input.onReply?.()
            }
          }
        )
        .catch((error: unknown) => {
          if (
            host.permissions &&
            (isCodexAppServerRequestError(error) || isCodexAppServerUnsupportedError(error))
          ) {
            host.permissions.appliedMode = previousMode
          }
          throw error
        })
        .then((answer) => {
          const applied = reportedCodexPermissionMode({
            ...permission,
            sandbox: permission.sandboxPolicy
          })
          // Successful fresh-turn policy is applied evidence, not a provider readback.
          if (applied && host.reportedOptions) {
            host.reportedOptions.reportedPermissionMode = applied
          }
          return answer
        })
    }
  }
  let answer: unknown
  try {
    answer = await admitCodexTurnPermission(host, input.admitFreshInput, enqueue, input.signal)
  } catch (error) {
    if (!enqueued) {
      host.dispatchEchoes.disarm(input.clientMessageId)
      checkDispatchAuthority(host, input.clientMessageId, input.signal, input.isCurrent)
    }
    if (isCodexAppServerRequestError(error) || isCodexAppServerUnsupportedError(error)) {
      discardSettingsAttempt?.()
      host.appliedTurnOptions = previousApplied
      host.appliedTurnInputOptions = previousInput
      if (previousOptions) {
        host.options.clear()
        for (const [key, value] of previousOptions) {
          host.options.set(key, value)
        }
      }
    }
    throw error
  }
  host.appliedTurnOptions = { ...retainedApplied, ...requested }
  host.appliedTurnInputOptions = codexMessageInputOptions(
    inputChoices,
    {
      serviceTier: 'default',
      ...requestControls,
      ...previousInput,
      interactionMode: requestControls.interactionMode
    },
    requested
  )
  return { turnId: readCodexTurnId(answer), via: 'start' }
}
