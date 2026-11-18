import { describe, expect, it } from 'vitest'
import {
  assertTerminalQuickCommandSessionChoiceSaved,
  normalizeTerminalQuickCommands,
  parseNormalizedTerminalQuickCommands
} from './terminal-quick-commands'

describe('normalizeTerminalQuickCommands text cut', () => {
  // A saved command must survive a second normalize, or remote reads reject the whole list.
  it.each([
    ['a label emoji dropped after a space', `${'x'.repeat(78)} \u{1F600}tail`, 'echo hi'],
    ['a label space at the limit', `${'x'.repeat(79)} tail`, 'echo hi'],
    ['a command emoji at the limit', 'run', `${'x'.repeat(3999)}\u{1F600}`],
    ['a command space at the limit', 'run', `${'x'.repeat(3999)} y`]
  ])('stays well formed and stable with %s', (_case, label, command) => {
    const [saved] = normalizeTerminalQuickCommands([
      { id: 'q1', label, command, scope: { type: 'global' } }
    ])
    expect(saved.label.isWellFormed()).toBe(true)
    expect(saved.action === 'terminal-command' && saved.command.isWellFormed()).toBe(true)
    expect(parseNormalizedTerminalQuickCommands([saved])).not.toBeNull()
  })
})

it('retains current-session insertion in canonical saved commands and refuses an invalid flag', () => {
  const commands = normalizeTerminalQuickCommands([
    {
      id: 'review',
      label: 'Review',
      action: 'agent-prompt',
      agent: 'claude',
      prompt: 'Review the current workspace',
      newSession: false
    }
  ])
  expect(parseNormalizedTerminalQuickCommands(commands)).toEqual([
    {
      id: 'review',
      label: 'Review',
      action: 'agent-prompt',
      agent: 'claude',
      prompt: 'Review the current workspace',
      newSession: false,
      scope: { type: 'global' }
    }
  ])
  expect(
    parseNormalizedTerminalQuickCommands([
      {
        id: 'review',
        label: 'Review',
        action: 'agent-prompt',
        agent: 'claude',
        prompt: 'Review the current workspace',
        newSession: 'false',
        scope: { type: 'global' }
      }
    ])
  ).toBeNull()
})

it('refuses a stale host acknowledgement that dropped the selected session choice', () => {
  expect(() =>
    assertTerminalQuickCommandSessionChoiceSaved(
      [{ id: 'review', label: 'Review', command: 'inspect', appendEnter: true }],
      {
        type: 'upsert',
        command: {
          id: 'review',
          label: 'Review',
          command: 'inspect',
          appendEnter: true,
          newSession: false
        }
      }
    )
  ).toThrow('The session choice was not saved.')
})
