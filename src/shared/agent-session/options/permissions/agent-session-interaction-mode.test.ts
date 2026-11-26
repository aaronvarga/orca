import { createStructuredAgentSessionOptionState } from '../structured-agent-session-options'
import { expect, it } from 'vitest'
import {
  agentSessionPlanInput,
  structuredAgentSessionInteractionDescriptor
} from './agent-session-interaction-mode'

it('captures a plan task with its queued selection without changing skills or unsupported input', () => {
  const captured = { selection: { model: 'sonnet', interactionMode: 'default' } }
  expect(
    agentSessionPlanInput('/plan Review the changes.\nKeep the API stable.', captured, [], true)
  ).toEqual({
    text: 'Review the changes.\nKeep the API stable.',
    selection: { model: 'sonnet', interactionMode: 'plan' }
  })
  expect(captured).toEqual({ selection: { model: 'sonnet', interactionMode: 'default' } })
  expect(agentSessionPlanInput('/plan Review it', {}, [{ name: 'plan' }], true)).toEqual({
    text: '/plan Review it'
  })
  expect(agentSessionPlanInput('/plan Review it', {}, [], false)).toEqual({
    text: '/plan Review it'
  })
  expect(agentSessionPlanInput('/plan-feature Review it', {}, [], true)).toEqual({
    text: '/plan-feature Review it'
  })
  expect(agentSessionPlanInput('/plan', {}, [], true)).toEqual({ text: '/plan' })
  expect(
    agentSessionPlanInput('/plan Review it', { options: { model: 'sonnet' } }, [], true)
  ).toEqual({ text: 'Review it', options: { model: 'sonnet', interactionMode: 'plan' } })
})

it('keeps Claude running Plan distinct from a saved next-turn mode without inventing a pick', () => {
  const state = createStructuredAgentSessionOptionState('claude')
  state.interactionModeSupported = true
  state.reportedPermissionMode = 'plan'
  state.record.values.interactionMode = { value: 'default', source: 'dispatched' }
  expect(structuredAgentSessionInteractionDescriptor(state)?.kind).toMatchObject({
    currentValue: 'plan'
  })
  expect(state.acceptedInputSources).toEqual({})
  state.acceptedInputSources = { interactionMode: 'saved' }
  const queued = structuredAgentSessionInteractionDescriptor(state)
  expect(queued?.kind).toMatchObject({ currentValue: 'default' })
  expect(queued?.activeValue).toBe('plan')
  state.reportedPermissionMode = 'full-access'
  expect(structuredAgentSessionInteractionDescriptor(state)?.activeValue).toBeUndefined()
})
